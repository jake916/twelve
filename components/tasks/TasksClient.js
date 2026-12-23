"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  createTaskAction,
  toggleTaskDoneAction,
  updateTaskAction,
  deleteTaskAction,
} from "@/app/actions/tasks";
import HelpTip from "@/components/HelpTip";
import {
  Plus,
  Check,
  Calendar,
  Target,
  Pencil,
  Trash2,
  X,
  Loader2,
  Search,
  CheckSquare,
  AlertTriangle,
  User,
} from "lucide-react";

function toDateStr(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDaysStr(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

function formatDueDate(dateStr, todayStr, tomorrowStr) {
  if (!dateStr) return "No date";
  if (dateStr === todayStr) return "Today";
  if (dateStr === tomorrowStr) return "Tomorrow";
  const parts = String(dateStr).split("-").map(Number);
  if (parts.length < 3) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const PRIORITY_META = {
  1: { label: "High", dot: "bg-[#FF5A00]", pill: "bg-[#FFE6D0] text-[#FF5A00]" },
  2: { label: "Medium", dot: "bg-[#007BFF]", pill: "bg-[#EBF4FF] text-[#2038E2]" },
  3: { label: "Low", dot: "bg-slate-400", pill: "bg-slate-100 text-slate-600" },
};

export default function TasksClient({
  space,
  initialTasks,
  goals,
  members,
}) {
  const [isPending, startTransition] = useTransition();

  const todayStr = toDateStr(new Date());
  const tomorrowStr = addDaysStr(1);
  const weekEndStr = addDaysStr(7);

  // Quick-add form state
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState(2);
  const [goalId, setGoalId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");

  // Filters
  const [view, setView] = useState("open"); // 'open' | 'today' | 'week' | 'overdue' | 'completed'
  const [goalFilter, setGoalFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Edit & delete modals
  const [editTarget, setEditTarget] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState(2);
  const [editGoalId, setEditGoalId] = useState("");
  const [editAssigneeId, setEditAssigneeId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const goalMap = useMemo(
    () => Object.fromEntries(goals.map((g) => [g.id, g])),
    [goals]
  );
  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.userId, m.displayName])),
    [members]
  );

  // KPI counts
  const counts = useMemo(() => {
    let today = 0;
    let overdue = 0;
    let week = 0;
    let completed = 0;
    let open = 0;
    for (const t of initialTasks) {
      if (t.done) {
        completed += 1;
        continue;
      }
      open += 1;
      if (t.dueDate) {
        if (t.dueDate < todayStr) overdue += 1;
        if (t.dueDate === todayStr) today += 1;
        if (t.dueDate >= todayStr && t.dueDate <= weekEndStr) week += 1;
      }
    }
    return { today, overdue, week, completed, open };
  }, [initialTasks, todayStr, weekEndStr]);

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialTasks.filter((t) => {
      if (view === "completed") {
        if (!t.done) return false;
      } else {
        if (t.done) return false;
        if (view === "today" && t.dueDate !== todayStr) return false;
        if (
          view === "week" &&
          (!t.dueDate || t.dueDate < todayStr || t.dueDate > weekEndStr)
        ) {
          return false;
        }
        if (view === "overdue" && (!t.dueDate || t.dueDate >= todayStr)) {
          return false;
        }
      }

      if (goalFilter !== "all") {
        if (goalFilter === "standalone" && t.goalId) return false;
        if (goalFilter !== "standalone" && t.goalId !== goalFilter) return false;
      }

      if (q) {
        const gTitle = t.goalId ? goalMap[t.goalId]?.title || "" : "";
        const hay = `${t.title} ${t.notes || ""} ${gTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialTasks, view, goalFilter, search, todayStr, weekEndStr, goalMap]);

  function handleQuickAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    startTransition(async () => {
      const res = await createTaskAction(space.id, {
        title,
        dueDate: dueDate || null,
        priority,
        goalId: goalId || null,
        assigneeId: assigneeId || null,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setTitle("");
        sileo.success({ title: "Task added!" });
      }
    });
  }

  function handleToggle(task) {
    startTransition(async () => {
      const res = await toggleTaskDoneAction(
        space.id,
        task.id,
        task.done,
        task.goalId
      );
      if (res?.error) sileo.error({ title: res.error });
      else if (!task.done) sileo.success({ title: "Task completed!" });
    });
  }

  function openEdit(task) {
    setEditTarget(task);
    setEditTitle(task.title || "");
    setEditNotes(task.notes || "");
    setEditDueDate(task.dueDate || "");
    setEditPriority(Number(task.priority) || 2);
    setEditGoalId(task.goalId || "");
    setEditAssigneeId(task.assigneeId || "");
  }

  function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTarget) return;
    startTransition(async () => {
      const res = await updateTaskAction(space.id, editTarget.id, {
        title: editTitle,
        notes: editNotes,
        dueDate: editDueDate || null,
        priority: editPriority,
        goalId: editGoalId || null,
        assigneeId: editAssigneeId || null,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setEditTarget(null);
        sileo.success({ title: "Task updated!" });
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteTaskAction(space.id, target.id, target.goalId);
      if (res?.error) sileo.error({ title: res.error });
      else {
        setDeleteTarget(null);
        sileo.success({ title: "Task deleted" });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Turn your {space.planYear} goals into daily &amp;
            weekly action
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A] inline-flex items-center gap-2">
            Tasks
            <HelpTip
              title="Daily & Weekly Tasks"
              text="Your everyday to-do list. Add standalone tasks or link tasks directly to a yearly Goal so you always know what to work on today."
            />
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 self-start md:self-auto rounded-full bg-white border border-slate-200/80 px-4 py-2 text-xs font-semibold text-slate-700 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
          <CheckSquare className="h-4 w-4 text-[#2038E2]" />
          <span>
            <strong className="text-[#1A1A1A]">{counts.open}</strong> open ·{" "}
            <strong className="text-emerald-600">{counts.completed}</strong>{" "}
            done
          </span>
        </div>
      </div>

      {/* 4 Bento KPI Cards */}
      <div
        data-tour="tasks-filters"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <button
          type="button"
          onClick={() => setView("today")}
          className={`text-left bg-white rounded-[22px] border p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition ${
            view === "today" ? "border-[#2038E2]" : "border-slate-200/70 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Due Today</div>
          <div className="mt-1 text-2xl font-bold text-[#2038E2] tabular-nums">
            {counts.today}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Focus for today
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView("overdue")}
          className={`text-left bg-white rounded-[22px] border p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition ${
            view === "overdue" ? "border-[#FF5A00]" : "border-slate-200/70 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Overdue</div>
          <div
            className={`mt-1 text-2xl font-bold tabular-nums ${
              counts.overdue > 0 ? "text-[#FF5A00]" : "text-[#1A1A1A]"
            }`}
          >
            {counts.overdue}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Needs attention
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView("week")}
          className={`text-left bg-white rounded-[22px] border p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition ${
            view === "week" ? "border-[#007BFF]" : "border-slate-200/70 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Next 7 Days</div>
          <div className="mt-1 text-2xl font-bold text-[#007BFF] tabular-nums">
            {counts.week}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Scheduled this week
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView("completed")}
          className={`text-left bg-white rounded-[22px] border p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition ${
            view === "completed" ? "border-emerald-500" : "border-slate-200/70 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Completed</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
            {counts.completed}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Checked off
          </div>
        </button>
      </div>

      {/* Fast Quick-Add Card */}
      <form
        data-tour="tasks-add-btn"
        onSubmit={handleQuickAdd}
        className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task for today or this week (e.g. Call landlord, Review budget)..."
            className="flex-1 rounded-full border border-slate-200 bg-slate-50/60 focus:bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
          />
          <button
            type="submit"
            disabled={isPending || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition disabled:opacity-50 shrink-0"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add task
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Quick Date Pills */}
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-full">
            {[
              { label: "Today", val: todayStr },
              { label: "Tomorrow", val: tomorrowStr },
              { label: "Next Week", val: addDaysStr(7) },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setDueDate(chip.val)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                  dueDate === chip.val
                    ? "bg-[#1A1A1A] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 focus:outline-none"
          />

          <select
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value))}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 focus:outline-none"
          >
            <option value={1}>High priority</option>
            <option value={2}>Medium priority</option>
            <option value={3}>Low priority</option>
          </select>

          <select
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 focus:outline-none max-w-[200px]"
          >
            <option value="">No linked goal</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                Goal: {g.title}
              </option>
            ))}
          </select>

          {space.type === "group" && members.length > 0 && (
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  Assign: {m.displayName}
                </option>
              ))}
            </select>
          )}
        </div>
      </form>

      {/* Filter & View Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)] self-start">
          {[
            { id: "open", label: `All Open (${counts.open})` },
            { id: "today", label: `Today (${counts.today})` },
            { id: "week", label: `This Week (${counts.week})` },
            { id: "overdue", label: `Overdue (${counts.overdue})` },
            { id: "completed", label: `Completed (${counts.completed})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                view === tab.id
                  ? "bg-[#2038E2] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="rounded-full border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20 w-44 sm:w-52"
            />
          </div>

          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All tasks</option>
            <option value="standalone">Standalone only</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-slate-200/70 p-10 text-center space-y-2.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="h-12 w-12 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center mx-auto">
            <CheckSquare className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-[#1A1A1A]">
            {view === "completed"
              ? "No completed tasks yet"
              : view === "overdue"
                ? "You're all caught up!"
                : "No tasks in this view"}
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {view === "overdue"
              ? "Nothing is overdue — nice work staying ahead of your plan."
              : "Use the quick-add bar above to add a task for today or link one to a Goal."}
          </p>
        </div>
      ) : (
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] divide-y divide-slate-100 overflow-hidden">
          {filteredTasks.map((task) => {
            const pMeta = PRIORITY_META[task.priority] || PRIORITY_META[2];
            const linkedGoal = task.goalId ? goalMap[task.goalId] : null;
            const assigneeName = task.assigneeId
              ? memberMap[task.assigneeId]
              : null;
            const isOverdue = !task.done && task.dueDate && task.dueDate < todayStr;
            const isToday = !task.done && task.dueDate === todayStr;

            return (
              <div
                key={task.id}
                className="px-5 py-4 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggle(task)}
                    aria-label={task.done ? "Mark incomplete" : "Mark complete"}
                    className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                      task.done
                        ? "bg-[#2038E2] border-[#2038E2] text-white"
                        : "border-slate-300 hover:border-[#2038E2] bg-white"
                    }`}
                  >
                    {task.done && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div
                      className={`text-sm font-semibold leading-snug ${
                        task.done
                          ? "line-through text-slate-400"
                          : "text-[#1A1A1A]"
                      }`}
                    >
                      {task.title}
                    </div>

                    {task.notes && (
                      <p className="text-xs text-slate-500">{task.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isOverdue
                              ? "bg-[#FFE6D0] text-[#FF5A00]"
                              : isToday
                                ? "bg-[#EBF4FF] text-[#2038E2]"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {formatDueDate(task.dueDate, todayStr, tomorrowStr)}
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${pMeta.pill}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dot}`} />
                        {pMeta.label}
                      </span>

                      {linkedGoal && (
                        <Link
                          href={`/spaces/${space.id}/goals/${linkedGoal.id}`}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-[#EBF4FF] text-slate-700 hover:text-[#2038E2] px-2.5 py-0.5 text-[10px] font-semibold transition"
                        >
                          <Target className="h-3 w-3" />
                          {linkedGoal.title}
                        </Link>
                      )}

                      {assigneeName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2.5 py-0.5 text-[10px] font-medium">
                          <User className="h-3 w-3" />
                          {assigneeName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    title="Edit task"
                    className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#1A1A1A] transition"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    title="Delete task"
                    className="h-8 w-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Edit Task Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1A1A1A]">Edit Task</h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Task title *
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Extra details or links..."
                  className="w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Due date
                  </label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Priority
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(Number(e.target.value))}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2 text-xs"
                  >
                    <option value={1}>High</option>
                    <option value={2}>Medium</option>
                    <option value={3}>Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Linked Goal
                </label>
                <select
                  value={editGoalId}
                  onChange={(e) => setEditGoalId(e.target.value)}
                  className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-xs"
                >
                  <option value="">None (Standalone task)</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {space.type === "group" && members.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Assigned to
                  </label>
                  <select
                    value={editAssigneeId}
                    onChange={(e) => setEditAssigneeId(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-5 py-2 text-xs font-semibold flex items-center gap-1.5"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#1A1A1A]">
                  Delete this task?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  &ldquo;{deleteTarget.title}&rdquo; will be permanently removed.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
