"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  saveCheckinAction,
  carryOverGoalToNextMonthAction,
} from "@/app/actions/checkins";
import { calculateSpaceFinanceSummary, toSpaceCurrency } from "@/lib/money/calculator";
import { formatMoney } from "@/lib/constants";
import HelpTip from "@/components/HelpTip";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
import {
  CheckCircle2,
  Circle,
  Sparkles,
  ArrowRight,
  PiggyBank,
  Target,
  Loader2,
  Users,
  CalendarDays,
  BookOpen,
} from "lucide-react";

function getGoalMonth(targetDate) {
  if (!targetDate) return null;
  const parts = String(targetDate).split("-").map(Number);
  if (parts.length >= 2 && parts[1] >= 1 && parts[1] <= 12) return parts[1];
  return null;
}

export default function CheckinClient({
  space,
  currentUserId,
  initialCheckins,
  goals,
  moneyGoals,
  contributions,
}) {
  const [isPending, startTransition] = useTransition();
  const currentMonth = new Date().getMonth() + 1;
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  // Track edits per month so switching months preserves/loads cleanly
  const myCheckinByMonth = useMemo(() => {
    const map = {};
    for (const c of initialCheckins) {
      if (c.userId === currentUserId) {
        map[c.month] = c;
      }
    }
    return map;
  }, [initialCheckins, currentUserId]);

  const [drafts, setDrafts] = useState({});

  const currentSaved = myCheckinByMonth[selectedMonth] || null;
  const activeDraft = drafts[selectedMonth] ?? {
    wins: currentSaved?.wins || "",
    misses: currentSaved?.misses || "",
    nextMonthFocus: currentSaved?.nextMonthFocus || "",
  };

  function updateDraft(field, value) {
    setDrafts((prev) => ({
      ...prev,
      [selectedMonth]: {
        wins: prev[selectedMonth]?.wins ?? currentSaved?.wins ?? "",
        misses: prev[selectedMonth]?.misses ?? currentSaved?.misses ?? "",
        nextMonthFocus:
          prev[selectedMonth]?.nextMonthFocus ??
          currentSaved?.nextMonthFocus ??
          "",
        [field]: value,
      },
    }));
  }

  const spaceCurrency = space.currency || "NGN";
  const monthLabel = MONTHS[selectedMonth - 1] || `Month ${selectedMonth}`;
  const nextMonthLabel =
    selectedMonth < 12 ? MONTHS[selectedMonth] : `${space.planYear + 1}`;
  const selectedMonthKey = `${space.planYear}-${String(selectedMonth).padStart(2, "0")}`;

  // Goals due in selectedMonth
  const monthGoals = useMemo(
    () => goals.filter((g) => getGoalMonth(g.targetDate) === selectedMonth),
    [goals, selectedMonth]
  );
  const completedGoals = monthGoals.filter((g) => g.status === "done");
  const unfinishedGoals = monthGoals.filter((g) => g.status !== "done");

  // Savings pulse for selectedMonth
  const monthlySavingsTarget = useMemo(() => {
    const summary = calculateSpaceFinanceSummary({
      moneyGoals,
      spaceCurrency,
      planYear: space.planYear,
    });
    return summary.totalMonthlyNeeded;
  }, [moneyGoals, spaceCurrency, space.planYear]);

  const savedInSelectedMonth = useMemo(() => {
    return contributions
      .filter((c) => c.month === selectedMonthKey)
      .reduce((sum, c) => {
        const amt = Math.max(0, Number(c.amount) || 0);
        return (
          sum +
          Math.round(
            toSpaceCurrency(
              amt,
              c.goalCurrency || spaceCurrency,
              spaceCurrency,
              c.goalExchangeRate
            )
          )
        );
      }, 0);
  }, [contributions, selectedMonthKey, spaceCurrency]);

  const savingsPct =
    monthlySavingsTarget > 0
      ? Math.min(100, Math.round((savedInSelectedMonth / monthlySavingsTarget) * 100))
      : savedInSelectedMonth > 0
        ? 100
        : 0;

  // Group members' reflections for selectedMonth (excluding current user)
  const teamReflections = useMemo(
    () =>
      initialCheckins.filter(
        (c) => c.month === selectedMonth && c.userId !== currentUserId
      ),
    [initialCheckins, selectedMonth, currentUserId]
  );

  // Months that have my check-in
  const completedMonthCount = Object.keys(myCheckinByMonth).length;

  // Timeline of my check-ins across the year (newest month first)
  const myTimeline = useMemo(
    () =>
      Object.values(myCheckinByMonth).sort((a, b) => b.month - a.month),
    [myCheckinByMonth]
  );

  function handleSaveCheckin(e) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCheckinAction(space.id, {
        month: selectedMonth,
        wins: activeDraft.wins,
        misses: activeDraft.misses,
        nextMonthFocus: activeDraft.nextMonthFocus,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: `${monthLabel} check-in saved!`,
          description: "Your monthly reflection is recorded.",
        });
      }
    });
  }

  function handleCarryOver(goal) {
    startTransition(async () => {
      const res = await carryOverGoalToNextMonthAction(
        space.id,
        goal.id,
        space.planYear,
        selectedMonth
      );
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: `Carried over to ${nextMonthLabel}`,
          description: `"${goal.title}" moved into ${nextMonthLabel}.`,
        });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · 5-minute end-of-month review for {space.planYear}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A] inline-flex items-center gap-2">
            Monthly Check-in
            <HelpTip
              title="Monthly Check-in"
              text="A 5-minute end-of-month review showing what you finished, how much you saved, and your #1 focus for next month so your yearly plan stays on track."
            />
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 self-start md:self-auto rounded-full bg-white border border-slate-200/80 px-4 py-2 text-xs font-semibold text-slate-700 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>
            <strong className="text-slate-900">{completedMonthCount}</strong> / 12
            months reviewed
          </span>
        </div>
      </div>

      {/* 12-Month Selector Strip */}
      <div
        data-tour="checkin-months"
        className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-3"
      >
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
          {MONTHS.map((name, idx) => {
            const m = idx + 1;
            const isSelected = selectedMonth === m;
            const isDone = Boolean(myCheckinByMonth[m]);
            const isCurrent = m === currentMonth;
            return (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedMonth(m)}
                className={`relative rounded-2xl px-2.5 py-2.5 text-xs font-semibold transition flex flex-col items-center justify-center gap-1 ${
                  isSelected
                    ? "bg-[#1A1A1A] text-white shadow-xs"
                    : "bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{name.slice(0, 3)}</span>
                <span className="flex items-center gap-1">
                  {isDone ? (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-emerald-400" : "bg-emerald-500"
                      }`}
                    />
                  ) : isCurrent ? (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-sky-300" : "bg-sky-500"
                      }`}
                    />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-transparent" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 5 Cols: Auto-Generated Month Snapshot */}
        <div className="xl:col-span-5 space-y-5">
          {/* Savings Pulse for Selected Month */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {monthLabel} Savings Pulse
                </h2>
                <p className="text-xs text-slate-400">
                  Actual deposits vs. monthly savings target
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center">
                <PiggyBank className="h-4 w-4" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                <div className="text-[11px] text-slate-500">
                  Saved in {monthLabel.slice(0, 3)}
                </div>
                <div className="mt-1 text-lg font-bold text-emerald-600 tabular-nums">
                  {formatMoney(savedInSelectedMonth, spaceCurrency)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                <div className="text-[11px] text-slate-500">Monthly Target</div>
                <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {formatMoney(monthlySavingsTarget, spaceCurrency)}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">
                  Monthly savings progress
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {savingsPct}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(savingsPct, savedInSelectedMonth > 0 ? 4 : 0)}%` }}
                />
              </div>
            </div>

            <Link
              href={`/spaces/${space.id}/money`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              Open Money Planner
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Goals Due in Selected Month */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {monthLabel} Goals Snapshot
                </h2>
                <p className="text-xs text-slate-400">
                  {completedGoals.length} completed · {unfinishedGoals.length}{" "}
                  remaining
                </p>
              </div>
              <div className="h-9 w-9 rounded-2xl bg-[#EBF4FF] text-sky-700 flex items-center justify-center">
                <Target className="h-4 w-4" />
              </div>
            </div>

            {monthGoals.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center space-y-2">
                <CalendarDays className="h-5 w-5 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">
                  No goals had a target date in {monthLabel}.
                </p>
                <Link
                  href={`/spaces/${space.id}/goals`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline"
                >
                  View all goals <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {completedGoals.map((g) => (
                  <Link
                    key={g.id}
                    href={`/spaces/${space.id}/goals/${g.id}`}
                    className="rounded-2xl bg-[#EFFCF6] border border-emerald-200/60 p-3.5 flex items-center justify-between gap-3 hover:bg-emerald-50 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {g.title}
                      </span>
                    </div>
                    <span className="rounded-full bg-white text-emerald-700 px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                      Done
                    </span>
                  </Link>
                ))}

                {unfinishedGoals.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-2xl bg-[#FFE6D0]/50 border border-orange-200/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <Link
                      href={`/spaces/${space.id}/goals/${g.id}`}
                      className="flex items-center gap-2.5 min-w-0 hover:underline"
                    >
                      <Circle className="h-4 w-4 text-orange-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {g.title}
                      </span>
                    </Link>

                    {selectedMonth < 12 && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleCarryOver(g)}
                        className="inline-flex items-center gap-1 self-start sm:self-auto rounded-full bg-white border border-orange-200 hover:bg-orange-50 px-3 py-1 text-[11px] font-semibold text-orange-800 shrink-0 transition disabled:opacity-60"
                      >
                        Carry to {nextMonthLabel.slice(0, 3)}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 7 Cols: 3-Question Reflection Form + Group Reflections */}
        <div className="xl:col-span-7 space-y-5">
          <section
            data-tour="checkin-reflections"
            className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {monthLabel} {space.planYear} Reflection
                </h2>
                <p className="text-xs text-slate-400">
                  Take 5 minutes to capture your wins, blockers, and next focus
                </p>
              </div>
              {currentSaved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EFFCF6] text-emerald-700 border border-emerald-200 px-3 py-1 text-[11px] font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
            </div>

            <form onSubmit={handleSaveCheckin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  1. What went well in {monthLabel}? (Wins)
                </label>
                <textarea
                  rows={3}
                  value={activeDraft.wins}
                  onChange={(e) => updateDraft("wins", e.target.value)}
                  placeholder="Celebrate progress, habits you kept, savings milestones hit..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 focus:bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  2. What got in the way? (Misses &amp; blockers)
                </label>
                <textarea
                  rows={3}
                  value={activeDraft.misses}
                  onChange={(e) => updateDraft("misses", e.target.value)}
                  placeholder="Unexpected expenses, distractions, things that took longer than planned..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 focus:bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  3. What&apos;s your #1 focus for {nextMonthLabel}?
                </label>
                <textarea
                  rows={3}
                  value={activeDraft.nextMonthFocus}
                  onChange={(e) =>
                    updateDraft("nextMonthFocus", e.target.value)
                  }
                  placeholder={`The one thing that will make ${nextMonthLabel} a win...`}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 focus:bg-white px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15 resize-none"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-6 py-2.5 text-xs font-semibold shadow-sm transition disabled:opacity-60"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Save {monthLabel} Check-in
                </button>
              </div>
            </form>
          </section>

          {/* Group Members' Reflections */}
          {space.type === "group" && (
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Group Reflections · {monthLabel}
                  </h2>
                  <p className="text-xs text-slate-400">
                    What other members shared for {monthLabel}
                  </p>
                </div>
                <Users className="h-4 w-4 text-slate-400" />
              </div>

              {teamReflections.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                  No other members have checked in for {monthLabel} yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {teamReflections.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2 text-xs"
                    >
                      <div className="font-bold text-slate-900">
                        {c.memberName || "Member"}
                      </div>
                      {c.wins && (
                        <div>
                          <span className="font-semibold text-emerald-700">
                            Wins:{" "}
                          </span>
                          <span className="text-slate-700">{c.wins}</span>
                        </div>
                      )}
                      {c.misses && (
                        <div>
                          <span className="font-semibold text-amber-700">
                            Blockers:{" "}
                          </span>
                          <span className="text-slate-700">{c.misses}</span>
                        </div>
                      )}
                      {c.nextMonthFocus && (
                        <div>
                          <span className="font-semibold text-sky-700">
                            Next focus:{" "}
                          </span>
                          <span className="text-slate-700">
                            {c.nextMonthFocus}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Year-at-a-Glance Past Check-ins Timeline */}
      {myTimeline.length > 0 && (
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Your {space.planYear} Check-in Story
              </h2>
              <p className="text-xs text-slate-400">
                Click any month to revisit or update your notes
              </p>
            </div>
            <BookOpen className="h-4 w-4 text-slate-400" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myTimeline.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedMonth(entry.month)}
                className={`text-left rounded-2xl border p-4 transition space-y-2 ${
                  selectedMonth === entry.month
                    ? "border-[#1A1A1A] bg-slate-50"
                    : "border-slate-200/80 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {MONTHS[entry.month - 1]} {entry.planYear}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                {entry.wins && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    <strong className="text-emerald-700">Win:</strong>{" "}
                    {entry.wins}
                  </p>
                )}
                {entry.nextMonthFocus && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    <strong className="text-sky-700">Next focus:</strong>{" "}
                    {entry.nextMonthFocus}
                  </p>
                )}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
