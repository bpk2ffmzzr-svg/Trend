import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "~/lib/auth-context";
import {
  getTrendsFn,
  saveTrendFn,
  unsaveTrendFn,
  checkTrendSavedFn,
  getSavedTrendsFn,
} from "~/lib/trends-server";
import type { Trend, Platform } from "~/lib/trends-server";

export const Route = createFileRoute("/trends")({
  component: TrendsPage,
});

// ---------------------------------------------------------------------------
// Platform config
// ---------------------------------------------------------------------------
const PLATFORMS: { key: Platform | "all"; label: string; color: string; badgeBg: string }[] = [
  { key: "all", label: "All Platforms", color: "", badgeBg: "" },
  { key: "youtube", label: "YouTube", color: "text-red-600 dark:text-red-400", badgeBg: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300" },
  { key: "tiktok", label: "TikTok", color: "text-cyan-600 dark:text-cyan-400", badgeBg: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300" },
  { key: "instagram", label: "Instagram", color: "text-pink-600 dark:text-pink-400", badgeBg: "bg-pink-100 text-pink-700 dark:bg-pink-900/50 dark:text-pink-300" },
];

// ---------------------------------------------------------------------------
// Metric bar component
// ---------------------------------------------------------------------------
function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-8 text-right text-xs font-medium text-gray-600 dark:text-gray-300">{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trend card
// ---------------------------------------------------------------------------
function TrendCard({
  trend,
  isSaved,
  onToggleSave,
  saving,
}: {
  trend: Trend;
  isSaved: boolean;
  onToggleSave: (trend: Trend) => void;
  saving: boolean;
}) {
  const platformCfg = PLATFORMS.find((p) => p.key === trend.platform)!;

  return (
    <div className="group relative rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
      {/* Platform badge */}
      <div className="mb-3 flex items-center justify-between">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${platformCfg.badgeBg}`}>
          {platformCfg.label}
        </span>
        <button
          onClick={() => onToggleSave(trend)}
          disabled={saving}
          className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
            isSaved
              ? "border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400"
              : "border-gray-200 text-gray-400 hover:border-indigo-200 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-500 dark:hover:border-indigo-700"
          }`}
        >
          {saving ? (
            <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : isSaved ? (
            <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.653 16.915l-.005-.003-.019-.01a20.759 20.759 0 01-1.162-.682 22.045 22.045 0 01-2.582-1.9C4.045 12.733 2 10.352 2 7.5a4.5 4.5 0 018-2.828A4.5 4.5 0 0118 7.5c0 2.852-2.044 5.233-3.885 6.82a22.049 22.049 0 01-3.744 2.582l-.019.01-.005.003h-.002a.739.739 0 01-.69.001l-.002-.001z" />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          )}
        </button>
      </div>

      {/* Topic */}
      <h3 className="mb-1 text-base font-semibold text-gray-900 dark:text-white">
        {trend.topic}
      </h3>
      <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
        {trend.description}
      </p>

      {/* Metrics */}
      <div className="space-y-1.5">
        <MetricBar
          label="Search growth"
          value={trend.metrics.searchGrowth}
          color="bg-indigo-500"
        />
        <MetricBar
          label="Competition"
          value={trend.metrics.competition}
          color="bg-amber-500"
        />
        <MetricBar
          label="Virality"
          value={trend.metrics.viralityPotential}
          color="bg-emerald-500"
        />
        <MetricBar
          label="Audience relevance"
          value={trend.metrics.audienceRelevance}
          color="bg-purple-500"
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page component
// ---------------------------------------------------------------------------
function TrendsPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [trends, setTrends] = useState<Trend[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [activePlatform, setActivePlatform] = useState<Platform | "all">("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      navigate({ to: "/sign-in" });
    }
  }, [user, authLoading, navigate]);

  // Load trends and saved state
  useEffect(() => {
    async function load() {
      try {
        const [trendsResult, savedResult] = await Promise.all([
          getTrendsFn(),
          getSavedTrendsFn(),
        ]);

        setTrends(trendsResult.trends);

        const savedSet = new Set(savedResult.savedTrends.map((st: any) => st.id));
        setSavedIds(savedSet);

        if (savedSet.size > 0) {
          setMessage(`I found ${savedSet.size} topics trending in your niche.`);
        }
      } catch (err) {
        console.error("Failed to load trends", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filteredTrends =
    activePlatform === "all"
      ? trends
      : trends.filter((t) => t.platform === activePlatform);

  const handleToggleSave = useCallback(
    async (trend: Trend) => {
      const wasSaved = savedIds.has(trend.id);
      setSavingIds((prev) => new Set(prev).add(trend.id));

      try {
        if (wasSaved) {
          await unsaveTrendFn({ data: { trendId: trend.id } });
          const newSaved = new Set(savedIds);
          newSaved.delete(trend.id);
          setSavedIds(newSaved);
        } else {
          await saveTrendFn({
            data: { trendId: trend.id, platform: trend.platform, topic: trend.topic },
          });
          const newSaved = new Set(savedIds);
          newSaved.add(trend.id);
          setSavedIds(newSaved);
        }
      } catch (err) {
        console.error("Failed to toggle save", err);
      } finally {
        setSavingIds((prev) => {
          const next = new Set(prev);
          next.delete(trend.id);
          return next;
        });
      }
    },
    [savedIds],
  );

  if (authLoading || loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-dvh bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white">
                CC
              </span>
              <span className="text-lg font-bold text-gray-900 dark:text-white">
                ContentCraft
              </span>
            </Link>
            <span className="text-sm text-gray-400 dark:text-gray-600">/</span>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Trend Research
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Dashboard
            </Link>
            <span className="text-sm text-gray-400 dark:text-gray-500">
              {user.name}
            </span>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Page title + message */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Trend Research
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Discover trending topics across platforms to inspire your next video.
          </p>
          {message && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3 dark:border-indigo-800 dark:bg-indigo-950/50">
              <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300">
                {message}
              </p>
              {savedIds.size > 0 && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs text-indigo-600 dark:text-indigo-400">
                    Ranked by search growth, competition, virality, and relevance.
                  </span>
                  <Link
                    to="/ideas"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500"
                  >
                    Would you like me to build video concepts? &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Platform tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {PLATFORMS.map((pf) => {
            const isActive = activePlatform === pf.key;
            return (
              <button
                key={pf.key}
                onClick={() => setActivePlatform(pf.key)}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm dark:border-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
                } ${pf.color}`}
              >
                {pf.label}
              </button>
            );
          })}
        </div>

        {/* Trend grid */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTrends.map((trend) => (
            <TrendCard
              key={trend.id}
              trend={trend}
              isSaved={savedIds.has(trend.id)}
              onToggleSave={handleToggleSave}
              saving={savingIds.has(trend.id)}
            />
          ))}
        </div>

        {filteredTrends.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-gray-500 dark:text-gray-400">
              No trends found for this platform.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}