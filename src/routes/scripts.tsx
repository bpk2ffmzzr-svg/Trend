import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "~/lib/auth-context";
import {
  getApprovedPlansFn,
  generateScriptFn,
  getScriptsFn,
} from "~/lib/scripts-server";
import type { ApprovedPlan, GeneratedScript, ScriptSection } from "~/lib/scripts-server";

export const Route = createFileRoute("/scripts")({
  component: ScriptsPage,
});

// ---------------------------------------------------------------------------
// Section component
// ---------------------------------------------------------------------------
function ScriptSectionCard({ section }: { section: ScriptSection }) {
  return (
    <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-gray-900 dark:text-white">
          {section.heading}
        </h3>
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300">
          {section.timing}
        </span>
      </div>
      <div className="whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300">
        {section.content}
      </div>
      {section.notes && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          <span className="font-semibold">Production note:</span> {section.notes}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
function ScriptsPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [approvedPlans, setApprovedPlans] = useState<ApprovedPlan[]>([]);
  const [scripts, setScripts] = useState<GeneratedScript[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [activeScript, setActiveScript] = useState<GeneratedScript | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Redirect if not auth
  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/sign-in" });
  }, [user, authLoading, navigate]);

  // Load approved plans and existing scripts
  useEffect(() => {
    async function load() {
      try {
        const [plansRes, scriptsRes] = await Promise.all([
          getApprovedPlansFn(),
          getScriptsFn(),
        ]);
        setApprovedPlans(plansRes.plans);
        setScripts(scriptsRes.scripts);
        if (plansRes.plans.length > 0) {
          setSelectedPlanId(plansRes.plans[0].id);
        }
      } catch {} finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!selectedPlanId) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await generateScriptFn({ data: { planId: selectedPlanId } });
      setActiveScript(res.script);
      setScripts((prev) => [res.script, ...prev]);
    } catch (err: any) {
      setError(err.message || "Failed to generate script");
    } finally {
      setGenerating(false);
    }
  }, [selectedPlanId]);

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
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white">
                CC
              </span>
              <span className="text-lg font-bold text-gray-900 dark:text-white">
                ContentCraft
              </span>
            </Link>
            <span className="text-sm text-gray-400">/</span>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Scripts
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Dashboard</Link>
            <Link to="/ideas" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Ideas</Link>
            <span className="text-sm text-gray-400">{user.name}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Approved plans section — pick and generate */}
        {approvedPlans.length > 0 && (
          <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">
              Generate a Script
            </h2>
            <p className="mb-5 text-sm text-gray-600 dark:text-gray-400">
              Select an approved plan and generate a full video script with scene headings, timings, and production notes.
            </p>

            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-0 flex-1">
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Approved Plan
                </label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="block w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  {approvedPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleGenerate}
                disabled={generating || !selectedPlanId}
                className="rounded-xl bg-indigo-600 px-8 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {generating ? (
                  <span className="flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Generating...
                  </span>
                ) : (
                  "Generate Script"
                )}
              </button>
            </div>
          </div>
        )}

        {approvedPlans.length === 0 && (
          <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-gray-500 dark:text-gray-400">
              No approved plans yet.{" "}
              <Link to="/ideas" className="text-indigo-600 hover:underline dark:text-indigo-400">
                Create and approve a video plan first
              </Link>
            </p>
          </div>
        )}

        {/* Active script display */}
        {activeScript && (
          <div className="mb-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  {activeScript.planTitle}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Generated just now &middot; {activeScript.sections.length} sections
                </p>
              </div>
              <Link
                to={`/teleprompter/${activeScript.id}`}
                className="rounded-xl bg-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-purple-500"
              >
                Open in Teleprompter &rarr;
              </Link>
            </div>

            <div className="space-y-0">
              {activeScript.sections.map((section, i) => (
                <ScriptSectionCard key={i} section={section} />
              ))}
            </div>

            {/* Total timing */}
            <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 text-center text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
              Total estimated duration:{" "}
              <span className="font-semibold text-gray-900 dark:text-white">
                {(() => {
                  const last = activeScript.sections[activeScript.sections.length - 1];
                  if (!last) return "—";
                  const parts = last.timing.split(" - ")[1]?.split(":");
                  if (!parts) return "—";
                  return `${parts[0]} min ${parts[1]} sec`;
                })()}
              </span>
            </div>
          </div>
        )}

        {/* Previously generated scripts */}
        {scripts.length > 0 && (
          <section>
            <h2 className="mb-4 text-lg font-bold text-gray-900 dark:text-white">
              Previously Generated Scripts
            </h2>
            <div className="space-y-3">
              {scripts.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveScript(s)}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    activeScript?.id === s.id
                      ? "border-indigo-300 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-900/20"
                      : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {s.planTitle}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {new Date(s.createdAt).toLocaleDateString()} &middot; {s.sections.length} sections
                      </p>
                    </div>
                    <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      View &rarr;
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {scripts.length === 0 && !activeScript && approvedPlans.length > 0 && (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-gray-500 dark:text-gray-400">
              Select an approved plan and click "Generate Script" to create your first script.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}