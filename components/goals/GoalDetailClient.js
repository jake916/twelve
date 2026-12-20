"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import {
  updateGoalAction,
  toggleGoalCompleteAction,
  deleteGoalAction,
  addGoalStepAction,
  toggleGoalStepAction,
  deleteGoalStepAction,
  unbreakGoalQuartersAction,
  addGoalPlanItemAction,
  updateGoalPlanItemAction,
  deleteGoalPlanItemAction,
  toggleGoalPlanItemAction,
} from "@/app/actions/goals";
import {
  createTaskAction,
  toggleTaskDoneAction,
  deleteTaskAction,
} from "@/app/actions/tasks";
import { formatMoney } from "@/lib/constants";
import HelpTip from "@/components/HelpTip";
import {
  ArrowLeft,
  Check,
  Calendar,
  Flag,
  Lock,
  Users,
  Pencil,
  Trash2,
  Plus,
  X,
  Sparkles,
  PiggyBank,
  Loader2,
  CalendarDays,
  Undo2,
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

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_LONG = [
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

const PRIORITY_META = {
  1: { label: "High priority", cls: "bg-rose-50 text-rose-700 border-rose-200/70" },
  2: { label: "Medium priority", cls: "bg-amber-50 text-amber-700 border-amber-200/70" },
  3: { label: "Low priority", cls: "bg-slate-100 text-slate-600 border-slate-200/70" },
};

function ProgressRing({ pct, label }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, pct)) / 100) * c;

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="#EEF2F6"
          strokeWidth="12"
        />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={pct === 100 ? "#10B981" : "#007BFF"}
          strokeWidth="12"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-slate-900">{pct}%</span>
        <span className="text-[10px] text-slate-400">{label}</span>
      </div>
    </div>
  );
}

export default function GoalDetailClient({
  space,
  currentUserId,
  members,
  goal,
  steps,
  planItems,
  goalTasks = [],
  linkedMoneyGoal,
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmUnbreakOpen, setConfirmUnbreakOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState(2);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Calendar state: default to target date's month or current month
  const targetMonth = goal.targetDate
    ? Number(String(goal.targetDate).split("-")[1]) || null
    : null;
  const targetDay = goal.targetDate
    ? Number(String(goal.targetDate).split("-")[2]) || null
    : null;
  const [selectedMonth, setSelectedMonth] = useState(
    targetMonth || new Date().getMonth() + 1
  );

  // Add step form state
  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepMonth, setNewStepMonth] = useState(
    targetMonth ? String(targetMonth) : ""
  );

  // Linked plan items inline edit & add state
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editingPlanTitle, setEditingPlanTitle] = useState("");
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanSlot, setNewPlanSlot] = useState("Q1");
  const [quartersUnlocked, setQuartersUnlocked] = useState(
    planItems.length > 0
  );

  const isBrokenIntoQuarters = quartersUnlocked || planItems.length > 0;

  const memberMap = Object.fromEntries(members.map((m) => [m.userId, m]));
  const ownerName = goal.ownerUserId
    ? memberMap[goal.ownerUserId]?.displayName || "Member"
    : "Everyone";

  const isDone = goal.status === "done";
  const stepsDone = steps.filter((s) => s.done).length;
  const overallPct = isDone
    ? 100
    : steps.length > 0
      ? Math.round((stepsDone / steps.length) * 100)
      : goal.status === "in_progress"
        ? 35
        : 0;

  const pMeta = PRIORITY_META[goal.priority] || PRIORITY_META[2];

  // Build 12-month calendar data for this goal
  const calendarByMonth = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const quarter = Math.ceil(m / 3);
    const monthSteps = steps.filter((s) => s.dueMonth === m);
    const monthPlans = planItems.filter(
      (p) =>
        p.month === m ||
        (p.level === "quarter" && p.quarter === quarter && (m === quarter * 3 - 2))
    );
    const isDeadlineMonth = targetMonth === m;
    return {
      month: m,
      short: MONTHS_SHORT[idx],
      long: MONTHS_LONG[idx],
      quarter,
      steps: monthSteps,
      plans: monthPlans,
      isDeadlineMonth,
      totalEvents:
        monthSteps.length + monthPlans.length + (isDeadlineMonth ? 1 : 0),
    };
  });

  const activeMonthData = calendarByMonth[selectedMonth - 1];

  function handleToggleGoal() {
    startTransition(async () => {
      const res = await toggleGoalCompleteAction(space.id, goal.id, goal.status);
      if (res?.error) sileo.error({ title: res.error });
      else if (res?.status === "done") {
        sileo.success({ title: "Goal completed!", description: goal.title });
      }
    });
  }

  function handleConfirmDeleteGoal() {
    startTransition(async () => {
      const res = await deleteGoalAction(space.id, goal.id);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setConfirmDeleteOpen(false);
        sileo.success({ title: "Goal deleted" });
        router.push(`/spaces/${space.id}/goals`);
      }
    });
  }

  function handleSaveEdit(formData) {
    startTransition(async () => {
      const res = await updateGoalAction(null, formData);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: "Goal updated!" });
        setEditOpen(false);
      }
    });
  }

  function handleAddStep(e) {
    e.preventDefault();
    if (!newStepTitle.trim()) return;
    const titleToAdd = newStepTitle.trim();
    const monthToAdd = newStepMonth;
    setNewStepTitle("");
    startTransition(async () => {
      const res = await addGoalStepAction(
        space.id,
        goal.id,
        titleToAdd,
        monthToAdd
      );
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Step added" });
    });
  }

  function handleToggleStep(step) {
    startTransition(async () => {
      const res = await toggleGoalStepAction(
        space.id,
        step.id,
        step.done,
        goal.id
      );
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  function handleDeleteStep(stepId) {
    startTransition(async () => {
      const res = await deleteGoalStepAction(space.id, stepId, goal.id);
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  function handleBreakIntoQuarters() {
    setQuartersUnlocked(true);
    sileo.info({
      title: "Q1–Q4 breakdown enabled",
      description: "Add your own quarterly or monthly milestones below.",
    });
  }

  function handleConfirmUnbreakQuarters() {
    startTransition(async () => {
      if (planItems.length > 0) {
        const res = await unbreakGoalQuartersAction(space.id, goal.id);
        if (res?.error) {
          sileo.error({ title: res.error });
          return;
        }
      }
      setQuartersUnlocked(false);
      setConfirmUnbreakOpen(false);
      sileo.success({ title: "Q1–Q4 breakdown removed" });
    });
  }

  function handleAddPlanItem(e) {
    e.preventDefault();
    if (!newPlanTitle.trim()) return;
    const title = newPlanTitle.trim();
    const slot = newPlanSlot;
    setNewPlanTitle("");
    startTransition(async () => {
      const res = await addGoalPlanItemAction(space.id, goal.id, title, slot);
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Milestone added" });
    });
  }

  function handleSavePlanTitle(itemId) {
    if (!editingPlanTitle.trim()) return;
    const title = editingPlanTitle.trim();
    setEditingPlanId(null);
    startTransition(async () => {
      const res = await updateGoalPlanItemAction(
        space.id,
        goal.id,
        itemId,
        title
      );
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Milestone renamed" });
    });
  }

  function handleDeletePlanItem(itemId) {
    startTransition(async () => {
      const res = await deleteGoalPlanItemAction(space.id, goal.id, itemId);
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  function handleTogglePlanItem(item) {
    startTransition(async () => {
      const res = await toggleGoalPlanItemAction(
        space.id,
        goal.id,
        item.id,
        item.done
      );
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  return (
    <div className="space-y-6">
      {/* Back Breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/spaces/${space.id}/goals`}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#1A1A1A] transition"
        >
          <span className="h-8 w-8 rounded-full bg-white border border-slate-200 flex items-center justify-center">
            <ArrowLeft className="h-4 w-4" />
          </span>
          Back to Goals
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-rose-200 hover:bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-600 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Hero At-a-Glance Card */}
      <section className="bg-white rounded-[28px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <button
            type="button"
            disabled={isPending}
            onClick={handleToggleGoal}
            aria-label={isDone ? "Mark incomplete" : "Mark complete"}
            className={`mt-1 h-9 w-9 rounded-full border-2 flex items-center justify-center shrink-0 transition active:scale-90 ${
              isDone
                ? "bg-emerald-500 border-emerald-500 text-white shadow-xs"
                : "border-slate-300 hover:border-[#1A1A1A] bg-white"
            }`}
          >
            {isDone && <Check className="h-5 w-5 stroke-[3]" />}
          </button>

          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF4FF] text-sky-700">
                {goal.category}
              </span>
              <span
                className={`px-3 py-0.5 rounded-full text-[11px] font-medium border ${pMeta.cls}`}
              >
                {pMeta.label}
              </span>
              <span className="px-3 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 capitalize">
                {goal.status.replace("_", " ")}
              </span>
            </div>

            <h1
              className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                isDone ? "line-through text-slate-400" : "text-[#1A1A1A]"
              }`}
            >
              {goal.title}
            </h1>

            {goal.description && (
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {goal.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
              {goal.targetDate && (
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  Target:{" "}
                  {new Date(goal.targetDate).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              )}
              {space.type === "group" && (
                <span className="inline-flex items-center gap-1.5">
                  {goal.visibility === "private" ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Only visible to you
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5" />
                      Owner: {ownerName}
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        <ProgressRing
          pct={overallPct}
          label={
            steps.length > 0
              ? `${stepsDone}/${steps.length} steps`
              : isDone
                ? "Completed"
                : "Progress"
          }
        />
      </section>

      {/* Main 2-Column Bento: Steps & Plan on Left, 12-Month Goal Calendar & Money on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 7 cols */}
        <div className="xl:col-span-7 space-y-5">
          {/* Steps Checklist Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Steps &amp; Milestones
                </h2>
                <p className="text-xs text-slate-400">
                  {stepsDone} of {steps.length} completed
                </p>
              </div>
              {steps.length > 0 && (
                <span className="text-xs font-semibold text-sky-700 bg-[#EBF4FF] px-3 py-1 rounded-full">
                  {Math.round((stepsDone / steps.length) * 100)}%
                </span>
              )}
            </div>

            {steps.length > 0 && (
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#007BFF] transition-all duration-300"
                  style={{
                    width: `${Math.round((stepsDone / steps.length) * 100)}%`,
                  }}
                />
              </div>
            )}

            <div className="space-y-2.5">
              {steps.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Break this goal into small steps with due months so they plot
                  on your Goal Calendar.
                </div>
              ) : (
                steps.map((step) => (
                  <div
                    key={step.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50/80 hover:bg-slate-50 border border-slate-100 px-4 py-3 transition"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleStep(step)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <span
                        className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                          step.done
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {step.done && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`text-sm ${
                          step.done
                            ? "line-through text-slate-400"
                            : "text-slate-800 font-medium"
                        }`}
                      >
                        {step.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {step.dueMonth && (
                        <button
                          type="button"
                          onClick={() => setSelectedMonth(step.dueMonth)}
                          className="text-[11px] font-semibold text-sky-700 bg-[#EBF4FF] hover:bg-sky-100 rounded-full px-2.5 py-0.5 transition"
                        >
                          {MONTHS_SHORT[step.dueMonth - 1]}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteStep(step.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Delete step"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add Step Inline Form */}
            <form
              onSubmit={handleAddStep}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100"
            >
              <input
                type="text"
                value={newStepTitle}
                onChange={(e) => setNewStepTitle(e.target.value)}
                placeholder="Add a new step for this goal..."
                className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newStepMonth}
                  onChange={(e) => setNewStepMonth(e.target.value)}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 focus:outline-none"
                >
                  <option value="">Any month</option>
                  {MONTHS_LONG.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-semibold shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>
          </section>

          {/* Goal Tasks (linked directly to this goal) */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Tasks for this Goal
                </h2>
                <p className="text-xs text-slate-400">
                  {goalTasks.filter((t) => t.done).length} of {goalTasks.length}{" "}
                  tasks completed · Synced with your Tasks tab
                </p>
              </div>
              <Link
                href={`/spaces/${space.id}/tasks`}
                className="text-xs font-semibold text-[#2038E2] hover:underline shrink-0"
              >
                All tasks →
              </Link>
            </div>

            {goalTasks.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No tasks linked to this goal yet. Add one below and it will
                automatically appear in your Tasks manager.
              </div>
            ) : (
              <div className="space-y-2">
                {goalTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-slate-50/80 border border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            const res = await toggleTaskDoneAction(
                              space.id,
                              t.id,
                              t.done,
                              goal.id
                            );
                            if (res?.error) sileo.error({ title: res.error });
                          });
                        }}
                        className={`h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                          t.done
                            ? "bg-[#2038E2] border-[#2038E2] text-white"
                            : "border-slate-300 bg-white hover:border-[#2038E2]"
                        }`}
                      >
                        {t.done && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold truncate ${
                            t.done
                              ? "line-through text-slate-400"
                              : "text-slate-900"
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                          {t.dueDate && <span>Due {t.dueDate}</span>}
                          <span>
                            {t.priority === 1
                              ? "High priority"
                              : t.priority === 3
                                ? "Low priority"
                                : "Medium priority"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          const res = await deleteTaskAction(
                            space.id,
                            t.id,
                            goal.id
                          );
                          if (res?.error) sileo.error({ title: res.error });
                          else sileo.success({ title: "Task removed" });
                        });
                      }}
                      title="Delete task"
                      className="p-1.5 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                startTransition(async () => {
                  const res = await createTaskAction(space.id, {
                    title: newTaskTitle,
                    dueDate: newTaskDueDate || null,
                    priority: newTaskPriority,
                    goalId: goal.id,
                  });
                  if (res?.error) {
                    sileo.error({ title: res.error });
                  } else {
                    setNewTaskTitle("");
                    setNewTaskDueDate("");
                    sileo.success({
                      title: "Task added to goal!",
                      description: "Also visible in your Tasks manager.",
                    });
                  }
                });
              }}
              className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100"
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a task for this goal..."
                className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
              />
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={newTaskDueDate}
                  onChange={(e) => setNewTaskDueDate(e.target.value)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(Number(e.target.value))}
                  className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
                >
                  <option value={1}>High</option>
                  <option value={2}>Med</option>
                  <option value={3}>Low</option>
                </select>
                <button
                  type="submit"
                  disabled={isPending || !newTaskTitle.trim()}
                  className="inline-flex items-center gap-1 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold shrink-0 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>
          </section>

          {/* Linked Year / Quarter Plan Items */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  Linked Year &amp; Quarter Plan
                  <HelpTip
                    title="Break into Q1–Q4"
                    text="Splits a big yearly goal into 4 smaller quarterly milestones (Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec) so it's easier to stay on track."
                  />
                </h2>
                <p className="text-xs text-slate-400">
                  Quarterly and monthly milestones tied to this goal
                </p>
              </div>
              {isBrokenIntoQuarters ? (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setConfirmUnbreakOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 hover:bg-rose-100 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Unbreak Q1–Q4
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleBreakIntoQuarters}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Break into Q1–Q4
                </button>
              )}
            </div>

            {!isBrokenIntoQuarters ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                This goal isn&apos;t broken into quarters yet. Click{" "}
                <strong className="text-slate-700">Break into Q1–Q4</strong>{" "}
                above to start planning quarterly or monthly milestones.
              </div>
            ) : (
              <>
                {planItems.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                    No milestones added yet. Add your first Q1–Q4 or monthly
                    milestone below.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {planItems.map((item) => {
                      const isEditingThis = editingPlanId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs"
                        >
                          {isEditingThis ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleSavePlanTitle(item.id);
                              }}
                              className="flex items-center gap-2 flex-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editingPlanTitle}
                                onChange={(e) =>
                                  setEditingPlanTitle(e.target.value)
                                }
                                className="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-full bg-[#1A1A1A] text-white px-3 py-1.5 text-[11px] font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPlanId(null)}
                                className="rounded-full bg-slate-200 text-slate-700 px-2.5 py-1.5 text-[11px]"
                              >
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleTogglePlanItem(item)}
                                className="flex items-center gap-3 text-left flex-1 min-w-0"
                              >
                                <span
                                  className={`h-4.5 w-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                    item.done
                                      ? "bg-emerald-500 border-emerald-500 text-white"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  {item.done && <Check className="h-3 w-3" />}
                                </span>
                                <span
                                  className={`truncate ${
                                    item.done
                                      ? "line-through text-slate-400"
                                      : "text-slate-800 font-medium"
                                  }`}
                                >
                                  {item.title}
                                </span>
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="rounded-full bg-[#F5F3FF] text-violet-700 px-2.5 py-0.5 text-[11px] font-semibold">
                                  {item.level === "month" && item.month
                                    ? MONTHS_SHORT[item.month - 1]
                                    : item.quarter
                                      ? `Q${item.quarter}`
                                      : space.planYear}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPlanId(item.id);
                                    setEditingPlanTitle(item.title);
                                  }}
                                  title="Rename milestone"
                                  className="p-1 text-slate-400 hover:text-slate-700"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePlanItem(item.id)}
                                  title="Delete milestone"
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add custom quarterly or monthly milestone (visible only after Break into Q1-Q4) */}
                <form
                  onSubmit={handleAddPlanItem}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100"
                >
                  <input
                    type="text"
                    value={newPlanTitle}
                    onChange={(e) => setNewPlanTitle(e.target.value)}
                    placeholder="Add a quarterly or monthly milestone..."
                    className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={newPlanSlot}
                      onChange={(e) => setNewPlanSlot(e.target.value)}
                      className="rounded-full border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 focus:outline-none"
                    >
                      <optgroup label="Quarters">
                        <option value="Q1">Q1</option>
                        <option value="Q2">Q2</option>
                        <option value="Q3">Q3</option>
                        <option value="Q4">Q4</option>
                      </optgroup>
                      <optgroup label="Months">
                        {MONTHS_LONG.map((m, idx) => (
                          <option key={m} value={`M${idx + 1}`}>
                            {m}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-semibold shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>

        {/* Right 5 cols: 12-Month Goal Calendar + Linked Money Goal */}
        <div className="xl:col-span-5 space-y-5">
          {/* Interactive 12-Month Goal Calendar */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {space.planYear} Goal Calendar
                </h2>
                <p className="text-xs text-slate-400">
                  Click any month to see everything scheduled for this goal
                </p>
              </div>
              <span className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500">
                <CalendarDays className="h-4 w-4" />
              </span>
            </div>

            {/* 12-Month Grid (4 cols x 3 rows) */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {calendarByMonth.map((m) => {
                const isSelected = selectedMonth === m.month;
                const hasItems = m.totalEvents > 0;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m.month);
                      setNewStepMonth(String(m.month));
                    }}
                    className={`rounded-2xl p-2.5 text-left border transition flex flex-col justify-between min-h-[72px] ${
                      isSelected
                        ? "bg-[#1A1A1A] text-white border-[#1A1A1A] shadow-xs"
                        : hasItems
                          ? "bg-[#EBF4FF]/70 border-sky-200/70 hover:border-sky-300 text-slate-900"
                          : "bg-slate-50/70 border-slate-200/60 hover:bg-slate-100 text-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{m.short}</span>
                      {m.isDeadlineMonth && (
                        <Flag
                          className={`h-3 w-3 ${
                            isSelected ? "text-emerald-400" : "text-emerald-600"
                          }`}
                        />
                      )}
                    </div>

                    {/* Event indicator dots */}
                    <div className="flex items-center gap-1 mt-2">
                      {m.steps.length > 0 && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-sky-400" : "bg-[#007BFF]"
                          }`}
                          title={`${m.steps.length} step(s)`}
                        />
                      )}
                      {m.plans.length > 0 && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-violet-300" : "bg-[#8B5CF6]"
                          }`}
                          title={`${m.plans.length} plan item(s)`}
                        />
                      )}
                      {m.totalEvents > 0 ? (
                        <span
                          className={`text-[10px] font-semibold ml-auto ${
                            isSelected ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {m.totalEvents}
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] ${
                            isSelected ? "text-slate-400" : "text-slate-300"
                          }`}
                        >
                          —
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#007BFF]" />
                Steps
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#8B5CF6]" />
                Plan items
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag className="h-3 w-3 text-emerald-600" />
                Target date
              </span>
            </div>

            {/* Selected Month Detail Breakdown */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900">
                  {activeMonthData.long} {space.planYear} (Q
                  {activeMonthData.quarter})
                </div>
                <span className="text-[11px] text-slate-400">
                  {activeMonthData.totalEvents} scheduled
                </span>
              </div>

              {activeMonthData.totalEvents === 0 ? (
                <p className="text-xs text-slate-500">
                  Nothing scheduled for {activeMonthData.long} yet. Add a step
                  on the left and assign it to {activeMonthData.long}!
                </p>
              ) : (
                <div className="space-y-2">
                  {activeMonthData.isDeadlineMonth && (
                    <div className="rounded-xl bg-[#EFFCF6] border border-emerald-200/70 px-3 py-2 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                      <Flag className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Goal Target Deadline
                      {targetDay ? ` (${activeMonthData.short} ${targetDay})` : ""}
                    </div>
                  )}

                  {activeMonthData.steps.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl bg-white border border-slate-200/70 px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <span
                        className={
                          s.done
                            ? "line-through text-slate-400"
                            : "text-slate-800 font-medium"
                        }
                      >
                        {s.title}
                      </span>
                      <span className="text-[10px] font-semibold text-sky-700 bg-[#EBF4FF] px-2 py-0.5 rounded-full">
                        Step
                      </span>
                    </div>
                  ))}

                  {activeMonthData.plans.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl bg-white border border-slate-200/70 px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <span
                        className={
                          p.done
                            ? "line-through text-slate-400"
                            : "text-slate-800 font-medium"
                        }
                      >
                        {p.title}
                      </span>
                      <span className="text-[10px] font-semibold text-violet-700 bg-[#F5F3FF] px-2 py-0.5 rounded-full">
                        Plan
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Linked Money Goal Card */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Linked Savings Goal
              </h2>
              <PiggyBank className="h-4 w-4 text-emerald-600" />
            </div>

            {linkedMoneyGoal ? (
              <div className="rounded-2xl bg-[#EFFCF6] border border-emerald-200/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-950">
                    {linkedMoneyGoal.name}
                  </span>
                  <span className="text-emerald-700 font-semibold">
                    Due{" "}
                    {new Date(linkedMoneyGoal.deadline).toLocaleDateString(
                      "en-US",
                      { month: "short", year: "numeric" }
                    )}
                  </span>
                </div>
                <div className="text-lg font-bold text-emerald-950 tabular-nums">
                  {formatMoney(
                    linkedMoneyGoal.savedSoFar,
                    linkedMoneyGoal.currency
                  )}{" "}
                  <span className="text-xs font-medium text-emerald-700">
                    of{" "}
                    {formatMoney(
                      linkedMoneyGoal.targetAmount,
                      linkedMoneyGoal.currency
                    )}
                  </span>
                </div>
                <Link
                  href={`/spaces/${space.id}/money`}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-50"
                >
                  Open in Money Planner →
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-500 space-y-2">
                <p>No money goal linked to this goal yet.</p>
                <Link
                  href={`/spaces/${space.id}/money`}
                  className="inline-block font-semibold text-[#1A1A1A] hover:underline"
                >
                  Go to Money Planner →
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Unbreak Q1-Q4 Confirmation Popup */}
      {confirmUnbreakOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Unbreak Q1–Q4?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmUnbreakOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              This will remove all quarterly and monthly milestones linked to{" "}
              <strong className="text-slate-800">{goal.title}</strong> and reset
              this section.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmUnbreakOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmUnbreakQuarters}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Yes, unbreak
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Goal Confirmation Popup */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Delete this goal?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to permanently delete{" "}
              <strong className="text-slate-800">{goal.title}</strong> and its
              steps? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDeleteGoal}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete goal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Goal Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Edit goal</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={handleSaveEdit} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />
              <input type="hidden" name="goalId" value={goal.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Goal title *
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  defaultValue={goal.title}
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  defaultValue={goal.description || ""}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Category
                  </label>
                  <select
                    name="category"
                    defaultValue={goal.category}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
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
                    defaultValue={goal.priority}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value={1}>High priority</option>
                    <option value={2}>Medium priority</option>
                    <option value={3}>Low priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target date *
                  </label>
                  <input
                    type="date"
                    name="targetDate"
                    required
                    defaultValue={goal.targetDate || ""}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    name="status"
                    defaultValue={goal.status}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>

              {space.type === "group" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Owner
                    </label>
                    <select
                      name="ownerUserId"
                      defaultValue={goal.ownerUserId || "shared"}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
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
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Visibility
                    </label>
                    <select
                      name="visibility"
                      defaultValue={goal.visibility}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value="shared">Shared</option>
                      <option value="private">Only me</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
