"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import {
  calculateMoneyGoal,
  calculateSpaceFinanceSummary,
  calculateMemberSplit,
} from "@/lib/money/calculator";
import { calculateFundsAllocation } from "@/lib/money/allocator";
import {
  saveFinanceProfileAction,
  createMoneyGoalAction,
  updateMoneyGoalAction,
  deleteMoneyGoalAction,
  logContributionAction,
} from "@/app/actions/money";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import MoneyInput from "@/components/MoneyInput";
import HelpTip from "@/components/HelpTip";
import FundsAllocatorTab from "@/components/money/FundsAllocatorTab";
import {
  Plus,
  Pencil,
  PiggyBank,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Trash2,
  X,
  Loader2,
  Target,
  ArrowUpRight,
} from "lucide-react";

const STATUS_BADGES = {
  completed: { label: "Completed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  ahead: { label: "Ahead", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  on_track: { label: "On track", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  behind: { label: "Behind", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  past_deadline: { label: "Past deadline", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  recurring: { label: "Recurring", cls: "bg-violet-50 text-violet-700 border-violet-200" },
};

const BAR_COLORS = [
  "bg-[#2038E2]",
  "bg-[#007BFF]",
  "bg-[#FF5A00]",
  "bg-[#1A1A1A]",
];

function formatDeadlineMonth(dateStr) {
  if (!dateStr) return "";
  const parts = String(dateStr).split("-").map(Number);
  if (parts.length < 2) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export default function MoneyPlannerClient({
  space,
  financeProfile,
  initialMoneyGoals,
  goals,
  members,
}) {
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState("goals"); // 'goals' | 'allocator'
  const [liveProfile, setLiveProfile] = useState(() => ({
    monthlyIncome: financeProfile.monthlyIncome ?? "0",
    monthlyFixedExpenses: financeProfile.monthlyFixedExpenses ?? "0",
    budgetPrinciple: financeProfile.budgetPrinciple || "50_30_20",
    cushionPercent:
      typeof financeProfile.cushionPercent === "number"
        ? financeProfile.cushionPercent
        : 10,
    investPercent:
      typeof financeProfile.investPercent === "number"
        ? financeProfile.investPercent
        : 10,
    customSavingsAmount: financeProfile.customSavingsAmount ?? "0",
    customInvestAmount: financeProfile.customInvestAmount ?? "0",
    expenseItems: Array.isArray(financeProfile.expenseItems)
      ? financeProfile.expenseItems
      : [],
  }));

  // Modals
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editType, setEditType] = useState("one_off");
  const [editCurrency, setEditCurrency] = useState(space.currency || "NGN");
  const [contribTarget, setContribTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Create form dynamic toggles
  const [newType, setNewType] = useState("one_off");
  const [newCurrency, setNewCurrency] = useState(space.currency || "NGN");

  const goalMap = Object.fromEntries(goals.map((g) => [g.id, g]));

  // 1. Compute total monthly savings needed across all Money Goals
  const baseGoalsSummary = calculateSpaceFinanceSummary({
    moneyGoals: initialMoneyGoals,
    monthlyIncome: liveProfile.monthlyIncome,
    monthlyFixedExpenses: liveProfile.monthlyFixedExpenses,
    spaceCurrency: space.currency || "NGN",
    planYear: space.planYear,
  });

  // 2. Single source of truth: run the Funds Allocator with live income + goals need
  const allocation = calculateFundsAllocation({
    monthlyIncome: liveProfile.monthlyIncome,
    totalMonthlyGoalsNeeded: baseGoalsSummary.totalMonthlyNeeded,
    budgetPrinciple: liveProfile.budgetPrinciple,
    cushionPercent: liveProfile.cushionPercent,
    investPercent: liveProfile.investPercent,
    customSavingsAmount: liveProfile.customSavingsAmount,
    customInvestAmount: liveProfile.customInvestAmount,
    expenseItems: liveProfile.expenseItems,
  });

  // 3. Sync Money Goals summary with the Funds Allocator's exact savings & expense buckets
  const summary = calculateSpaceFinanceSummary({
    moneyGoals: initialMoneyGoals,
    monthlyIncome: liveProfile.monthlyIncome,
    monthlyFixedExpenses: allocation.effectiveMonthlyExpenses,
    availableForSavingsOverride: allocation.availableForMoneyGoals,
    spaceCurrency: space.currency || "NGN",
    planYear: space.planYear,
  });

  const hasIncomeSet = summary.monthlyIncome > 0;

  function openEditModal(goal) {
    setEditTarget(goal);
    setEditType(goal.type || "one_off");
    setEditCurrency(goal.currency || space.currency || "NGN");
  }

  function handleSaveEdit(formData) {
    if (!editTarget) return;
    const goalId = editTarget.id;
    startTransition(async () => {
      const res = await updateMoneyGoalAction(space.id, goalId, {
        name: formData.get("name"),
        targetAmount: formData.get("targetAmount"),
        savedSoFar: formData.get("savedSoFar"),
        deadline: formData.get("deadline"),
        priority: formData.get("priority"),
        type: formData.get("type"),
        recurrence: formData.get("recurrence"),
        currency: formData.get("currency"),
        exchangeRate: formData.get("exchangeRate"),
        goalId: formData.get("goalId"),
        splitMode: formData.get("splitMode"),
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        setEditTarget(null);
        sileo.success({ title: "Money goal updated!" });
      }
    });
  }

  function handleSaveIncome(formData) {
    const nextIncome = String(Math.max(0, Number(formData.get("monthlyIncome")) || 0));
    const nextFixed = String(
      Math.max(0, Number(formData.get("monthlyFixedExpenses")) || 0)
    );
    startTransition(async () => {
      const res = await saveFinanceProfileAction(null, formData);
      if (res?.error) sileo.error({ title: res.error });
      else {
        setLiveProfile((prev) => ({
          ...prev,
          monthlyIncome: nextIncome,
          monthlyFixedExpenses: nextFixed,
        }));
        sileo.success({ title: res.success });
        setIncomeModalOpen(false);
      }
    });
  }

  function handleCreateMoneyGoal(formData) {
    startTransition(async () => {
      const res = await createMoneyGoalAction(null, formData);
      if (res?.error) sileo.error({ title: res.error });
      else {
        sileo.success({ title: res.success });
        setCreateModalOpen(false);
        setNewType("one_off");
        setNewCurrency(space.currency || "NGN");
      }
    });
  }

  function handleLogContribution(formData) {
    startTransition(async () => {
      const res = await logContributionAction(null, formData);
      if (res?.error) sileo.error({ title: res.error });
      else {
        sileo.success({ title: res.success });
        setContribTarget(null);
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteMoneyGoalAction(space.id, target.id, target.goalId);
      if (res?.error) sileo.error({ title: res.error });
      else {
        setDeleteTarget(null);
        sileo.success({ title: "Money goal deleted" });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Smart monthly savings calculator &amp; funds allocator
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Money Planner
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Tab Switcher: Money Goals | Funds Allocator */}
          <div
            data-tour="money-tabs"
            className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
          >
            <button
              type="button"
              onClick={() => setActiveTab("goals")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                activeTab === "goals"
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Money Goals
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("allocator")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                activeTab === "allocator"
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Funds Allocator
            </button>
          </div>

          {activeTab === "goals" && (
            <>
              <button
                type="button"
                onClick={() => setIncomeModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition"
              >
                <Wallet className="h-3.5 w-3.5" />
                {hasIncomeSet ? "Edit Income" : "Set Monthly Income"}
              </button>

              <button
                type="button"
                data-tour="money-add-goal"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold shadow-2xs transition"
              >
                <Plus className="h-4 w-4" />
                New Money Goal
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === "allocator" ? (
        <FundsAllocatorTab
          space={space}
          profile={liveProfile}
          onProfileChange={setLiveProfile}
          allocation={allocation}
        />
      ) : (
        <>

      {/* Plain-Language Income Check Banner */}
      {!hasIncomeSet ? (
        <div className="rounded-[24px] bg-[#EBF4FF] border border-sky-200/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Wallet className="h-5 w-5 text-sky-700 mt-0.5 shrink-0" />
            <div className="text-xs sm:text-sm text-slate-700">
              <strong className="text-slate-900">
                Set your monthly income &amp; money principle
              </strong>{" "}
              so Twelve can calculate how much you have available to save and
              warn you if your goals exceed your budget.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("allocator")}
            className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            Set up Funds Allocator
          </button>
        </div>
      ) : initialMoneyGoals.length === 0 ? (
        <div className="rounded-[24px] bg-[#EFFCF6] border border-emerald-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
            <div className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
              Your <strong>{allocation.principle.name}</strong> sets aside{" "}
              <strong>
                {formatMoney(summary.availableForSavings, space.currency)}/mo
              </strong>{" "}
              for savings &amp; money goals
              {allocation.recommendedInvestments > 0 && (
                <>
                  {" "}
                  (plus{" "}
                  <strong>
                    {formatMoney(
                      allocation.recommendedInvestments,
                      space.currency
                    )}
                    /mo
                  </strong>{" "}
                  for investments)
                </>
              )}
              . Add a Money Goal below to put this budget to work.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("allocator")}
            className="rounded-full bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 px-4 py-2 text-xs font-semibold shrink-0 self-start sm:self-auto transition"
          >
            Adjust split
          </button>
        </div>
      ) : summary.hasShortfall ? (
        <div className="rounded-[24px] bg-[#FFF1F5] border border-rose-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
            <div className="text-xs sm:text-sm text-rose-950 leading-relaxed">
              <strong>
                Shortfall of {formatMoney(summary.shortfallAmount, space.currency)}{" "}
                a month.
              </strong>{" "}
              Your goals need{" "}
              <strong>
                {formatMoney(summary.totalMonthlyNeeded, space.currency)}/mo
              </strong>
              , while <strong>{allocation.principle.name}</strong> allocates{" "}
              <strong>
                {formatMoney(summary.availableForSavings, space.currency)}/mo
              </strong>{" "}
              for savings. Adjust a goal below or switch principles in Funds
              Allocator.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("allocator")}
            className="rounded-full bg-white border border-rose-200 hover:bg-rose-50 text-rose-900 px-4 py-2 text-xs font-semibold shrink-0 self-start sm:self-auto transition"
          >
            Open Allocator
          </button>
        </div>
      ) : (
        <div className="rounded-[24px] bg-[#EFFCF6] border border-emerald-200/80 p-5 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
          <div className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
            <strong>
              Your numbers add up under {allocation.principle.name}!
            </strong>{" "}
            Your goals need{" "}
            <strong>
              {formatMoney(summary.totalMonthlyNeeded, space.currency)}/mo
            </strong>{" "}
            out of{" "}
            <strong>
              {formatMoney(summary.availableForSavings, space.currency)}/mo
            </strong>{" "}
            allocated for savings, leaving{" "}
            <strong>
              {formatMoney(summary.surplusAmount, space.currency)}/mo
            </strong>{" "}
            to spare.
          </div>
        </div>
      )}

      {/* 5-Card Bento Summary Strip */}
      <div
        data-tour="money-summary"
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4"
      >
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Monthly Income</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(summary.monthlyIncome, space.currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Take-home per month
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab("allocator")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActiveTab("allocator");
            }
          }}
          className="cursor-pointer text-left bg-white hover:bg-slate-50/70 rounded-[22px] border border-slate-200/70 hover:border-slate-300 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition"
        >
          <div className="flex items-center justify-between gap-1 text-xs text-slate-500">
            <span
              className="inline-flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              Monthly Expenses
              <HelpTip
                title="Monthly Fixed Expenses"
                text="Regular bills you pay every month like rent, feeding, transport, fuel, and internet. Managed inside Funds Allocator."
              />
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(summary.monthlyFixedExpenses, space.currency)}
          </div>
          <div className="text-[11px] text-sky-600 mt-0.5 font-medium">
            {liveProfile.expenseItems.length > 0
              ? `${liveProfile.expenseItems.length} item${liveProfile.expenseItems.length === 1 ? "" : "s"} in Allocator`
              : `Needs via ${allocation.principle.name}`}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab("allocator")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActiveTab("allocator");
            }
          }}
          className="cursor-pointer text-left bg-white hover:bg-slate-50/70 rounded-[22px] border border-slate-200/70 hover:border-slate-300 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition"
        >
          <div className="flex items-center justify-between gap-1 text-xs text-slate-500">
            <span
              className="inline-flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              Available to Save
              <HelpTip
                title="Available to Save"
                text="The monthly savings amount your active Funds Allocator principle sets aside specifically for your Money Goals."
              />
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(summary.availableForSavings, space.currency)}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5 font-medium">
            Via {allocation.principle.name}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Monthly Savings Needed</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {formatMoney(summary.totalMonthlyNeeded, space.currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {initialMoneyGoals.length} money goal
            {initialMoneyGoals.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] col-span-2 md:col-span-1">
          <div className="text-xs text-slate-500">
            {summary.hasShortfall ? "Monthly Shortfall" : "Monthly Surplus"}
          </div>
          <div
            className={`mt-1 text-xl sm:text-2xl font-bold tabular-nums ${
              summary.hasShortfall ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {summary.hasShortfall
              ? `-${formatMoney(summary.shortfallAmount, space.currency)}`
              : formatMoney(summary.surplusAmount, space.currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {summary.hasShortfall
              ? "See priority funding below"
              : "Room to spare each month"}
          </div>
        </div>
      </div>

      {/* Priority Funding Panel (shown whenever there's a shortfall) */}
      {hasIncomeSet && summary.hasShortfall && summary.priorityPlan.length > 0 && (
        <section className="bg-white rounded-[24px] border border-rose-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-1.5">
                Priority Funding Plan
                <HelpTip
                  title="Priority Funding"
                  text="When your Money Goals need more per month than you have available, Twelve funds Priority 1 goals first and shows how lower-priority deadlines shift."
                />
              </h2>
              <p className="text-xs text-slate-500">
                Funding your goals in priority order with{" "}
                {formatMoney(summary.availableForSavings, space.currency)}/mo
                available
              </p>
            </div>
            <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 text-[11px] font-semibold">
              Shortfall mode
            </span>
          </div>

          <div className="space-y-3">
            {summary.priorityPlan.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-[#1A1A1A] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    P{item.priority}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Needs {formatMoney(item.monthlyNeededSpace, space.currency)}
                      /mo · Allocated{" "}
                      <strong>
                        {formatMoney(item.allocatedMonthlySpace, space.currency)}
                        /mo
                      </strong>
                    </div>
                  </div>
                </div>

                <div>
                  {item.fundingStatus === "funded" ||
                  item.fundingStatus === "completed" ? (
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-[11px] font-semibold">
                      Fully funded · On schedule
                    </span>
                  ) : item.fundingStatus === "partial" ? (
                    <span className="rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 text-[11px] font-semibold">
                      Slips by +{item.slipMonths} month
                      {item.slipMonths === 1 ? "" : "s"}
                    </span>
                  ) : (
                    <span className="rounded-full bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 text-[11px] font-semibold">
                      Paused until higher priorities finish
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Money Goals Grid */}
      {initialMoneyGoals.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-slate-200/70 p-10 text-center space-y-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="h-12 w-12 rounded-2xl bg-[#EFFCF6] text-emerald-700 flex items-center justify-center mx-auto">
            <PiggyBank className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Add your first money goal
          </h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Whether it&apos;s rent, a house deposit, an emergency fund, or a trip
            in another currency — Twelve calculates exactly what to save each
            month.
          </p>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold mt-2"
          >
            <Plus className="h-4 w-4" />
            Add money goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {initialMoneyGoals.map((rawGoal, idx) => {
            const calc = calculateMoneyGoal(rawGoal, {
              spaceCurrency: space.currency,
              planYear: space.planYear,
            });

            const st = STATUS_BADGES[calc.status] || STATUS_BADGES.on_track;
            const linkedGoal = rawGoal.goalId ? goalMap[rawGoal.goalId] : null;
            const splits =
              space.type === "group"
                ? calculateMemberSplit(
                    calc.monthlyNeededSpace,
                    members,
                    rawGoal.splitMode,
                    rawGoal.splitConfig
                  )
                : [];

            const barColor = BAR_COLORS[idx % BAR_COLORS.length];

            return (
              <article
                key={rawGoal.id}
                className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="h-5 px-2 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold inline-flex items-center">
                          P{calc.priority}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.cls}`}
                        >
                          {st.label}
                        </span>
                        {calc.isForeign && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700">
                            {calc.currency} → {space.currency}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 truncate">
                        {rawGoal.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rawGoal)}
                      title="Delete money goal"
                      className="h-8 w-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Plain-Language Sentence (Section 6) */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 text-xs text-slate-700 leading-relaxed">
                    {calc.status === "completed" ? (
                      <span className="font-semibold text-emerald-700">
                        You&apos;ve reached your full target of{" "}
                        {formatMoney(calc.targetNative, calc.currency)}!
                      </span>
                    ) : calc.type === "recurring" ? (
                      <>
                        Set aside{" "}
                        <strong className="text-slate-900">
                          {formatMoney(calc.monthlyNeededNative, calc.currency)}{" "}
                          a month
                        </strong>{" "}
                        to cover this {calc.recurrence} cost.
                      </>
                    ) : (
                      <>
                        You need to save{" "}
                        <strong className="text-slate-900">
                          {formatMoney(calc.monthlyNeededNative, calc.currency)}{" "}
                          a month
                        </strong>{" "}
                        for {calc.monthsLeft} month
                        {calc.monthsLeft === 1 ? "" : "s"} to reach this by{" "}
                        <strong className="text-slate-900">
                          {formatDeadlineMonth(rawGoal.deadline)}
                        </strong>
                        .
                      </>
                    )}

                    {calc.isForeign && calc.monthlyNeededNative > 0 && (
                      <div className="text-[11px] text-indigo-700 font-medium mt-1">
                        ≈ {formatMoney(calc.monthlyNeededSpace, space.currency)}
                        /mo at rate {calc.exchangeRate} {space.currency}/
                        {calc.currency}
                      </div>
                    )}

                    {calc.status === "behind" && calc.catchUpNative > 0 && (
                      <div className="text-[11px] text-amber-700 font-medium mt-1">
                        Behind schedule by{" "}
                        {formatMoney(calc.catchUpNative, calc.currency)} —
                        monthly figure above is recalculated to catch up.
                      </div>
                    )}

                    {calc.warning && (
                      <div className="text-[11px] text-rose-700 font-semibold mt-1 flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        {calc.warning}
                      </div>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {calc.type !== "recurring" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatMoney(calc.savedNative, calc.currency)} saved
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          of {formatMoney(calc.targetNative, calc.currency)} (
                          {calc.progressPct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor} transition-all duration-500`}
                          style={{
                            width: `${Math.max(4, calc.progressPct)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Linked Goal Chip & Group Split */}
                  {(linkedGoal || splits.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {linkedGoal && (
                        <Link
                          href={`/spaces/${space.id}/goals/${linkedGoal.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4FF] text-sky-800 px-3 py-1 text-[11px] font-semibold hover:bg-sky-100 transition"
                        >
                          <Target className="h-3 w-3" />
                          {linkedGoal.title}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                      {splits.map((s) => (
                        <span
                          key={s.userId}
                          className="rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 text-[11px] font-medium"
                        >
                          {s.displayName}:{" "}
                          <strong>
                            {formatMoney(s.amount, space.currency)}/mo
                          </strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(rawGoal)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit goal
                  </button>

                  <button
                    type="button"
                    onClick={() => setContribTarget(rawGoal)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold shadow-2xs transition"
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Log contribution
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Income & Fixed Expenses Modal */}
      {incomeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Monthly Income &amp; Expenses
              </h2>
              <button
                type="button"
                onClick={() => setIncomeModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Used to calculate your monthly savings capacity and warn if your
              goals exceed what you can save.
            </p>
            <form action={handleSaveIncome} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Monthly income ({space.currency}) *
                </label>
                <MoneyInput
                  name="monthlyIncome"
                  required
                  defaultValue={Number(liveProfile.monthlyIncome) || ""}
                  placeholder="e.g. 1,500,000"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Monthly fixed expenses ({space.currency}) *
                </label>
                <MoneyInput
                  name="monthlyFixedExpenses"
                  required
                  defaultValue={
                    Number(allocation.effectiveMonthlyExpenses) || ""
                  }
                  placeholder="e.g. 500,000"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Synced with your{" "}
                  <strong className="text-slate-600">
                    {allocation.principle.name}
                  </strong>{" "}
                  split in Funds Allocator.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIncomeModalOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Money Goal Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                New Money Goal
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={handleCreateMoneyGoal} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. House Deposit, Annual Rent, Emergency Fund"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Type
                  </label>
                  <select
                    name="type"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="one_off">One-off target</option>
                    <option value="recurring">Recurring cost</option>
                  </select>
                </div>

                {newType === "recurring" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Recurrence
                    </label>
                    <select
                      name="recurrence"
                      defaultValue="yearly"
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value="yearly">Yearly (÷ 12 mo)</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Priority
                    </label>
                    <select
                      name="priority"
                      defaultValue={2}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value={1}>P1 — High priority</option>
                      <option value={2}>P2 — Medium priority</option>
                      <option value={3}>P3 — Low priority</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target amount *
                  </label>
                  <MoneyInput
                    name="targetAmount"
                    required
                    placeholder="e.g. 60,000,000"
                    className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Already saved
                  </label>
                  <MoneyInput
                    name="savedSoFar"
                    defaultValue={0}
                    placeholder="0"
                    className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Deadline *
                  </label>
                  <input
                    type="date"
                    name="deadline"
                    required
                    defaultValue={`${space.planYear}-12-31`}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Currency
                  </label>
                  <select
                    name="currency"
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {newCurrency !== space.currency && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Exchange rate (1 {newCurrency} = ? {space.currency}) *
                  </label>
                  <MoneyInput
                    name="exchangeRate"
                    required
                    placeholder="e.g. 1,600"
                    className="w-full rounded-full border border-indigo-200 bg-indigo-50/30 px-4 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Link to a yearly goal (optional)
                </label>
                <select
                  name="goalId"
                  defaultValue=""
                  className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="">Not linked</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {space.type === "group" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Split monthly amount across group members
                  </label>
                  <select
                    name="splitMode"
                    defaultValue="even"
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="none">No split</option>
                    <option value="even">Split evenly</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add money goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Log Contribution Modal */}
      {contribTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Log Contribution
              </h2>
              <button
                type="button"
                onClick={() => setContribTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Recording a deposit toward{" "}
              <strong className="text-slate-800">{contribTarget.name}</strong> (
              {contribTarget.currency}).
            </p>
            <form action={handleLogContribution} className="space-y-4">
              <input type="hidden" name="spaceId" value={space.id} />
              <input
                type="hidden"
                name="moneyGoalId"
                value={contribTarget.id}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Amount ({contribTarget.currency}) *
                </label>
                <MoneyInput
                  name="amount"
                  required
                  autoFocus
                  placeholder="e.g. 250,000"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Month
                </label>
                <input
                  type="month"
                  name="month"
                  defaultValue={new Date().toISOString().slice(0, 7)}
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Note (optional)
                </label>
                <input
                  type="text"
                  name="note"
                  placeholder="e.g. January salary transfer"
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContribTarget(null)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save contribution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Money Goal Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Edit Money Goal
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              key={editTarget.id}
              action={handleSaveEdit}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={editTarget.name}
                  className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Type
                  </label>
                  <select
                    name="type"
                    value={editType}
                    onChange={(e) => setEditType(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="one_off">One-off target</option>
                    <option value="recurring">Recurring cost</option>
                  </select>
                </div>

                {editType === "recurring" ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Recurrence
                    </label>
                    <select
                      name="recurrence"
                      defaultValue={editTarget.recurrence || "yearly"}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value="yearly">Yearly (÷ 12 mo)</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Priority
                    </label>
                    <select
                      name="priority"
                      defaultValue={editTarget.priority || 2}
                      className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value={1}>P1 — High priority</option>
                      <option value={2}>P2 — Medium priority</option>
                      <option value={3}>P3 — Low priority</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target amount *
                  </label>
                  <MoneyInput
                    name="targetAmount"
                    required
                    defaultValue={Number(editTarget.targetAmount) || ""}
                    className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Saved so far
                  </label>
                  <MoneyInput
                    name="savedSoFar"
                    defaultValue={Number(editTarget.savedSoFar) || 0}
                    className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Deadline *
                  </label>
                  <input
                    type="date"
                    name="deadline"
                    required
                    defaultValue={editTarget.deadline || ""}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Currency
                  </label>
                  <select
                    name="currency"
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value)}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editCurrency !== space.currency && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Exchange rate (1 {editCurrency} = ? {space.currency}) *
                  </label>
                  <MoneyInput
                    name="exchangeRate"
                    required
                    defaultValue={Number(editTarget.exchangeRate) || ""}
                    placeholder="e.g. 1,600"
                    className="w-full rounded-full border border-indigo-200 bg-indigo-50/30 px-4 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Link to a yearly goal (optional)
                </label>
                <select
                  name="goalId"
                  defaultValue={editTarget.goalId || ""}
                  className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="">Not linked</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {space.type === "group" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Split monthly amount across group members
                  </label>
                  <select
                    name="splitMode"
                    defaultValue={editTarget.splitMode || "none"}
                    className="w-full rounded-full border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="none">No split</option>
                    <option value="even">Split evenly</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-full px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Money Goal Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Delete money goal?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Delete <strong className="text-slate-800">{deleteTarget.name}</strong>{" "}
              and its contribution history? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold flex items-center gap-2"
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
