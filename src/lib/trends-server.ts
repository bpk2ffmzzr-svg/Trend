import { createServerFn } from "@tanstack/react-start";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type Platform = "youtube" | "tiktok" | "instagram";

export type TrendMetrics = {
  searchGrowth: number; // 0-100
  competition: number; // 0-100
  viralityPotential: number; // 0-100
  audienceRelevance: number; // 0-100
};

export type Trend = {
  id: string;
  topic: string;
  platform: Platform;
  metrics: TrendMetrics;
  description: string;
};

export type SavedTrend = {
  id: string;
  userId: string;
  platform: Platform;
  trendText: string;
  sourceUrl: string | null;
  metadata: string | null;
  createdAt: string;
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
// Cookie/Session helpers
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

function getUserIdFromSession(event: { request: Request }): string | null {
  const cookies = parseCookies(event.request.headers.get("cookie"));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const rows = db(
    `SELECT user_id FROM sessions WHERE token = '${token.replace(/'/g, "''")}' AND expires_at > datetime('now')`,
  );
  return rows.length > 0 ? rows[0].user_id : null;
}

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------
const MOCK_TRENDS: Trend[] = [
  {
    id: "t1",
    topic: "AI Video Editing Tools 2026",
    platform: "youtube",
    description: "New AI tools changing how creators edit videos — from auto-captioning to scene generation",
    metrics: { searchGrowth: 92, competition: 45, viralityPotential: 88, audienceRelevance: 85 },
  },
  {
    id: "t2",
    topic: "Day in the Life Vlog",
    platform: "youtube",
    description: "Classic vlogging format still trending — audiences love authentic daily content",
    metrics: { searchGrowth: 65, competition: 78, viralityPotential: 55, audienceRelevance: 90 },
  },
  {
    id: "t3",
    topic: "Reacting to My Old Videos",
    platform: "youtube",
    description: "Creators revisiting their early content — nostalgia and growth in one video",
    metrics: { searchGrowth: 75, competition: 60, viralityPotential: 82, audienceRelevance: 70 },
  },
  {
    id: "t4",
    topic: "Budget vs Luxury Challenge",
    platform: "youtube",
    description: "Comparing cheap and expensive versions of products or experiences",
    metrics: { searchGrowth: 80, competition: 55, viralityPotential: 91, audienceRelevance: 75 },
  },
  {
    id: "t5",
    topic: "How I Make $10k/Month (Full Breakdown)",
    platform: "youtube",
    description: "Income transparency and business breakdowns driving massive engagement",
    metrics: { searchGrowth: 88, competition: 70, viralityPotential: 85, audienceRelevance: 65 },
  },
  {
    id: "t6",
    topic: "Things That Make No Sense",
    platform: "tiktok",
    description: "Pointing out everyday absurdities — comedic timing drives shares",
    metrics: { searchGrowth: 85, competition: 40, viralityPotential: 94, audienceRelevance: 80 },
  },
  {
    id: "t7",
    topic: "POV: You're a X in 2026",
    platform: "tiktok",
    description: "Relatable POV sketches that resonate with specific audiences",
    metrics: { searchGrowth: 90, competition: 55, viralityPotential: 92, audienceRelevance: 75 },
  },
  {
    id: "t8",
    topic: "This Filter Changes Everything",
    platform: "tiktok",
    description: "New TikTok filter challenges — creators race to make the best version",
    metrics: { searchGrowth: 95, competition: 65, viralityPotential: 97, audienceRelevance: 60 },
  },
  {
    id: "t9",
    topic: "Storytime: The Craziest Thing That Happened to Me",
    platform: "tiktok",
    description: "Personal storytelling format with high completion rates and shares",
    metrics: { searchGrowth: 70, competition: 50, viralityPotential: 88, audienceRelevance: 85 },
  },
  {
    id: "t10",
    topic: "What I Eat in a Day",
    platform: "tiktok",
    description: "Food content continues to dominate — meal diaries and recipes",
    metrics: { searchGrowth: 75, competition: 72, viralityPotential: 70, audienceRelevance: 88 },
  },
  {
    id: "t11",
    topic: "GRWM: Get Ready With Me for [Event]",
    platform: "instagram",
    description: "Beauty and fashion staple — high engagement in comments",
    metrics: { searchGrowth: 68, competition: 75, viralityPotential: 60, audienceRelevance: 82 },
  },
  {
    id: "t12",
    topic: "Photo Dump Trend",
    platform: "instagram",
    description: "Curated sets of random photos — low effort, high engagement carousel format",
    metrics: { searchGrowth: 82, competition: 58, viralityPotential: 78, audienceRelevance: 85 },
  },
  {
    id: "t13",
    topic: "Digital Creator Setup Tour",
    platform: "instagram",
    description: "Workspace and gear showcases — aspirational content for the creator audience",
    metrics: { searchGrowth: 72, competition: 48, viralityPotential: 74, audienceRelevance: 78 },
  },
  {
    id: "t14",
    topic: "My Morning Routine (Productive Edition)",
    platform: "instagram",
    description: "Optimized morning routines with aesthetics and productivity tips",
    metrics: { searchGrowth: 78, competition: 82, viralityPotential: 65, audienceRelevance: 80 },
  },
  {
    id: "t15",
    topic: "Reel vs TikTok — Which Platform Is Better",
    platform: "instagram",
    description: "Platform comparison content driving debate and comments",
    metrics: { searchGrowth: 60, competition: 42, viralityPotential: 72, audienceRelevance: 90 },
  },
];

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

/** Get the list of mock trending topics (filterable by platform). */
export const getTrendsFn = createServerFn({ method: "GET" })
  .handler(async () => {
    return { trends: MOCK_TRENDS };
  });

/** Save a trend to the user's saved_trends. */
export const saveTrendFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as { trendId: string; platform: string; topic: string };
    if (!d.trendId || !d.platform || !d.topic) {
      throw new Error("Missing required fields");
    }
    return d;
  })
  .handler(async ({ data, event }) => {
    const userId = getUserIdFromSession(event);
    if (!userId) throw new Error("Not authenticated");

    const { trendId, platform, topic } = data;

    // Check if already saved
    const existing = db(
      `SELECT id FROM saved_trends WHERE user_id = '${userId}' AND id = '${trendId.replace(/'/g, "''")}' AND platform = '${platform.replace(/'/g, "''")}'`,
    );

    if (existing.length > 0) {
      return { saved: true };
    }

    // Save with the trend's natural ID as the saved trend's ID for idempotency
    db(
      `INSERT OR IGNORE INTO saved_trends (id, user_id, platform, trend_text, source_url, metadata, created_at) VALUES ('${trendId.replace(/'/g, "''")}', '${userId}', '${platform.replace(/'/g, "''")}', '${topic.replace(/'/g, "''")}', NULL, '{}', datetime('now'))`,
    );

    return { saved: true };
  });

/** Unsave/remove a saved trend. */
export const unsaveTrendFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as { trendId: string };
    if (!d.trendId) throw new Error("Missing trendId");
    return d;
  })
  .handler(async ({ data, event }) => {
    const userId = getUserIdFromSession(event);
    if (!userId) throw new Error("Not authenticated");

    db(
      `DELETE FROM saved_trends WHERE id = '${data.trendId.replace(/'/g, "''")}' AND user_id = '${userId}'`,
    );

    return { saved: false };
  });

/** Get user's saved trends. */
export const getSavedTrendsFn = createServerFn({ method: "GET" })
  .handler(async ({ event }) => {
    const userId = getUserIdFromSession(event);
    if (!userId) return { savedTrends: [] };

    const rows = db(
      `SELECT id, user_id, platform, trend_text, source_url, metadata, created_at FROM saved_trends WHERE user_id = '${userId}' ORDER BY created_at DESC`,
    );

    return {
      savedTrends: rows.map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        platform: r.platform as Platform,
        trendText: r.trend_text,
        sourceUrl: r.source_url,
        metadata: r.metadata,
        createdAt: r.created_at,
      })),
    };
  });

/** Check if a specific trend ID is saved by the current user. */
export const checkTrendSavedFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const d = data as { trendIds: string[] };
    return d;
  })
  .handler(async ({ data, event }) => {
    const userId = getUserIdFromSession(event);
    if (!userId) return { saved: {} };

    const ids = data.trendIds.map((id: string) => `'${id.replace(/'/g, "''")}'`).join(",");
    const rows = db(
      `SELECT id FROM saved_trends WHERE user_id = '${userId}' AND id IN (${ids})`,
    );

    const savedMap: Record<string, boolean> = {};
    for (const id of data.trendIds) {
      savedMap[id] = rows.some((r: any) => r.id === id);
    }

    return { saved: savedMap };
  });