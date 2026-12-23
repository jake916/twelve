import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import { formatMoney } from "@/lib/constants";
import { calculateSpaceFinanceSummary } from "@/lib/money/calculator";
import { calculateFundsAllocation } from "@/lib/money/allocator";
import DashboardAiBanner from "@/components/ai/DashboardAiBanner";
import { DashboardSkeleton } from "@/components/Skeletons";
import {
  Target,
  PiggyBank,
  CalendarDays,
  CheckCircle2,
  ArrowUpRight,
  Plus,
  ChevronRight,
  ClipboardCheck,
  Sparkles,
} from "lucide-react";

export const instant = false;

const { goals, moneyGoals, tasks, financeProfile, activityLog } = schema;

function GoalsRing({ done, inProgress, notStarted }) {
  const total = done + inProgress + notStarted;
  const safeTotal = Math.max(1, total);
  const r = 46;
  const c = 2 * Math.PI * r;

  const doneLen = (done / safeTotal) * c;
  const inProgLen = (inProgress / safeTotal) * c;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="#EEF2F6"
            strokeWidth="15"
          />
          {done > 0 && (
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#2038E2"
              strokeWidth="15"
              strokeDasharray={`${doneLen} ${c}`}
              strokeDashoffset="0"
            />
          )}
          {inProgress > 0 && (
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#FF5A00"
              strokeWidth="15"
              strokeDasharray={`${inProgLen} ${c}`}
              strokeDashoffset={-doneLen}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900">
            {done}/{total}
          </span>
          <span className="text-[11px] text-slate-400">Goals done</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#2038E2]" />
          Completed: <strong className="text-slate-900">{done}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#FF5A00]" />
          In Progress: <strong className="text-slate-900">{inProgress}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          Not Started: <strong className="text-slate-900">{notStarted}</strong>
        </span>
      </div>
    </div>
  );
}

const PASTEL_STYLES = [
  "bg-[#FFE6D0]/55",
  "bg-[#EBF4FF]",
  "bg-[#EEF0FF]",
  "bg-[#FFF2EB]",
];

const BAR_COLORS = [
  "bg-[#2038E2]",
  "bg-[#007BFF]",
  "bg-[#FF5A00]",
  "bg-[#1A1A1A]",
];

async function DashboardInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect("/auth/sign-in");

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const monthLabel = new Date().toLocaleString("en-US", { month: "long" });

  const data = await withUserDb(user.id, async (tx) => {
    const [spaceGoals, spaceMoneyGoals, openTasks, financeRows, recentFeed] =
      await Promise.all([
        tx
          .select()
          .from(goals)
          .where(
            and(eq(goals.spaceId, spaceId), eq(goals.planYear, space.planYear))
          ),
        tx
          .select()
          .from(moneyGoals)
          .where(
            and(
              eq(moneyGoals.spaceId, spaceId),
              eq(moneyGoals.planYear, space.planYear)
            )
          ),
        tx
          .select()
          .from(tasks)
          .where(and(eq(tasks.spaceId, spaceId), eq(tasks.done, false)))
          .orderBy(asc(tasks.dueDate), asc(tasks.priority), desc(tasks.createdAt))
          .limit(6),
        tx
          .select()
          .from(financeProfile)
          .where(eq(financeProfile.spaceId, spaceId))
          .limit(1),
        tx
          .select()
          .from(activityLog)
          .where(eq(activityLog.spaceId, spaceId))
          .orderBy(desc(activityLog.createdAt))
          .limit(4),
      ]);

    return {
      spaceGoals,
      spaceMoneyGoals,
      openTasks,
      finance: financeRows[0] || {
        monthlyIncome: "0",
        monthlyFixedExpenses: "0",
      },
      recentFeed,
    };
  });

  const goalsDone = data.spaceGoals.filter((g) => g.status === "done").length;
  const goalsInProg = data.spaceGoals.filter(
    (g) => g.status === "in_progress"
  ).length;
  const goalsNotStarted = data.spaceGoals.filter(
    (g) => g.status === "not_started"
  ).length;

  const totalTarget = data.spaceMoneyGoals.reduce(
    (sum, g) => sum + Number(g.targetAmount || 0),
    0
  );
  const totalSaved = data.spaceMoneyGoals.reduce(
    (sum, g) => sum + Number(g.savedSoFar || 0),
    0
  );
  const monthlyIncome = Number(data.finance.monthlyIncome || 0);
  const baseFinance = calculateSpaceFinanceSummary({
    moneyGoals: data.spaceMoneyGoals,
    monthlyIncome,
    monthlyFixedExpenses: data.finance.monthlyFixedExpenses,
    spaceCurrency: space.currency || "NGN",
    planYear: space.planYear,
  });
  const syncedAllocation = calculateFundsAllocation({
    monthlyIncome,
    totalMonthlyGoalsNeeded: baseFinance.totalMonthlyNeeded,
    budgetPrinciple: data.finance.budgetPrinciple || "50_30_20",
    cushionPercent: data.finance.cushionPercent,
    investPercent: data.finance.investPercent,
    customSavingsAmount: data.finance.customSavingsAmount,
    customInvestAmount: data.finance.customInvestAmount,
    expenseItems: data.finance.expenseItems,
  });
  const availableToSave = syncedAllocation.availableForMoneyGoals;
  const syncedSummary = calculateSpaceFinanceSummary({
    moneyGoals: data.spaceMoneyGoals,
    monthlyIncome,
    monthlyFixedExpenses: syncedAllocation.effectiveMonthlyExpenses,
    availableForSavingsOverride: availableToSave,
    spaceCurrency: space.currency || "NGN",
    planYear: space.planYear,
  });

  const basePath = `/spaces/${space.id}`;

  return (
    <div className="space-y-6">
      {/* Header Row — matches Twelve Admin bento header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.type === "personal"
              ? "Your private yearly plan and savings tracker"
              : "Shared group space — everyone here plans together"}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            {space.name} · {space.planYear}
          </h1>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-white border border-slate-200/80 px-4 py-2 text-xs font-semibold text-emerald-700 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          On track
        </span>
      </div>

      {/* Full-Width Twelve AI Hero Banner (Orange until set up -> Electric Blue once ready) */}
      <DashboardAiBanner
        initialBusinessProfile={data.finance.businessProfile}
        planYear={space.planYear}
        currency={space.currency}
        hasShortfall={syncedSummary.hasShortfall}
        shortfallAmount={syncedSummary.shortfallAmount}
      />

      {/* 3-Column Bento Grid — mirrors Admin Overview Bento */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Tall Column: My Tasks (pastel cards) */}
        <section
          data-tour="dashboard-tasks"
          className="xl:col-span-3 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                My Tasks
              </h2>
              <p className="text-[11px] text-slate-400">
                {data.openTasks.length} upcoming task
                {data.openTasks.length === 1 ? "" : "s"}
              </p>
            </div>
            <Link
              href={`${basePath}/tasks`}
              title="Open Tasks"
              className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition"
            >
              <Plus className="h-4 w-4" />
            </Link>
          </div>

          {data.openTasks.length === 0 ? (
            <div className="flex-1 flex flex-col justify-center space-y-3">
              <div className="rounded-2xl bg-[#FFE6D0]/50 p-4 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  Add your daily tasks
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Turn your {space.planYear} goals into focused daily &amp;
                  weekly actions in the Tasks tab.
                </p>
              </div>
              <div className="rounded-2xl bg-[#EBF4FF] p-4 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  Plan your savings
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Add money goals with deadlines and Twelve calculates what to
                  save every month.
                </p>
              </div>
              <div className="rounded-2xl bg-[#EFFCF6] p-4 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  Monthly check-in
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Review wins, misses, and carry over unfinished goals at the
                  end of each month.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {data.openTasks.map((item, idx) => (
                <Link
                  key={item.id}
                  href={`${basePath}/tasks`}
                  className={`block rounded-2xl ${PASTEL_STYLES[idx % PASTEL_STYLES.length]} p-3.5 transition hover:opacity-90`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </div>
                      {item.dueDate && (
                        <div className="text-[10px] text-slate-500 mt-1">
                          Due {item.dueDate}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <Link
            href={`${basePath}/tasks`}
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2038E2] hover:underline"
          >
            View all tasks
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        {/* Center Column: Goals Ring + Income Check on top, Money Goals bars on bottom */}
        <div className="xl:col-span-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Goals Overview Donut */}
            <section
              data-tour="dashboard-goals"
              className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Goals Overview
                </h2>
                <Link
                  href={`${basePath}/goals`}
                  className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <GoalsRing
                done={goalsDone}
                inProgress={goalsInProg}
                notStarted={goalsNotStarted}
              />
            </section>

            {/* Income & Savings Check */}
            <section
              data-tour="dashboard-savings"
              className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Savings Snapshot
                  </h2>
                  <Link
                    href={`${basePath}/money`}
                    className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl bg-slate-50 p-3.5">
                    <div className="text-[11px] text-slate-500">
                      Total saved across goals
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                      {formatMoney(totalSaved, space.currency)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      of {formatMoney(totalTarget, space.currency)} target
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#EFFCF6] p-3.5">
                    <div className="text-[11px] text-emerald-800">
                      Monthly capacity after fixed expenses
                    </div>
                    <div className="text-lg font-bold text-emerald-900 mt-0.5 tabular-nums">
                      {formatMoney(availableToSave, space.currency)} / mo
                    </div>
                  </div>
                </div>
              </div>

              <Link
                href={`${basePath}/money`}
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Open Money Planner
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          </div>

          {/* Money Goals Progress Bars (mirrors Feature Usage / Invoice Overview) */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Money Goals Progress
                </h2>
                <p className="text-xs text-slate-400">
                  Track how close you are to each savings target
                </p>
              </div>
              <Link
                href={`${basePath}/money`}
                className="rounded-full bg-slate-100 hover:bg-slate-200/80 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition"
              >
                Manage
              </Link>
            </div>

            {data.spaceMoneyGoals.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-2">
                <PiggyBank className="h-6 w-6 text-slate-400 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">
                  No money goals yet
                </div>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  Add a target like Rent, Emergency Fund, or House Deposit to
                  see your monthly savings breakdown here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {data.spaceMoneyGoals.slice(0, 5).map((mg, idx) => {
                  const target = Math.max(1, Number(mg.targetAmount || 0));
                  const saved = Number(mg.savedSoFar || 0);
                  const pct = Math.min(
                    100,
                    Math.max(4, Math.round((saved / target) * 100))
                  );
                  return (
                    <div key={mg.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-700 truncate">
                          {mg.name}
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatMoney(saved, mg.currency)} /{" "}
                          {formatMoney(target, mg.currency)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Quick Jump Cards + Recent Activity */}
        <div className="xl:col-span-3 space-y-5">
          {/* Quick Links Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Planner Shortcuts
              </h2>
              <span className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  title: "Goals & Steps",
                  sub: `${data.spaceGoals.length} active goals`,
                  href: `${basePath}/goals`,
                  icon: Target,
                },
                {
                  title: "Year & Quarter Plan",
                  sub: `Q1–Q4 & 12 months`,
                  href: `${basePath}/plan`,
                  icon: CalendarDays,
                },
                {
                  title: "Monthly Check-in",
                  sub: `${monthLabel} reflection`,
                  href: `${basePath}/checkin`,
                  icon: ClipboardCheck,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/50 hover:bg-slate-50 px-3.5 py-3 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {item.sub}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Recent Activity Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Recent Activity
            </h2>

            {data.recentFeed.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Your recent updates will appear here as you tick off goals and
                log contributions.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.recentFeed.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-slate-200/70 p-3 space-y-1"
                  >
                    <div className="text-xs font-semibold text-slate-900 capitalize">
                      {ev.action.replace(/_/g, " ")}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(ev.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function SpaceDashboardPage({ params }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardInner paramsPromise={params} />
    </Suspense>
  );
}
