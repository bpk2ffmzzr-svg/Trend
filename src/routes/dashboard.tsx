import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "~/lib/auth-context";

// Redirect to sign-in if not authenticated
export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  beforeLoad: async ({ location }) => {
    // Client-side redirect — the auth context handles SSR gracefully
  },
});

function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Sign in required
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          You need to be signed in to access the dashboard.
        </p>
        <Link
          to="/sign-in"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
        >
          Sign in
        </Link>
      </div>
    );
  }

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="min-h-dvh bg-gray-50 dark:bg-gray-950">
      {/* Dashboard header */}
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white">
                CC
              </span>
              <span className="text-lg font-bold text-gray-900 dark:text-white">
                ContentCraft
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {user.name}
            </span>
            <button
              onClick={handleSignOut}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Dashboard content */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Welcome, {user.name}!
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Start your content creation workflow below.
          </p>
        </div>

        {/* Quick actions */}
        <div className="mb-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {/* Trend Research */}
          <div className="group cursor-pointer rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-lg font-bold text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300">
              01
            </div>
            <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
              Trend Research
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Discover trending topics across YouTube, TikTok, and Instagram.
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Coming soon &rarr;
            </span>
          </div>

          {/* Video Ideas */}
          <div className="group cursor-pointer rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-lg font-bold text-purple-600 dark:bg-purple-900 dark:text-purple-300">
              02
            </div>
            <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
              Video Ideas
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Generate and refine video ideas from trending topics.
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Coming soon &rarr;
            </span>
          </div>

          {/* Scripts */}
          <Link to="/scripts" className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100 text-lg font-bold text-pink-600 dark:bg-pink-900 dark:text-pink-300">
              03
            </div>
            <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
              Scripts &amp; Teleprompter
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Generate scripts from approved plans and use the teleprompter.
            </p>
            <span className="mt-4 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Open &rarr;
            </span>
          </Link>
        </div>

        {/* Recent activity */}
        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
            Recent Activity
          </h2>
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No recent activity yet. Start by researching trends!
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}