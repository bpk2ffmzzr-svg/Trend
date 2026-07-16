import { createServerFn } from "@tanstack/react-start";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generateVideoIdeas, generatePlanFromIdea } from "./ai-service";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type IdeaSource = "trend" | "manual";

export type VideoIdea = {
  id: string;
  userId: string;
  trendId: string | null;
  trendTopic?: string;
  title: string;
  description: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
};

export type VideoPlan = {
  id: string;
  userId: string;
  ideaId: string;
  title: string;
  description: string;
  keyPoints: string[];
  targetAudience: string;
  approved: boolean;
  createdAt: string;
  updatedAt: string;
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

/** Get user's saved trends (for idea generation). */
export const getSavedTrendsForIdeasFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const userId = getUserId(event);
    if (!userId) return { trends: [] };

    const rows = db(
      `SELECT id, platform, trend_text FROM saved_trends WHERE user_id = '${userId}' ORDER BY created_at DESC`,
    );

    return {
      trends: rows.map((r: any) => ({
        id: r.id,
        platform: r.platform,
        topic: r.trend_text,
      })),
    };
  },
);

/** Generate video ideas from selected trend IDs (AI-powered). */
export const generateIdeasFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as { trendIds: string[] };
    if (!d.trendIds || d.trendIds.length === 0) throw new Error("Select at least one trend");
    return d;
  })
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    // Fetch the trend topics
    const ids = data.trendIds.map((id: string) => `'${id.replace(/'/g, "''")}'`).join(",");
    const trendRows = db(
      `SELECT id, trend_text FROM saved_trends WHERE user_id = '${userId}' AND id IN (${ids})`,
    );

    if (trendRows.length === 0) throw new Error("No saved trends found");

    const trends = trendRows.map((r: any) => ({ id: r.id, topic: r.trend_text }));
    const ideas = await generateVideoIdeas(trends);

    // Save each generated idea to DB
    const savedIdeas: VideoIdea[] = [];
    for (const idea of ideas) {
      const ideaId = randomUUID();
      const now = new Date().toISOString();
      db(
        `INSERT INTO video_ideas (id, user_id, trend_id, title, description, status, created_at) VALUES ('${ideaId}', '${userId}', '${idea.trendId.replace(/'/g, "''")}', '${idea.title.replace(/'/g, "''")}', '${idea.description.replace(/'/g, "''")}', 'pending', '${now}')`,
      );
      savedIdeas.push({
        id: ideaId,
        userId,
        trendId: idea.trendId,
        trendTopic: trends.find((t) => t.id === idea.trendId)?.topic,
        title: idea.title,
        description: idea.description,
        status: "pending",
        createdAt: now,
      });
    }

    return { ideas: savedIdeas };
  });

/** Save a manually entered idea. */
export const saveManualIdeaFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          title: z.string().min(1, "Title is required"),
          description: z.string().min(1, "Description is required"),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    const ideaId = randomUUID();
    const now = new Date().toISOString();

    db(
      `INSERT INTO video_ideas (id, user_id, trend_id, title, description, status, created_at) VALUES ('${ideaId}', '${userId}', NULL, '${data.title.replace(/'/g, "''")}', '${data.description.replace(/'/g, "''")}', 'pending', '${now}')`,
    );

    return {
      idea: {
        id: ideaId,
        userId,
        trendId: null,
        title: data.title,
        description: data.description,
        status: "pending" as const,
        createdAt: now,
      },
    };
  });

/** Update idea status (accept/reject). */
export const updateIdeaStatusFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          ideaId: z.string(),
          status: z.enum(["pending", "accepted", "rejected"]),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    db(
      `UPDATE video_ideas SET status = '${data.status}' WHERE id = '${data.ideaId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );

    return { success: true };
  });

/** Update idea content (edit). */
export const updateIdeaContentFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          ideaId: z.string(),
          title: z.string().min(1),
          description: z.string().min(1),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    db(
      `UPDATE video_ideas SET title = '${data.title.replace(/'/g, "''")}', description = '${data.description.replace(/'/g, "''")}' WHERE id = '${data.ideaId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );

    return { success: true };
  });

/** Create a video plan from an accepted idea. */
export const createPlanFromIdeaFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          ideaId: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    // Fetch the idea
    const ideaRows = db(
      `SELECT id, title, description FROM video_ideas WHERE id = '${data.ideaId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );
    if (ideaRows.length === 0) throw new Error("Idea not found");

    const idea = ideaRows[0];

    // Generate plan details from the idea using AI
    const { keyPoints, targetAudience } = await generatePlanFromIdea({
      title: idea.title,
      description: idea.description,
    });
    const now = new Date().toISOString();
    const planId = randomUUID();

    db(
      `INSERT INTO video_plans (id, user_id, idea_id, title, description, key_points, target_audience, approved, created_at, updated_at) VALUES ('${planId}', '${userId}', '${data.ideaId.replace(/'/g, "''")}', '${idea.title.replace(/'/g, "''")}', '${idea.description.replace(/'/g, "''")}', '${JSON.stringify(keyPoints).replace(/'/g, "''")}', '${targetAudience.replace(/'/g, "''")}', 0, '${now}', '${now}')`,
    );

    return {
      plan: {
        id: planId,
        userId,
        ideaId: data.ideaId,
        title: idea.title,
        description: idea.description,
        keyPoints,
        targetAudience,
        approved: false,
        createdAt: now,
        updatedAt: now,
      },
    };
  });

/** Approve a video plan (gating mechanism). */
export const approvePlanFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          planId: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    const now = new Date().toISOString();
    db(
      `UPDATE video_plans SET approved = 1, updated_at = '${now}' WHERE id = '${data.planId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );

    return { approved: true };
  });

/** Update plan details (title, description, key points, audience). */
export const updatePlanFn = createServerFn({ method: "POST" })
  .validator(
    (data: unknown) =>
      z
        .object({
          planId: z.string(),
          title: z.string().min(1),
          description: z.string().min(1),
          keyPoints: z.array(z.string()),
          targetAudience: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data, event }) => {
    const userId = getUserId(event);
    if (!userId) throw new Error("Not authenticated");

    const now = new Date().toISOString();
    db(
      `UPDATE video_plans SET title = '${data.title.replace(/'/g, "''")}', description = '${data.description.replace(/'/g, "''")}', key_points = '${JSON.stringify(data.keyPoints).replace(/'/g, "''")}', target_audience = '${data.targetAudience.replace(/'/g, "''")}', updated_at = '${now}' WHERE id = '${data.planId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );

    return { success: true };
  });

/** Get user's ideas. */
export const getUserIdeasFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const userId = getUserId(event);
    if (!userId) return { ideas: [] };

    const rows = db(
      `SELECT vi.id, vi.user_id, vi.trend_id, vi.title, vi.description, vi.status, vi.created_at, st.trend_text as trend_topic FROM video_ideas vi LEFT JOIN saved_trends st ON st.id = vi.trend_id WHERE vi.user_id = '${userId}' ORDER BY vi.created_at DESC`,
    );

    return {
      ideas: rows.map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        trendId: r.trend_id,
        trendTopic: r.trend_topic ?? undefined,
        title: r.title,
        description: r.description,
        status: r.status as VideoIdea["status"],
        createdAt: r.created_at,
      })),
    };
  },
);

/** Get user's plans (with idea info). */
export const getUserPlansFn = createServerFn({ method: "GET" }).handler(
  async ({ event }) => {
    const userId = getUserId(event);
    if (!userId) return { plans: [] };

    const rows = db(
      `SELECT vp.id, vp.user_id, vp.idea_id, vp.title, vp.description, vp.key_points, vp.target_audience, vp.approved, vp.created_at, vp.updated_at FROM video_plans vp WHERE vp.user_id = '${userId}' ORDER BY vp.created_at DESC`,
    );

    return {
      plans: rows.map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        ideaId: r.idea_id,
        title: r.title,
        description: r.description,
        keyPoints: JSON.parse(r.key_points || "[]"),
        targetAudience: r.target_audience,
        approved: r.approved === 1,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    };
  },
);