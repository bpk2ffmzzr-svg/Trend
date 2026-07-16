import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <div className="min-h-dvh bg-white dark:bg-gray-950">
      {/* Navigation */}
      <header className="border-b border-gray-100 dark:border-gray-800">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white">
              CC
            </span>
            <span className="text-lg font-bold text-gray-900 dark:text-white">
              ContentCraft
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="#features"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Features
            </a>
            <Link
              to="/sign-in"
              className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            >
              Sign in
            </Link>
            <Link
              to="/sign-up"
              className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 hover:shadow-md"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 pb-24 pt-16 sm:pb-32 sm:pt-24">
        {/* Background gradient */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(45%_40%_at_50%_60%,rgba(99,102,241,0.08),transparent)]" />

        <div className="mx-auto max-w-5xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-sm font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            For YouTube, TikTok &amp; Instagram creators
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-6xl lg:text-7xl">
            Go from{" "}
            <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              idea
            </span>{" "}
            to{" "}
            <span className="bg-gradient-to-r from-purple-600 to-pink-500 bg-clip-text text-transparent">
              script
            </span>{" "}
            without switching tabs.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600 dark:text-gray-400 sm:text-xl">
            Research trending topics, brainstorm and refine video ideas, generate
            scripts, and read them on a teleprompter — no more hopping between a
            dozen tabs and tools.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <a
              href="mailto:hello@contentcraft.app"
              className="w-full rounded-xl bg-indigo-600 px-8 py-3.5 text-center text-base font-semibold text-white shadow-lg transition-all hover:bg-indigo-500 hover:shadow-xl sm:w-auto"
            >
              Join the waitlist
            </a>
            <a
              href="#features"
              className="w-full rounded-xl border border-gray-200 bg-white px-8 py-3.5 text-center text-base font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 sm:w-auto"
            >
              See features
            </a>
          </div>
        </div>
      </section>

      {/* Value Prop Cards */}
      <section
        id="features"
        className="border-y border-gray-100 bg-gray-50/50 px-6 py-20 dark:border-gray-800 dark:bg-gray-900/50"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-16 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              The creator&#39;s pre-production pipeline
            </h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
              What used to take six tools now takes one. From trend to script,
              we&#39;ve got you covered.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {/* Step 1 */}
            <div className="group relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-lg font-bold text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300">
                01
              </div>
              <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                Trend Research
              </h3>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                See what&#39;s trending on YouTube, TikTok, and Instagram.
                Search by platform, save what resonates, and never run out of
                relevant ideas.
              </p>
            </div>

            {/* Step 2 */}
            <div className="group relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-lg font-bold text-purple-600 dark:bg-purple-900 dark:text-purple-300">
                02
              </div>
              <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                Idea Generation
              </h3>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                Turn trends into video concepts. Accept, edit, or reject
                suggestions — your approved ideas become structured Video Plans
                ready for scripting.
              </p>
            </div>

            {/* Step 3 */}
            <div className="group relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100 text-lg font-bold text-pink-600 dark:bg-pink-900 dark:text-pink-300">
                03
              </div>
              <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                Script Generation
              </h3>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                Generate full scripts from approved plans. Scene headings,
                timings, notes — only available once you&#39;ve signed off on the
                plan.
              </p>
            </div>

            {/* Step 4 */}
            <div className="group relative rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-lg font-bold text-emerald-600 dark:bg-emerald-900 dark:text-emerald-300">
                04
              </div>
              <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
                Teleprompter
              </h3>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                Read your script on a full-screen teleprompter with adjustable
                speed and mirror mode for physical teleprompter hardware.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Preview */}
      <section className="px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-indigo-50 to-purple-50 p-8 dark:border-gray-700 dark:from-gray-800 dark:to-gray-800 sm:p-12">
            <div className="mx-auto max-w-2xl text-center">
              <span className="mb-3 inline-block rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300">
                Coming soon
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                Your dashboard, your workflow
              </h2>
              <p className="mt-4 text-gray-600 dark:text-gray-400">
                One place to manage everything: saved trends, idea boards, video
                plans, and scripts. Start a new workflow in seconds, pick up
                where you left off, and ship content faster.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 px-6 py-8 dark:border-gray-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 text-xs font-bold text-white">
              CC
            </span>
            <span className="text-sm font-semibold text-gray-900 dark:text-white">
              ContentCraft
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-500">
            &copy; {new Date().getFullYear()} ContentCraft. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}