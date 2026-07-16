import { createServerFn } from "@tanstack/react-start";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generateScript } from "./ai-service";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type ScriptSection = {
  heading: string;
  timing: string;
  content: string;
  notes?: string;
};

export type GeneratedScript = {
  id: string;
  userId: string;
  planId: string;
  title: string;
  planTitle: string;
  sections: ScriptSection[];
  content: string; // raw JSON string of sections
  createdAt: string;
};

export type ApprovedPlan = {
  id: string;
  title: string;
  description: string;
  keyPoints: string[];
  targetAudience: string;
};

// ---------------------------------------------------------------------------
// DB helper
// ---------------------------------------------------------------------------
function db(query: string): any[] {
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
// Session helper
// ---------------------------------------------------------------------------
const SESSION_COOKIE = "contentcraft_session";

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

function getUserId(event: { request: Request }): string | null {
  const cookies = parseCookies(event.request.headers.get("cookie"));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const rows = db(
    `SELECT user_id FROM sessions WHERE token = '${token.replace(/'/g, "''")}' AND expires_at > datetime('now')`,
  );
  return rows.length > 0 ? rows[0].user_id : null;
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

/** Get all approved plans for the current user. */
export const getApprovedPlansFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const userId = getUserId(event);
    if (!userId) return { plans: [] };

    const rows = db(
      `SELECT id, title, description, key_points, target_audience FROM video_plans WHERE user_id = '${userId}' AND approved = 1 ORDER BY updated_at DESC`,
    );

    return {
      plans: rows.map((r: any) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        keyPoints: JSON.parse(r.key_points || "[]"),
        targetAudience: r.target_audience,
      })),
    };
  },
);

/** Generate a script from an approved plan. */
export const generateScriptFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z.object({ planId: z.string() }).parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    // Fetch the plan — must be approved
    const planRows = db(
      `SELECT id, title, description, key_points, target_audience, approved FROM video_plans WHERE id = '${data.planId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );
    if (planRows.length === 0) throw new Error("Plan not found");

    const plan = planRows[0];

    // ENFORCE GATING: must be approved
    if (plan.approved !== 1) {
      throw new Error("Plan must be approved before generating a script");
    }

    const sections = await generateScript({
      title: plan.title,
      description: plan.description,
      keyPoints: JSON.parse(plan.key_points || "[]"),
      targetAudience: plan.target_audience,
    });

    const content = JSON.stringify(sections);
    const scriptId = randomUUID();
    const now = new Date().toISOString();

    // Save to DB
    db(
      `INSERT INTO scripts (id, user_id, plan_id, content, created_at) VALUES ('${scriptId}', '${userId}', '${data.planId.replace(/'/g, "''")}', '${content.replace(/'/g, "''")}', '${now}')`,
    );

    return {
      script: {
        id: scriptId,
        userId,
        planId: data.planId,
        title: `Script: ${plan.title}`,
        planTitle: plan.title,
        sections,
        content,
        createdAt: now,
      },
    };
  });

/** Get all scripts for the current user. */
export const getScriptsFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const userId = getUserId(event);
    if (!userId) return { scripts: [] };

    const rows = db(
      `SELECT s.id, s.user_id, s.plan_id, s.content, s.created_at, vp.title as plan_title FROM scripts s JOIN video_plans vp ON vp.id = s.plan_id WHERE s.user_id = '${userId}' ORDER BY s.created_at DESC`,
    );

    return {
      scripts: rows.map((r: any) => {
        const sections: ScriptSection[] = JSON.parse(r.content || "[]");
        return {
          id: r.id,
          userId: r.user_id,
          planId: r.plan_id,
          title: `Script: ${r.plan_title}`,
          planTitle: r.plan_title,
          sections,
          content: r.content,
          createdAt: r.created_at,
        };
      }),
    };
  },
);

/** Get a single script by ID. */
export const getScriptByIdFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ scriptId: z.string() }).parse(data))
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    const rows = db(
      `SELECT s.id, s.user_id, s.plan_id, s.content, s.created_at, vp.title as plan_title FROM scripts s JOIN video_plans vp ON vp.id = s.plan_id WHERE s.id = '${data.scriptId.replace(/'/g, "''")}' AND s.user_id = '${userId}'`,
    );

    if (rows.length === 0) throw new Error("Script not found");

    const r = rows[0];
    const sections: ScriptSection[] = JSON.parse(r.content || "[]");

    return {
      script: {
        id: r.id,
        userId: r.user_id,
        planId: r.plan_id,
        title: `Script: ${r.plan_title}`,
        planTitle: r.plan_title,
        sections,
        content: r.content,
        createdAt: r.created_at,
      },
    };
  });