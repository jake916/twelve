"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import HelpTip from "@/components/HelpTip";
import {
  createPlanItemAction,
  togglePlanItemAction,
  movePlanItemMonthAction,
  carryOverPlanItemAction,
  updatePlanItemAction,
  deletePlanItemAction,
} from "@/app/actions/plan";
import {
  Plus,
  Check,
  X,
  GripVertical,
  ArrowRightCircle,
  Target,
  Pencil,
  Loader2,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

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

const QUARTERS = [
  { num: 1, label: "Q1", range: "Jan – Mar", tint: "bg-[#FFE6D0]/50", badge: "text-orange-700 bg-orange-100/80" },
  { num: 2, label: "Q2", range: "Apr – Jun", tint: "bg-[#EBF4FF]", badge: "text-sky-700 bg-sky-100/80" },
  { num: 3, label: "Q3", range: "Jul – Sep", tint: "bg-[#F5F3FF]", badge: "text-violet-700 bg-violet-100/80" },
  { num: 4, label: "Q4", range: "Oct – Dec", tint: "bg-[#EFFCF6]", badge: "text-emerald-700 bg-emerald-100/80" },
];

export default function YearPlanClient({
  space,
  initialItems,
  goals,
  goalsByMonth,
}) {
  const [view, setView] = useState("month"); // 'month' | 'quarter' | 'year'
  const [isPending, startTransition] = useTransition();

  // Drag & drop state for Month calendar
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragOverMonth, setDragOverMonth] = useState(null);

  // Inline rename state
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");

  // Add item modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLevel, setModalLevel] = useState("month");
  const [modalMonth, setModalMonth] = useState(new Date().getMonth() + 1);
  const [modalQuarter, setModalQuarter] = useState(
    Math.ceil((new Date().getMonth() + 1) / 3)
  );

  const goalMap = Object.fromEntries(goals.map((g) => [g.id, g]));
  const now = new Date();
  const isCurrentYear = space.planYear === now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // IDs that have already been carried over so we don't flag them twice
  const carriedFromIds = new Set(
    initialItems.map((i) => i.carriedOverFrom).filter(Boolean)
  );

  // Partition items by level
  const yearItems = initialItems.filter((i) => i.level === "year");
  const quarterItems = initialItems.filter((i) => i.level === "quarter");
  const monthItems = initialItems.filter((i) => i.level === "month");

  // Unfinished past-month items eligible for carry-over
  const overdueItems = monthItems.filter(
    (i) =>
      !i.done &&
      i.month &&
      i.month < 12 &&
      isCurrentYear &&
      i.month < currentMonth &&
      !carriedFromIds.has(i.id)
  );

  function openAddModal({ level = "month", month = currentMonth, quarter = 1 } = {}) {
    setModalLevel(level);
    setModalMonth(month);
    setModalQuarter(quarter);
    setModalOpen(true);
  }

  function handleCreateItem(formData) {
    startTransition(async () => {
      const res = await createPlanItemAction(null, formData);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({ title: res?.success || "Added to plan!" });
        setModalOpen(false);
      }
    });
  }

  function handleToggle(item) {
    startTransition(async () => {
      const res = await togglePlanItemAction(
        space.id,
        item.id,
        item.done,
        item.goalId
      );
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  function handleDelete(item) {
    startTransition(async () => {
      const res = await deletePlanItemAction(space.id, item.id, item.goalId);
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Removed from plan" });
    });
  }

  function handleSaveRename(item) {
    if (!editingTitle.trim()) return;
    const nextTitle = editingTitle.trim();
    setEditingId(null);
    startTransition(async () => {
      const res = await updatePlanItemAction(
        space.id,
        item.id,
        nextTitle,
        item.goalId
      );
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Updated" });
    });
  }

  function handleCarryOver(item) {
    startTransition(async () => {
      const res = await carryOverPlanItemAction(space.id, item.id);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: `Carried over to ${res.nextMonthLabel}`,
          description: item.title,
        });
      }
    });
  }

  function handleDropOnMonth(targetMonth) {
    setDragOverMonth(null);
    if (!draggedItemId) return;
    const item = monthItems.find((i) => i.id === draggedItemId);
    setDraggedItemId(null);
    if (!item || item.month === targetMonth) return;

    startTransition(async () => {
      const res = await movePlanItemMonthAction(
        space.id,
        item.id,
        targetMonth,
        item.goalId
      );
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: `Moved to ${MONTHS[targetMonth - 1]}`,
          description: item.title,
        });
      }
    });
  }

  function renderPlanRow(item, { draggable = false, showCarryOver = false } = {}) {
    const linkedGoal = item.goalId ? goalMap[item.goalId] : null;
    const isEditing = editingId === item.id;

    return (
      <div
        key={item.id}
        draggable={draggable && !isEditing}
        onDragStart={() => draggable && setDraggedItemId(item.id)}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDragOverMonth(null);
        }}
        className={`group rounded-2xl border bg-slate-50/80 hover:bg-slate-50 px-3 py-2.5 text-xs transition space-y-1.5 ${
          draggedItemId === item.id
            ? "opacity-40 border-dashed border-slate-400"
            : showCarryOver
              ? "border-amber-200 bg-amber-50/40"
              : "border-slate-100"
        }`}
      >
        {isEditing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveRename(item);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              autoFocus
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              className="flex-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[#1A1A1A] text-white px-2.5 py-1 text-[10px] font-semibold"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-full bg-slate-200 text-slate-700 px-2 py-1 text-[10px]"
            >
              ×
            </button>
          </form>
        ) : (
          <>
            <div className="flex items-start gap-2">
              {draggable && (
                <GripVertical className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-400 mt-0.5 shrink-0 cursor-grab active:cursor-grabbing" />
              )}
              <button
                type="button"
                onClick={() => handleToggle(item)}
                className={`mt-0.5 h-4.5 w-4.5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                  item.done
                    ? "bg-emerald-500 border-emerald-500 text-white"
                    : "border-slate-300 bg-white hover:border-[#1A1A1A]"
                }`}
              >
                {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </button>

              <span
                className={`flex-1 leading-snug ${
                  item.done
                    ? "line-through text-slate-400"
                    : "text-slate-800 font-medium"
                }`}
              >
                {item.title}
              </span>

              <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(item.id);
                    setEditingTitle(item.title);
                  }}
                  title="Rename"
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  title="Delete"
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            {(linkedGoal || item.carriedOverFrom || showCarryOver) && (
              <div className="flex flex-wrap items-center gap-1.5 pl-6">
                {linkedGoal && (
                  <Link
                    href={`/spaces/${space.id}/goals/${linkedGoal.id}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:text-[#1A1A1A]"
                  >
                    <Target className="h-2.5 w-2.5 text-sky-600" />
                    <span className="truncate max-w-[140px]">
                      {linkedGoal.title}
                    </span>
                  </Link>
                )}

                {item.carriedOverFrom && (
                  <span className="rounded-full bg-sky-50 text-sky-700 px-2 py-0.5 text-[10px] font-medium">
                    Carried over
                  </span>
                )}

                {showCarryOver && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleCarryOver(item)}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 hover:bg-amber-200/80 text-amber-800 px-2.5 py-0.5 text-[10px] font-semibold transition"
                  >
                    <ArrowRightCircle className="h-3 w-3" />
                    Carry over → {MONTHS_SHORT[(item.month || 1)]}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row + View Switcher Pills + Add CTA */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Drag tasks between months or plan by quarter
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A] inline-flex items-center gap-2">
            {space.planYear} Calendar &amp; Plan
            <HelpTip
              title="Calendar & Carry-over"
              text="Drag any goal between months to reschedule it. Unfinished items from past months get a one-click Carry-over button to move them forward."
            />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Switcher */}
          <div
            data-tour="plan-view-toggle"
            className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
          >
            {[
              { id: "month", label: "Month" },
              { id: "quarter", label: "Quarter" },
              { id: "year", label: "Year" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                  view === tab.id
                    ? "bg-[#1A1A1A] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              openAddModal({
                level: view,
                month: currentMonth,
                quarter: Math.ceil(currentMonth / 3),
              })
            }
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Unfinished Past-Month Carry-Over Alert Strip */}
      {overdueItems.length > 0 && view === "month" && (
        <div className="rounded-2xl bg-[#FFE6D0]/50 border border-orange-200/70 px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-orange-900">
            <AlertCircle className="h-4 w-4 text-orange-600 shrink-0" />
            <span>
              You have <strong>{overdueItems.length}</strong> unfinished item
              {overdueItems.length === 1 ? "" : "s"} from earlier months — click{" "}
              <strong>Carry over →</strong> on any flagged task to move it
              forward.
            </span>
          </div>
        </div>
      )}

      {/* VIEW 1: MONTH CALENDAR VIEW (12 Months with Drag-and-Drop) */}
      {view === "month" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {MONTHS.map((monthName, idx) => {
            const monthNum = idx + 1;
            const items = monthItems.filter((i) => i.month === monthNum);
            const dueGoals = goalsByMonth[monthNum] || [];
            const isCurrent = isCurrentYear && monthNum === currentMonth;
            const isDropTarget = dragOverMonth === monthNum;

            return (
              <section
                key={monthName}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverMonth !== monthNum) setDragOverMonth(monthNum);
                }}
                onDragLeave={() => {
                  if (dragOverMonth === monthNum) setDragOverMonth(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnMonth(monthNum);
                }}
                className={`bg-white rounded-[24px] border p-5 flex flex-col justify-between gap-3 min-h-[220px] transition shadow-[0_2px_12px_rgba(15,23,42,0.03)] ${
                  isDropTarget
                    ? "border-[#1A1A1A] border-dashed bg-sky-50/40 scale-[1.01]"
                    : isCurrent
                      ? "border-[#1A1A1A]/40 ring-1 ring-[#1A1A1A]/10"
                      : "border-slate-200/70"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {monthName}
                      </h2>
                      {isCurrent && (
                        <span className="rounded-full bg-[#1A1A1A] text-white px-2.5 py-0.5 text-[10px] font-semibold">
                          Now
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openAddModal({ level: "month", month: monthNum })
                      }
                      title={`Add task to ${monthName}`}
                      className="h-7 w-7 rounded-full border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {items.length === 0 && dueGoals.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200/80 py-6 text-center text-[11px] text-slate-400">
                      Drop a task here or click +
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Goals with target dates in this month */}
                      {dueGoals.map((goal) => {
                        const dayNum = goal.targetDate
                          ? Number(String(goal.targetDate).split("-")[2])
                          : null;
                        const isGoalDone = goal.status === "done";
                        return (
                          <Link
                            key={goal.id}
                            href={`/spaces/${space.id}/goals/${goal.id}`}
                            className="flex items-center justify-between gap-2 rounded-2xl bg-[#EFFCF6] hover:bg-emerald-100/70 border border-emerald-200/60 px-3 py-2 text-[11px] transition"
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <Target className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                              <span
                                className={`truncate ${
                                  isGoalDone
                                    ? "line-through text-slate-400"
                                    : "text-emerald-950 font-semibold"
                                }`}
                              >
                                {goal.title}
                              </span>
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-700 bg-white/80 rounded-full px-2 py-0.5 shrink-0">
                              {dayNum
                                ? `${MONTHS_SHORT[monthNum - 1]} ${dayNum}`
                                : "Goal"}
                            </span>
                          </Link>
                        );
                      })}

                      {items.map((item) => {
                        const showCarryOver =
                          !item.done &&
                          isCurrentYear &&
                          monthNum < currentMonth &&
                          monthNum < 12 &&
                          !carriedFromIds.has(item.id);
                        return renderPlanRow(item, {
                          draggable: true,
                          showCarryOver,
                        });
                      })}
                    </div>
                  )}
                </div>

                <div className="text-[10px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-100">
                  <span>Q{Math.ceil(monthNum / 3)}</span>
                  <span>
                    {items.filter((i) => i.done).length}/{items.length} done
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* VIEW 2: QUARTER VIEW (4 Columns) */}
      {view === "quarter" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {QUARTERS.map((q) => {
            const items = quarterItems.filter((i) => i.quarter === q.num);
            return (
              <section
                key={q.num}
                className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between gap-4 min-h-[320px]"
              >
                <div className="space-y-3.5">
                  <div
                    className={`rounded-2xl ${q.tint} p-3.5 flex items-center justify-between`}
                  >
                    <div>
                      <div className="text-base font-bold text-slate-900">
                        {q.label}
                      </div>
                      <div className="text-[11px] text-slate-500">{q.range}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openAddModal({ level: "quarter", quarter: q.num })
                      }
                      className="h-8 w-8 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 hover:bg-slate-50"
                      title={`Add item to ${q.label}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      No {q.label} milestones yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {items.map((item) => renderPlanRow(item))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{items.length} items</span>
                  <span>{items.filter((i) => i.done).length} completed</span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* VIEW 3: YEAR VIEW (Outcomes by December + Monthly Load Overview) */}
      {view === "year" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-7 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Outcomes Wanted by December {space.planYear}
                </h2>
                <p className="text-xs text-slate-400">
                  Your big-picture yearly focus items
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAddModal({ level: "year" })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Add outcome
              </button>
            </div>

            {yearItems.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center space-y-2">
                <CalendarDays className="h-6 w-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">
                  Add the top outcomes you want to celebrate by December{" "}
                  {space.planYear}.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {yearItems.map((item) => renderPlanRow(item))}
              </div>
            )}
          </section>

          <section className="xl:col-span-5 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                12-Month Activity Distribution
              </h2>
              <p className="text-xs text-slate-400">
                Click any month to jump to Month View
              </p>
            </div>

            <div className="space-y-2.5">
              {MONTHS_SHORT.map((mShort, idx) => {
                const mNum = idx + 1;
                const count =
                  monthItems.filter((i) => i.month === mNum).length +
                  (goalsByMonth[mNum]?.length || 0);
                const maxC = Math.max(
                  1,
                  ...MONTHS_SHORT.map(
                    (_, j) =>
                      monthItems.filter((i) => i.month === j + 1).length +
                      (goalsByMonth[j + 1]?.length || 0)
                  )
                );
                const pct = count === 0 ? 4 : Math.max(10, Math.round((count / maxC) * 100));
                return (
                  <button
                    key={mShort}
                    type="button"
                    onClick={() => setView("month")}
                    className="w-full flex items-center gap-3 text-xs hover:bg-slate-50 rounded-xl px-2 py-1 transition"
                  >
                    <span className="w-8 text-left font-semibold text-slate-600">
                      {mShort}
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          mNum === currentMonth && isCurrentYear
                            ? "bg-[#1A1A1A]"
                            : "bg-[#007BFF]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-semibold text-slate-700 tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Add Plan Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Add to {space.planYear} Plan
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={handleCreateItem} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Task or milestone *
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  autoFocus
                  placeholder="e.g. Renew passport, Book venue, Save ₦500k"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Level
                  </label>
                  <select
                    name="level"
                    value={modalLevel}
                    onChange={(e) => setModalLevel(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="month">Month</option>
                    <option value="quarter">Quarter</option>
                    <option value="year">Year outcome</option>
                  </select>
                </div>

                {modalLevel === "month" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Month
                    </label>
                    <select
                      name="month"
                      value={modalMonth}
                      onChange={(e) => setModalMonth(Number(e.target.value))}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      {MONTHS.map((m, i) => (
                        <option key={m} value={i + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {modalLevel === "quarter" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Quarter
                    </label>
                    <select
                      name="quarter"
                      value={modalQuarter}
                      onChange={(e) => setModalQuarter(Number(e.target.value))}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value={1}>Q1 (Jan–Mar)</option>
                      <option value={2}>Q2 (Apr–Jun)</option>
                      <option value={3}>Q3 (Jul–Sep)</option>
                      <option value={4}>Q4 (Oct–Dec)</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Link to a goal (optional)
                </label>
                <select
                  name="goalId"
                  defaultValue=""
                  className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="">No linked goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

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
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add to plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
