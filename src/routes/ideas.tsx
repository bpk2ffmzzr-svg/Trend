import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "~/lib/auth-context";
import {
  getSavedTrendsForIdeasFn,
  generateIdeasFn,
  saveManualIdeaFn,
  updateIdeaStatusFn,
  updateIdeaContentFn,
  createPlanFromIdeaFn,
  approvePlanFn,
  updatePlanFn,
  getUserIdeasFn,
  getUserPlansFn,
} from "~/lib/ideas-server";
import type { VideoIdea, VideoPlan } from "~/lib/ideas-server";

export const Route = createFileRoute("/ideas")({
  component: IdeasPage,
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
type WorkflowStep = "choose" | "trend-pick" | "manual" | "ideas" | "plan" | "approved";

function StepIndicator({
  currentStep,
}: {
  currentStep: WorkflowStep;
}) {
  const steps = [
    { key: "choose", label: "Choose mode" },
    { key: "input", label: "Create ideas" },
    { key: "review", label: "Review & accept" },
    { key: "plan", label: "Plan & approve" },
  ];

  const stepIndex =
    currentStep === "choose"
      ? 0
      : currentStep === "trend-pick" || currentStep === "manual"
        ? 1
        : currentStep === "ideas"
          ? 2
          : 3;

  return (
    <div className="mb-8 flex items-center gap-2 text-sm">
      {steps.map((step, i) => (
        <div key={step.key} className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
              i <= stepIndex
                ? "bg-indigo-600 text-white"
                : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
            }`}
          >
            {i + 1}
          </span>
          <span
            className={
              i <= stepIndex
                ? "font-medium text-indigo-700 dark:text-indigo-300"
                : "text-gray-400 dark:text-gray-600"
            }
          >
            {step.label}
          </span>
          {i < steps.length - 1 && (
            <span className="text-gray-300 dark:text-gray-700">→</span>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
function IdeasPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<WorkflowStep>("choose");
  const [savedTrends, setSavedTrends] = useState<{ id: string; topic: string; platform: string }[]>([]);
  const [selectedTrendIds, setSelectedTrendIds] = useState<Set<string>>(new Set());
  const [ideas, setIdeas] = useState<VideoIdea[]>([]);
  const [plans, setPlans] = useState<VideoPlan[]>([]);
  const [activePlan, setActivePlan] = useState<VideoPlan | null>(null);
  const [manualTitle, setManualTitle] = useState("");
  const [manualDesc, setManualDesc] = useState("");
  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Redirect if not auth
  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/sign-in" });
  }, [user, authLoading, navigate]);

  // Load existing ideas & plans on mount
  useEffect(() => {
    async function load() {
      try {
        const [ideasRes, plansRes] = await Promise.all([
          getUserIdeasFn(),
          getUserPlansFn(),
        ]);
        if (ideasRes.ideas.length > 0) setIdeas(ideasRes.ideas);
        if (plansRes.plans.length > 0) {
          setPlans(plansRes.plans);
          const latest = plansRes.plans[0];
          setActivePlan(latest);
          setStep(latest.approved ? "approved" : "plan");
        }
      } catch {}
    }
    load();
  }, []);

  // --- Mode: Generate from trends ---
  const handleChooseTrends = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSavedTrendsForIdeasFn();
      setSavedTrends(res.trends);
      setStep("trend-pick");
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleTrendSelection = (id: string) => {
    setSelectedTrendIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleGenerateIdeas = useCallback(async () => {
    if (selectedTrendIds.size === 0) return;
    setLoading(true);
    setMessage(null);
    try {
      const res = await generateIdeasFn({ data: { trendIds: Array.from(selectedTrendIds) } });
      setIdeas((prev) => [...res.ideas, ...prev]);
      setStep("ideas");
    } catch (err: any) {
      setMessage(err.message || "Failed to generate ideas");
    } finally {
      setLoading(false);
    }
  }, [selectedTrendIds]);

  // --- Mode: Manual entry ---
  const handleManualSubmit = useCallback(async () => {
    if (!manualTitle.trim() || !manualDesc.trim()) return;
    setLoading(true);
    try {
      const res = await saveManualIdeaFn({ data: { title: manualTitle, description: manualDesc } });
      setIdeas((prev) => [res.idea, ...prev]);
      setManualTitle("");
      setManualDesc("");
      setStep("ideas");
    } finally {
      setLoading(false);
    }
  }, [manualTitle, manualDesc]);

  // --- Idea actions ---
  const handleAccept = useCallback(async (idea: VideoIdea) => {
    setLoading(true);
    try {
      await updateIdeaStatusFn({ data: { ideaId: idea.id, status: "accepted" } });
      const planRes = await createPlanFromIdeaFn({ data: { ideaId: idea.id } });
      setActivePlan(planRes.plan);
      setPlans((prev) => [planRes.plan, ...prev]);
      setIdeas((prev) => prev.map((i) => (i.id === idea.id ? { ...i, status: "accepted" } : i)));
      setStep("plan");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReject = useCallback(async (idea: VideoIdea) => {
    try {
      await updateIdeaStatusFn({ data: { ideaId: idea.id, status: "rejected" } });
      setIdeas((prev) => prev.map((i) => (i.id === idea.id ? { ...i, status: "rejected" } : i)));
    } catch {}
  }, []);

  const handleEditStart = (idea: VideoIdea) => {
    setEditingIdeaId(idea.id);
    setEditTitle(idea.title);
    setEditDesc(idea.description);
  };

  const handleEditSave = useCallback(async (ideaId: string) => {
    if (!editTitle.trim() || !editDesc.trim()) return;
    try {
      await updateIdeaContentFn({ data: { ideaId, title: editTitle, description: editDesc } });
      setIdeas((prev) =>
        prev.map((i) => (i.id === ideaId ? { ...i, title: editTitle, description: editDesc } : i)),
      );
      setEditingIdeaId(null);
    } catch {}
  }, [editTitle, editDesc]);

  const handleApprovePlan = useCallback(async () => {
    if (!activePlan) return;
    setLoading(true);
    try {
      await approvePlanFn({ data: { planId: activePlan.id } });
      setActivePlan((prev) => (prev ? { ...prev, approved: true } : null));
      setPlans((prev) =>
        prev.map((p) => (p.id === activePlan.id ? { ...p, approved: true } : p)),
      );
      setStep("approved");
    } finally {
      setLoading(false);
    }
  }, [activePlan]);

  // --- Plan editing ---
  const [planEditMode, setPlanEditMode] = useState(false);
  const [planEditTitle, setPlanEditTitle] = useState("");
  const [planEditDesc, setPlanEditDesc] = useState("");
  const [planEditKeyPoints, setPlanEditKeyPoints] = useState<string[]>([]);
  const [planEditAudience, setPlanEditAudience] = useState("");

  const handlePlanEditStart = () => {
    if (!activePlan) return;
    setPlanEditTitle(activePlan.title);
    setPlanEditDesc(activePlan.description);
    setPlanEditKeyPoints([...activePlan.keyPoints]);
    setPlanEditAudience(activePlan.targetAudience);
    setPlanEditMode(true);
  };

  const handlePlanEditSave = useCallback(async () => {
    if (!activePlan) return;
    setLoading(true);
    try {
      await updatePlanFn({
        data: {
          planId: activePlan.id,
          title: planEditTitle,
          description: planEditDesc,
          keyPoints: planEditKeyPoints,
          targetAudience: planEditAudience,
        },
      });
      setActivePlan((prev) =>
        prev
          ? { ...prev, title: planEditTitle, description: planEditDesc, keyPoints: planEditKeyPoints, targetAudience: planEditAudience }
          : null,
      );
      setPlanEditMode(false);
    } finally {
      setLoading(false);
    }
  }, [activePlan, planEditTitle, planEditDesc, planEditKeyPoints, planEditAudience]);

  if (authLoading) {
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
            <span className="text-sm text-gray-400">/</span>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Video Ideas
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Dashboard
            </Link>
            <Link
              to="/trends"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Trends
            </Link>
            <span className="text-sm text-gray-400">{user.name}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {/* Step indicator */}
        {step !== "approved" && <StepIndicator currentStep={step} />}

        {message && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
            {message}
          </div>
        )}

        {/* ===== STEP: choose ===== */}
        {step === "choose" && (
          <div>
            <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
              Create Video Ideas
            </h1>
            <p className="mb-8 text-sm text-gray-600 dark:text-gray-400">
              How would you like to start?
            </p>
            <div className="grid gap-6 sm:grid-cols-2">
              <button
                onClick={handleChooseTrends}
                disabled={loading}
                className="group rounded-2xl border-2 border-dashed border-indigo-200 bg-white p-8 text-left transition-all hover:border-indigo-400 hover:shadow-md dark:border-indigo-800 dark:bg-gray-800 dark:hover:border-indigo-600"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-100 text-2xl dark:bg-indigo-900">
                  📈
                </div>
                <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                  Generate from saved trends
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Pick trends you saved from research and get AI-generated video
                  idea suggestions.
                </p>
              </button>

              <button
                onClick={() => setStep("manual")}
                className="group rounded-2xl border-2 border-dashed border-purple-200 bg-white p-8 text-left transition-all hover:border-purple-400 hover:shadow-md dark:border-purple-800 dark:bg-gray-800 dark:hover:border-purple-600"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-purple-100 text-2xl dark:bg-purple-900">
                                  ✍️
                </div>
                <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                  Enter your own idea
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Type your own video concept and we&apos;ll structure it into a
                  plan.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* ===== STEP: trend-pick ===== */}
        {step === "trend-pick" && (
          <div>
            <button
              onClick={() => setStep("choose")}
              className="mb-6 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              &larr; Back
            </button>
            <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Select trends to build ideas from
            </h2>
            <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
              Choose one or more saved trends to generate video concepts.
            </p>

            {savedTrends.length === 0 ? (
              <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center dark:border-gray-700 dark:bg-gray-800">
                <p className="text-gray-500 dark:text-gray-400">
                  No saved trends yet.{" "}
                  <Link
                    to="/trends"
                    className="text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Research trends first
                  </Link>
                </p>
              </div>
            ) : (
              <>
                <div className="mb-6 space-y-3">
                  {savedTrends.map((t) => (
                    <label
                      key={t.id}
                      className={`flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-all ${
                        selectedTrendIds.has(t.id)
                          ? "border-indigo-300 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-900/30"
                          : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedTrendIds.has(t.id)}
                        onChange={() => toggleTrendSelection(t.id)}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {t.topic}
                        </span>
                        <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                          {t.platform}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  onClick={handleGenerateIdeas}
                  disabled={selectedTrendIds.size === 0 || loading}
                  className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Generating..." : `Generate ideas (${selectedTrendIds.size} trends)`}
                </button>
              </>
            )}
          </div>
        )}

        {/* ===== STEP: manual ===== */}
        {step === "manual" && (
          <div>
            <button
              onClick={() => setStep("choose")}
              className="mb-6 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              &larr; Back
            </button>
            <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Enter your own idea
            </h2>
            <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
              Tell us about your video concept and we&apos;ll structure it.
            </p>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Video title
                </label>
                <input
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  placeholder="e.g., Why AI Tools Are Changing Content Creation"
                />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Description
                </label>
                <textarea
                  value={manualDesc}
                  onChange={(e) => setManualDesc(e.target.value)}
                  rows={3}
                  className="mt-1 block w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  placeholder="Briefly describe what your video will cover..."
                />
              </div>
              <button
                onClick={handleManualSubmit}
                disabled={!manualTitle.trim() || !manualDesc.trim() || loading}
                className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Saving..." : "Create idea"}
              </button>
            </div>
          </div>
        )}

        {/* ===== STEP: ideas (review) ===== */}
        {step === "ideas" && (
          <div>
            <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Review Your Ideas
            </h2>
            <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
              Accept, edit, or reject each idea. Accepted ideas become video plans.
            </p>

            <div className="space-y-4">
              {ideas.filter((i) => i.status === "pending").length === 0 && (
                <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center dark:border-gray-700 dark:bg-gray-800">
                  <p className="text-gray-500 dark:text-gray-400">
                    All ideas have been reviewed.
                  </p>
                </div>
              )}

              {ideas
                .filter((i) => i.status === "pending")
                .map((idea) => (
                  <div
                    key={idea.id}
                    className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
                  >
                    {editingIdeaId === idea.id ? (
                      <div>
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="mb-2 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 focus:border-indigo-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        />
                        <textarea
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          rows={2}
                          className="mb-3 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 focus:border-indigo-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditSave(idea.id)}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingIdeaId(null)}
                            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {idea.trendTopic && (
                          <span className="mb-2 inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                            From: {idea.trendTopic}
                          </span>
                        )}
                        <h3 className="mb-1 text-base font-semibold text-gray-900 dark:text-white">
                          {idea.title}
                        </h3>
                        <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
                          {idea.description}
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAccept(idea)}
                            disabled={loading}
                            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-emerald-500 disabled:opacity-50"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleEditStart(idea)}
                            className="rounded-lg border border-gray-200 bg-white px-4 py-1.5 text-xs font-medium text-gray-700 transition-all hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleReject(idea)}
                            className="rounded-lg border border-red-200 bg-white px-4 py-1.5 text-xs font-medium text-red-600 transition-all hover:bg-red-50 dark:border-red-800 dark:bg-gray-700 dark:text-red-400 dark:hover:bg-red-900/20"
                          >
                            Reject
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}

              {/* Show accepted/rejected */}
              {ideas.filter((i) => i.status !== "pending").length > 0 && (
                <details className="mt-6">
                  <summary className="cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300">
                    Previously reviewed ({ideas.filter((i) => i.status !== "pending").length})
                  </summary>
                  <div className="mt-3 space-y-3">
                    {ideas
                      .filter((i) => i.status !== "pending")
                      .map((idea) => (
                        <div
                          key={idea.id}
                          className={`rounded-xl border p-4 text-sm ${
                            idea.status === "accepted"
                              ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20"
                              : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50"
                          }`}
                        >
                          <span className="mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium uppercase text-white" style={{ backgroundColor: idea.status === "accepted" ? "#059669" : "#6b7280" }}>
                            {idea.status}
                          </span>
                          <p className="mt-1 font-medium text-gray-900 dark:text-white">
                            {idea.title}
                          </p>
                        </div>
                      ))}
                  </div>
                </details>
              )}
            </div>

            {ideas.filter((i) => i.status === "pending").length > 0 && (
              <button
                onClick={() => setStep("choose")}
                className="mt-6 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
              >
                &larr; Create more ideas
              </button>
            )}
          </div>
        )}

        {/* ===== STEP: plan ===== */}
        {step === "plan" && activePlan && !activePlan.approved && (
          <div>
            <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
              Review Your Video Plan
            </h2>
            <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
              Fine-tune your plan, then approve it to unlock script generation.
            </p>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
              {planEditMode ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Title</label>
                    <input value={planEditTitle} onChange={(e) => setPlanEditTitle(e.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                    <textarea value={planEditDesc} onChange={(e) => setPlanEditDesc(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Key Points</label>
                    {planEditKeyPoints.map((kp, i) => (
                      <div key={i} className="mt-1 flex gap-2">
                        <input value={kp} onChange={(e) => { const next = [...planEditKeyPoints]; next[i] = e.target.value; setPlanEditKeyPoints(next); }} className="block w-full rounded-lg border px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
                      </div>
                    ))}
                    <button onClick={() => setPlanEditKeyPoints([...planEditKeyPoints, ""])} className="mt-1 text-xs text-indigo-600 hover:underline">+ Add key point</button>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Target Audience</label>
                    <input value={planEditAudience} onChange={(e) => setPlanEditAudience(e.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handlePlanEditSave} disabled={loading} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save changes</button>
                    <button onClick={() => setPlanEditMode(false)} className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-600 dark:border-gray-600 dark:text-gray-300">Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="mb-1 text-lg font-semibold text-gray-900 dark:text-white">{activePlan.title}</h3>
                  <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">{activePlan.description}</p>

                  <div className="mb-4">
                    <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Key Points</span>
                    <ul className="mt-2 space-y-1">
                      {activePlan.keyPoints.map((kp, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                          {kp}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mb-6">
                    <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">Target Audience</span>
                    <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{activePlan.targetAudience}</p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={handleApprovePlan}
                      disabled={loading}
                      className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {loading ? "Approving..." : "Approve Plan"}
                    </button>
                    <button
                      onClick={handlePlanEditStart}
                      className="rounded-xl border border-gray-200 bg-white px-6 py-3 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                    >
                      Edit Plan
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ===== STEP: approved ===== */}
        {step === "approved" && activePlan?.approved && (
          <div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center dark:border-emerald-800 dark:bg-emerald-900/20">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900">
                <svg className="h-8 w-8 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
                Plan Approved!
              </h2>
              <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
                Your video plan is ready. Now generate a full script.
              </p>
              <p className="mb-6 text-base font-semibold text-gray-900 dark:text-white">
                {activePlan.title}
              </p>
              <Link
                to="/scripts"
                className="rounded-xl bg-indigo-600 px-8 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500"
              >
                Generate Script &rarr;
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}