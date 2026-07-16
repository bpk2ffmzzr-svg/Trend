import { createServerFn } from "@tanstack/react-start";
import { randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const SESSION_COOKIE = "contentcraft_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ---------------------------------------------------------------------------
// Zod schemas for validation
// ---------------------------------------------------------------------------
const SignUpSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().min(1, "Name is required"),
});

const SignInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

// ---------------------------------------------------------------------------
// DB helper
// ---------------------------------------------------------------------------
function db(query: string): any[] {
  // Escape single quotes for the shell command
  const escaped = query.replace(/'/g, "'\\''");
  try {
    const out = execSync(`team-db '${escaped}'`, {
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
      timeout: 15000,
    });
    return JSON.parse(out);
  } catch (err: any) {
    throw new Error(`DB error: ${err.stderr || err.message}`);
  }
}

// ---------------------------------------------------------------------------
// Password helpers (Bun bcrypt)
// ---------------------------------------------------------------------------
async function hashPassword(password: string): Promise<string> {
  return await Bun.password.hash(password, {
    algorithm: "bcrypt",
    cost: 10,
  });
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await Bun.password.verify(password, hash);
}

// ---------------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------------
function parseCookies(header: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const pair of header.split(";")) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key && val) cookies[key] = val;
  }
  return cookies;
}

function setSessionCookie(token: string, expiresAt: Date): string {
  return `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Expires=${expiresAt.toUTCString()}; Max-Age=${SESSION_DURATION_MS / 1000}`;
}

function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type UserPublic = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
};

function sanitizeUser(row: any): UserPublic {
  return {
    id: row.id,
    email: row.email,
    name: row.name ?? "",
    createdAt: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const signUpFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => SignUpSchema.parse(data))
  .handler(async ({ data, event }) => {
    const { email, password, name } = data;

    // Check existing
    const existing = db(
      `SELECT id FROM users WHERE email = '${email.replace(/'/g, "''")}'`,
    );
    if (existing.length > 0) {
      throw new Error("An account with this email already exists");
    }

    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    // Insert user
    db(
      `INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES ('${id}', '${email.replace(/'/g, "''")}', '${passwordHash.replace(/'/g, "''")}', '${name.replace(/'/g, "''")}', '${now}', '${now}')`,
    );

    // Create session
    const token = randomUUID();
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    db(
      `INSERT INTO sessions (id, user_id, token, expires_at) VALUES ('${sessionId}', '${id}', '${token}', '${expiresAt.toISOString()}')`,
    );

    event.response.headers.set("Set-Cookie", setSessionCookie(token, expiresAt));

    return {
      user: sanitizeUser({ id, email, name, created_at: now }),
    };
  });

export const signInFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => SignInSchema.parse(data))
  .handler(async ({ data, event }) => {
    const { email, password } = data;

    const rows = db(
      `SELECT id, email, password_hash, name, created_at FROM users WHERE email = '${email.replace(/'/g, "''")}'`,
    );

    if (rows.length === 0) {
      throw new Error("Invalid email or password");
    }

    const user = rows[0];
    if (!await verifyPassword(password, user.password_hash)) {
      throw new Error("Invalid email or password");
    }

    // Create session
    const token = randomUUID();
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    db(
      `INSERT INTO sessions (id, user_id, token, expires_at) VALUES ('${sessionId}', '${user.id}', '${token}', '${expiresAt.toISOString()}')`,
    );

    event.response.headers.set("Set-Cookie", setSessionCookie(token, expiresAt));

    return { user: sanitizeUser(user) };
  });

export const signOutFn = createServerFn({ method: "POST" }).handler(
  async ({ event }) => {
    const cookies = parseCookies(event.request.headers.get("cookie"));
    const token = cookies[SESSION_COOKIE];
    if (token) {
      db(`DELETE FROM sessions WHERE token = '${token.replace(/'/g, "''")}'`);
    }

    event.response.headers.set("Set-Cookie", clearSessionCookie());

    return { success: true };
  },
);

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const cookies = parseCookies(event.request.headers.get("cookie"));
    const token = cookies[SESSION_COOKIE];
    if (!token) return { user: null };

    const rows = db(
      `SELECT u.id, u.email, u.name, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = '${token.replace(/'/g, "''")}' AND s.expires_at > datetime('now')`,
    );

    if (rows.length === 0) return { user: null };

    return { user: sanitizeUser(rows[0]) };
  },
);