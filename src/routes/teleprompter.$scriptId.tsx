import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "~/lib/auth-context";
import { getScriptByIdFn } from "~/lib/scripts-server";
import type { GeneratedScript, ScriptSection } from "~/lib/scripts-server";

export const Route = createFileRoute("/teleprompter/$scriptId")({
  component: TeleprompterPage,
});

function TeleprompterPage() {
  const { scriptId } = Route.useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [script, setScript] = useState<GeneratedScript | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Teleprompter state
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [scrollPos, setScrollPos] = useState(0);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Redirect if not auth
  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/sign-in" });
  }, [user, authLoading, navigate]);

  // Load script
  useEffect(() => {
    async function load() {
      try {
        const res = await getScriptByIdFn({ data: { scriptId } });
        setScript(res.script);
      } catch (err: any) {
        setError(err.message || "Failed to load script");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [scriptId]);

  // Auto-scroll logic
  useEffect(() => {
    if (isPlaying && containerRef.current) {
      scrollIntervalRef.current = setInterval(() => {
        setScrollPos((prev) => {
          const maxScroll = containerRef.current?.scrollHeight ?? 0;
          const viewport = containerRef.current?.clientHeight ?? 0;
          const next = prev + speed;
          if (next >= maxScroll - viewport) {
            setIsPlaying(false);
            return maxScroll - viewport;
          }
          return next;
        });
      }, 50);
    } else {
      if (scrollIntervalRef.current) clearInterval(scrollIntervalRef.current);
    }

    return () => {
      if (scrollIntervalRef.current) clearInterval(scrollIntervalRef.current);
    };
  }, [isPlaying, speed]);

  // Apply scroll position
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = scrollPos;
    }
  }, [scrollPos]);

  // Auto-hide controls
  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 3000);
  }, [isPlaying]);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  const toggleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const speedUp = useCallback(() => {
    setSpeed((prev) => Math.min(prev + 1, 20));
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const speedDown = useCallback(() => {
    setSpeed((prev) => Math.max(prev - 1, 1));
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const resetScroll = useCallback(() => {
    setScrollPos(0);
    setIsPlaying(false);
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "Escape":
          if (document.fullscreenElement) document.exitFullscreen();
          break;
        case "=":
        case "+":
          e.preventDefault();
          speedUp();
          break;
        case "-":
          e.preventDefault();
          speedDown();
          break;
        case "f":
        case "F":
          toggleFullscreen();
          break;
        case "m":
        case "M":
          toggleFlip();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, speedUp, speedDown, toggleFullscreen, toggleFlip]);

  // Listen for fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Mouse move shows controls
  const handleMouseMove = useCallback(() => {
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-black">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-400 border-t-indigo-600" />
      </div>
    );
  }

  if (error || !script) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-black px-6">
        <p className="text-lg text-white/70">{error || "Script not found"}</p>
        <Link
          to="/scripts"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to scripts
        </Link>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-dvh flex-col bg-black"
      onMouseMove={handleMouseMove}
    >
      {/* Script content */}
      <div
        ref={containerRef}
        className={`flex-1 overflow-y-auto px-6 py-8 scrollbar-hide ${
          isFlipped ? "scale-x-[-1]" : ""
        }`}
        style={{ scrollBehavior: "auto" }}
      >
        <div ref={contentRef} className="mx-auto max-w-3xl">
          {/* Title */}
          <h1 className="mb-2 text-center text-2xl font-bold text-white/90">
            {script.planTitle}
          </h1>
          <p className="mb-8 text-center text-sm text-white/40">
            {script.sections.length} sections · Speed: {speed}x
          </p>

          {/* Sections */}
          {script.sections.map((section, i) => (
            <div key={i} className="mb-8">
              <div className="mb-3 flex items-center gap-3">
                <span className="text-lg font-bold text-indigo-400">
                  {section.heading}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/60">
                  {section.timing}
                </span>
              </div>
              <div className="whitespace-pre-line text-xl leading-relaxed text-white/90">
                {section.content}
              </div>
              {section.notes && (
                <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-2 text-sm text-amber-400/80">
                  <span className="font-semibold">Note:</span> {section.notes}
                </div>
              )}
              {i < script.sections.length - 1 && (
                <div className="my-8 border-t border-white/10" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Controls overlay */}
      <div
        className={`absolute inset-x-0 bottom-0 transition-opacity duration-500 ${
          showControls ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {/* Gradient fade */}
        <div className="bg-gradient-to-t from-black/90 via-black/60 to-transparent pb-4 pt-12">
          <div className="mx-auto flex max-w-2xl items-center justify-center gap-3 px-6">
            {/* Speed down */}
            <button
              onClick={speedDown}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              title="Speed down (-)"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4" />
              </svg>
            </button>

            {/* Speed indicator */}
            <span className="min-w-[4rem] text-center text-sm font-medium text-white/70">
              {speed}x
            </span>

            {/* Speed up */}
            <button
              onClick={speedUp}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              title="Speed up (+)"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>

            {/* Speed slider */}
            <input
              type="range"
              min={1}
              max={20}
              value={speed}
              onChange={(e) => {
                setSpeed(Number(e.target.value));
                showControlsTemporarily();
              }}
              className="mx-2 h-1 w-24 cursor-pointer appearance-none rounded-full bg-white/20 accent-indigo-500"
            />

            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-500"
              title="Play/Pause (Space)"
            >
              {isPlaying ? (
                <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              ) : (
                <svg className="ml-0.5 h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Reset */}
            <button
              onClick={resetScroll}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              title="Reset"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            {/* Divider */}
            <div className="h-8 w-px bg-white/10" />

            {/* Flip */}
            <button
              onClick={toggleFlip}
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                isFlipped
                  ? "bg-indigo-600/30 text-indigo-400"
                  : "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              }`}
              title="Mirror/Flip (M)"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 16l-4-4m0 0l4-4m-4 4h18" />
              </svg>
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              title="Fullscreen (F)"
            >
              {isFullscreen ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                </svg>
              )}
            </button>

            {/* Close */}
            <Link
              to="/scripts"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
              title="Close"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Link>
          </div>
        </div>
      </div>

      {/* Logo top-left */}
      <div className="absolute left-4 top-4">
        <Link to="/dashboard" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 text-xs font-bold text-white">
            CC
          </span>
        </Link>
      </div>

      {/* Progress bar at top */}
      <div className="absolute left-0 right-0 top-0 h-0.5 bg-white/5">
        <div
          className="h-full bg-indigo-500 transition-all duration-100"
          style={{
            width: containerRef.current
              ? `${(scrollPos / (containerRef.current.scrollHeight - containerRef.current.clientHeight)) * 100}%`
              : "0%",
          }}
        />
      </div>
    </div>
  );
}