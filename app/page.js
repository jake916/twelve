import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isNeonAuthConfigured } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { CalendarRange, CheckCircle2, AlertCircle } from "lucide-react";
import { ShellSkeleton } from "@/components/Skeletons";

export const instant = false;

async function HomeRouter() {
  const authReady = isNeonAuthConfigured();
  const dbReady = Boolean(
    process.env.DATABASE_URL_APP || process.env.DATABASE_URL
  );

  if (!authReady || !dbReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 px-4 py-10">
        <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <CalendarRange className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                Twelve Setup
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Connect your Neon database and Neon Auth in{" "}
                <code className="font-mono text-xs bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
                  .env.local
                </code>
              </p>
            </div>
          </div>

          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              {dbReady ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
              )}
              <div>
                <span className="font-medium">Neon Postgres URLs:</span> set{" "}
                <code className="font-mono text-xs">DATABASE_URL_OWNER</code>{" "}
                and <code className="font-mono text-xs">DATABASE_URL_APP</code>.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              {authReady ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
              )}
              <div>
                <span className="font-medium">Neon Managed Better Auth:</span>{" "}
                set <code className="font-mono text-xs">NEON_AUTH_BASE_URL</code>{" "}
                and{" "}
                <code className="font-mono text-xs">
                  NEON_AUTH_COOKIE_SECRET
                </code>{" "}
                (32+ chars).
              </div>
            </li>
          </ul>

          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 text-xs font-mono text-zinc-700 dark:text-zinc-300 space-y-1">
            <div># After filling .env.local, run:</div>
            <div>npm run db:push</div>
            <div>npm run db:rls</div>
          </div>
        </div>
      </div>
    );
  }

  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  const { profile, personalSpace } = await ensureProfileAndPersonalSpace(user);
  if (!profile.onboarded) {
    redirect("/onboarding");
  }

  redirect(`/spaces/${personalSpace.id}`);
}

export default function HomePage() {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <HomeRouter />
    </Suspense>
  );
}
