"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  createGoalAction,
  toggleGoalCompleteAction,
} from "@/app/actions/goals";
import { formatMoney } from "@/lib/constants";
import {
  Plus,
  Search,
  Check,
  Calendar,
  X,
  Loader2,
  Lock,
  Users,
  PiggyBank,
  Target,
  ArrowUpRight,
} from "lucide-react";

const CATEGORIES = [
  "General",
  "Finance",
  "Career",
  "Health",
  "Family",
  "Home",
  "Personal",
  "Travel",
  "Learning",
];

const CATEGORY_COLORS = {
  Finance: "bg-[#EFFCF6] text-emerald-700",
  Career: "bg-[#EBF4FF] text-sky-700",
  Health: "bg-[#FFF1F5] text-rose-700",
  Family: "bg-[#FFE6D0]/50 text-orange-700",
  Home: "bg-[#F5F3FF] text-violet-700",
  Personal: "bg-slate-100 text-slate-700",
  Travel: "bg-amber-50 text-amber-700",
  Learning: "bg-indigo-50 text-indigo-700",
  General: "bg-slate-100 text-slate-600",
};

const PRIORITY_META = {
  1: { label: "High", cls: "bg-rose-50 text-rose-700 border-rose-200/70" },
  2: { label: "Medium", cls: "bg-amber-50 text-amber-700 border-amber-200/70" },
  3: { label: "Low", cls: "bg-slate-100 text-slate-600 border-slate-200/70" },
};

function getQuarterFromDate(dateStr) {
  if (!dateStr) return null;
  const month = Number(String(dateStr).split("-")[1]);
  if (!month || month < 1 || month > 12) return null;
  return Math.ceil(month / 3);
}

export default function GoalsClient({
  space,
  currentUserId,
  members,
  initialGoals,
  stepsByGoal,
  moneyGoalsByGoal,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [quarterFilter, setQuarterFilter] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSaveGoal(formData) {
    startTransition(async () => {
      const res = await createGoalAction(null, formData);

      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: res?.success || "Goal added!" });
        setModalOpen(false);
      }
    });
  }

  const memberMap = Object.fromEntries(members.map((m) => [m.userId, m]));

  // Summary counts
  const totalCount = initialGoals.length;
  const doneCount = initialGoals.filter((g) => g.status === "done").length;
  const inProgCount = initialGoals.filter(
    (g) => g.status === "in_progress"
  ).length;
  const highPriorityCount = initialGoals.filter(
    (g) => g.priority === 1 && g.status !== "done"
  ).length;
  const completionPct = totalCount
    ? Math.round((doneCount / totalCount) * 100)
    : 0;

  // Filtered goals
  const filteredGoals = initialGoals.filter((g) => {
    if (statusFilter !== "all" && g.status !== statusFilter) return false;
    if (categoryFilter !== "all" && g.category !== categoryFilter) return false;
    if (quarterFilter !== "all") {
      const q = getQuarterFromDate(g.targetDate);
      if (String(q) !== quarterFilter) return false;
    }
    if (ownerFilter === "shared" && g.ownerUserId !== null) return false;
    if (
      ownerFilter !== "all" &&
      ownerFilter !== "shared" &&
      g.ownerUserId !== ownerFilter
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hitTitle = g.title.toLowerCase().includes(q);
      const hitDesc = (g.description || "").toLowerCase().includes(q);
      if (!hitTitle && !hitDesc) return false;
    }
    return true;
  });

  function handleToggleGoal(goal) {
    startTransition(async () => {
      const res = await toggleGoalCompleteAction(space.id, goal.id, goal.status);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else if (res?.status === "done") {
        sileo.success({
          title: "Goal completed!",
          description: goal.title,
        });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Page Header + Search + New Goal CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · {space.planYear} outcomes &amp; milestones
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Goals
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search goals..."
              className="w-full sm:w-64 rounded-full bg-white border border-slate-200/80 pl-10 pr-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 shadow-[0_1px_4px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
          </div>

          <button
            type="button"
            data-tour="goals-add-btn"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition"
          >
            <Plus className="h-4 w-4" />
            New Goal
          </button>
        </div>
      </div>

      {/* 4-Card Bento Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Goals</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {totalCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Planned for {space.planYear}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Completed</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {doneCount}
            </span>
            <span className="text-xs font-semibold text-emerald-600">
              {completionPct}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">In Progress</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {inProgCount}
          </div>
          <div className="text-[11px] text-sky-600 mt-0.5">
            Actively moving forward
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">High Priority Open</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {highPriorityCount}
          </div>
          <div className="text-[11px] text-orange-600 mt-0.5">
            Top focus items
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          {[
            { id: "all", label: "All" },
            { id: "not_started", label: "Not Started" },
            { id: "in_progress", label: "In Progress" },
            { id: "done", label: "Done" },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                statusFilter === st.id
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-full bg-white border border-slate-200/80 px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={quarterFilter}
            onChange={(e) => setQuarterFilter(e.target.value)}
            className="rounded-full bg-white border border-slate-200/80 px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All quarters</option>
            <option value="1">Q1 (Jan–Mar)</option>
            <option value="2">Q2 (Apr–Jun)</option>
            <option value="3">Q3 (Jul–Sep)</option>
            <option value="4">Q4 (Oct–Dec)</option>
          </select>

          {space.type === "group" && (
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded-full bg-white border border-slate-200/80 px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="all">All owners</option>
              <option value="shared">Shared by everyone</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Goals Grid */}
      <div data-tour="goals-list">
      {filteredGoals.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-slate-200/70 p-10 text-center space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="h-12 w-12 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center mx-auto">
            <Target className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {totalCount === 0
              ? `Set your first ${space.planYear} goal`
              : "No goals match these filters"}
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {totalCount === 0
              ? "Start with one meaningful outcome you want to reach this year, then open it to plan steps and quarters."
              : "Try clearing a filter or search term to see all your goals."}
          </p>
          {totalCount === 0 && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold mt-2"
            >
              <Plus className="h-4 w-4" />
              Create your first goal
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => {
            const steps = stepsByGoal[goal.id] || [];
            const stepsDone = steps.filter((s) => s.done).length;
            const stepPct = steps.length
              ? Math.round((stepsDone / steps.length) * 100)
              : 0;
            const linkedMoney = moneyGoalsByGoal[goal.id] || null;
            const isDone = goal.status === "done";
            const quarter = getQuarterFromDate(goal.targetDate);
            const pMeta = PRIORITY_META[goal.priority] || PRIORITY_META[2];
            const catColor =
              CATEGORY_COLORS[goal.category] || CATEGORY_COLORS.General;
            const ownerName = goal.ownerUserId
              ? memberMap[goal.ownerUserId]?.displayName || "Member"
              : "Everyone";

            return (
              <article
                key={goal.id}
                className={`bg-white rounded-[24px] border transition shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between gap-4 ${
                  isDone
                    ? "border-emerald-200/80 bg-emerald-50/15"
                    : "border-slate-200/70"
                }`}
              >
                <div className="space-y-3.5">
                  {/* Top Row: Big Tap Checkbox + Title */}
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleGoal(goal)}
                      aria-label={
                        isDone ? "Mark goal incomplete" : "Mark goal complete"
                      }
                      className={`mt-0.5 h-7 w-7 rounded-full border-2 flex items-center justify-center shrink-0 transition active:scale-90 ${
                        isDone
                          ? "bg-emerald-500 border-emerald-500 text-white shadow-xs"
                          : "border-slate-300 hover:border-[#1A1A1A] bg-white"
                      }`}
                    >
                      {isDone && <Check className="h-4 w-4 stroke-[3]" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/spaces/${space.id}/goals/${goal.id}`}
                        className={`text-base font-semibold leading-snug hover:underline block ${
                          isDone
                            ? "line-through text-slate-400"
                            : "text-slate-900"
                        }`}
                      >
                        {goal.title}
                      </Link>

                      {goal.description && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                          {goal.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Metadata Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pl-10">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${catColor}`}
                    >
                      {goal.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${pMeta.cls}`}
                    >
                      {pMeta.label} priority
                    </span>
                    {goal.targetDate && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                        <Calendar className="h-3 w-3" />
                        {quarter ? `Q${quarter} · ` : ""}
                        {new Date(goal.targetDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                    {space.type === "group" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                        {goal.visibility === "private" ? (
                          <>
                            <Lock className="h-3 w-3" />
                            Private
                          </>
                        ) : (
                          <>
                            <Users className="h-3 w-3" />
                            {ownerName}
                          </>
                        )}
                      </span>
                    )}
                    {isDone && goal.completedAt && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                        Done{" "}
                        {new Date(goal.completedAt).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric" }
                        )}
                      </span>
                    )}
                  </div>

                  {/* Linked Money Goal Savings Card */}
                  {linkedMoney && (
                    <Link
                      href={`/spaces/${space.id}/money`}
                      className="ml-10 block rounded-2xl bg-[#EFFCF6] border border-emerald-200/60 p-3 space-y-1.5 hover:brightness-[0.98] transition"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                          <PiggyBank className="h-3.5 w-3.5 text-emerald-700" />
                          {linkedMoney.name}
                        </span>
                        <span className="font-semibold text-emerald-800 tabular-nums">
                          {formatMoney(
                            linkedMoney.savedSoFar,
                            linkedMoney.currency
                          )}{" "}
                          /{" "}
                          {formatMoney(
                            linkedMoney.targetAmount,
                            linkedMoney.currency
                          )}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(
                                4,
                                Math.round(
                                  (Number(linkedMoney.savedSoFar) /
                                    Math.max(
                                      1,
                                      Number(linkedMoney.targetAmount)
                                    )) *
                                    100
                                )
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </Link>
                  )}

                  {/* Read-only Steps Progress Bar */}
                  {steps.length > 0 && (
                    <div className="pl-10 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 font-medium">
                          Steps progress
                        </span>
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {stepsDone} / {steps.length} ({stepPct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#007BFF] transition-all duration-300"
                          style={{ width: `${stepPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Clean Footer: Progress summary on left, prominent View Goal button on right */}
                <div className="pl-10 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    {steps.length > 0
                      ? `${stepsDone} of ${steps.length} steps done`
                      : "Plan steps & calendar inside"}
                  </span>

                  <Link
                    href={`/spaces/${space.id}/goals/${goal.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shadow-2xs transition"
                  >
                    View goal
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>

      {/* Create Goal Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                New {space.planYear} goal
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={handleSaveGoal} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Goal title *
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Save house deposit, Run a half marathon"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Why this matters (optional)
                </label>
                <textarea
                  name="description"
                  rows={2}
                  placeholder="Add a short note or success criteria..."
                  className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Category
                  </label>
                  <select
                    name="category"
                    defaultValue="General"
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Priority
                  </label>
                  <select
                    name="priority"
                    defaultValue={2}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none"
                  >
                    <option value={1}>High priority</option>
                    <option value={2}>Medium priority</option>
                    <option value={3}>Low priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target date *
                  </label>
                  <input
                    type="date"
                    name="targetDate"
                    required
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none"
                  />
                </div>

                {space.type === "group" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Owner
                    </label>
                    <select
                      name="ownerUserId"
                      defaultValue="shared"
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none"
                    >
                      <option value="shared">Everyone (shared)</option>
                      {members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.displayName}
                          {m.userId === currentUserId ? " (me)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {space.type === "group" && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      Visibility in {space.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Shared goals are visible to everyone in the group.
                    </div>
                  </div>
                  <select
                    name="visibility"
                    defaultValue="shared"
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="shared">Shared</option>
                    <option value="private">Only me</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Add goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
