"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import {
  MONEY_PRINCIPLES,
  EXPENSE_CATEGORIES,
  QUICK_EXPENSE_PRESETS,
} from "@/lib/money/allocator";
import { saveFundsAllocationAction } from "@/app/actions/money";
import { formatMoney } from "@/lib/constants";
import MoneyInput from "@/components/MoneyInput";
import HelpTip from "@/components/HelpTip";
import {
  Plus,
  X,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  PiggyBank,
} from "lucide-react";

const EXPENSE_BAR_COLORS = [
  "bg-[#2038E2]",
  "bg-[#007BFF]",
  "bg-[#FF5A00]",
  "bg-[#1A1A1A]",
];

let expenseSeq = 0;
function createExpenseId() {
  expenseSeq += 1;
  return `exp_${Date.now()}_${expenseSeq}`;
}

export default function FundsAllocatorTab({
  space,
  profile,
  onProfileChange,
  allocation,
}) {
  const [isPending, startTransition] = useTransition();

  const income = Number(profile.monthlyIncome) || 0;
  const principle = profile.budgetPrinciple || "50_30_20";
  const breathingPercent =
    typeof profile.cushionPercent === "number" ? profile.cushionPercent : 10;
  const investPercent =
    typeof profile.investPercent === "number" ? profile.investPercent : 10;
  const customSavings = Number(profile.customSavingsAmount) || 0;
  const customInvest = Number(profile.customInvestAmount) || 0;
  const items = Array.isArray(profile.expenseItems) ? profile.expenseItems : [];

  function patchProfile(patch) {
    onProfileChange((prev) => ({ ...prev, ...patch }));
  }

  // Add new expense row state
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("food");
  const [newLockedAmount, setNewLockedAmount] = useState(0);
  const [newAmountResetKey, setNewAmountResetKey] = useState(0);

  function addPreset(preset) {
    const exists = items.some(
      (i) => i.name.toLowerCase() === preset.name.toLowerCase()
    );
    if (exists) {
      sileo.info({ title: `${preset.name} is already in your list` });
      return;
    }
    patchProfile({
      expenseItems: [
        ...items,
        {
          id: createExpenseId(),
          name: preset.name,
          category: preset.category,
          lockedAmount: null,
        },
      ],
    });
  }

  function handleAddExpense(e) {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    patchProfile({
      expenseItems: [
        ...items,
        {
          id: createExpenseId(),
          name: clean,
          category: newCategory,
          lockedAmount: newLockedAmount > 0 ? newLockedAmount : null,
        },
      ],
    });
    setNewName("");
    setNewLockedAmount(0);
    setNewAmountResetKey((k) => k + 1);
  }

  function updateItem(id, patch) {
    patchProfile({
      expenseItems: items.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  }

  function removeItem(id) {
    patchProfile({
      expenseItems: items.filter((item) => item.id !== id),
    });
  }

  function handleSaveAllocation() {
    startTransition(async () => {
      const res = await saveFundsAllocationAction(space.id, {
        monthlyIncome: income,
        budgetPrinciple: principle,
        cushionPercent: allocation.breathingPercent,
        investPercent: allocation.investPercent,
        customSavingsAmount: customSavings,
        customInvestAmount: customInvest,
        expenseItems: items,
        totalAllocatedExpenses: allocation.effectiveMonthlyExpenses,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        patchProfile({
          monthlyFixedExpenses: String(allocation.effectiveMonthlyExpenses),
        });
        sileo.success({
          title: "Funds allocation saved!",
          description: `${allocation.principle.name} synced — ${formatMoney(
            allocation.availableForMoneyGoals,
            space.currency
          )}/mo available for Money Goals.`,
        });
      }
    });
  }

  const maxBarAmount = Math.max(
    1,
    allocation.monthlyIncome,
    allocation.totalAllocatedExpenses +
      allocation.recommendedSavings +
      allocation.recommendedInvestments +
      allocation.breathingRoomAmount
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left 7 Cols: Principle Picker + Income + Named Fixed Expenses */}
      <div className="xl:col-span-7 space-y-5">
        {/* Step 1: Choose Money Principle */}
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-1.5">
              1. Choose a Money Principle
              <HelpTip
                title="Money Principles"
                text="A proven rule for dividing your monthly take-home pay across Needs, Savings, Investments, and Breathing Room so every unit has a clear job."
              />
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pick a proven budgeting rule to divide your monthly income across
              Needs, Savings, Investments, and Breathing Room — or type your own
              exact numbers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MONEY_PRINCIPLES.map((p) => {
              const selected = principle === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => patchProfile({ budgetPrinciple: p.id })}
                  className={`text-left rounded-2xl border p-4 transition space-y-1.5 ${
                    selected
                      ? "border-[#1A1A1A] bg-slate-50 shadow-2xs"
                      : "border-slate-200/80 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {p.name}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        selected
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {p.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {p.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Income, Targets & Breathing Room */}
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {principle === "custom"
                ? "2. Your Monthly Income & Targets"
                : "2. Your Monthly Income"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {principle === "custom"
                ? "Enter your take-home income plus the exact monthly amounts you want to save and invest."
                : "Enter your take-home monthly income to calculate your split."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Monthly income ({space.currency})
              </label>
              <MoneyInput
                defaultValue={income || ""}
                placeholder="e.g. 500,000"
                onValueChange={(val) =>
                  patchProfile({ monthlyIncome: String(val) })
                }
                className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>

            {principle === "zero_based" || principle === "custom" ? (
              <div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                  Breathing room ({breathingPercent}%)
                  <HelpTip
                    title="Breathing Room"
                    text="Extra flexible cash set aside for surprises, outings, or unplanned costs — so one unexpected bill doesn't break your savings plan."
                  />
                </label>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full">
                  {[0, 5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => patchProfile({ cushionPercent: pct })}
                      className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition ${
                        breathingPercent === pct
                          ? "bg-[#1A1A1A] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-100 px-4 py-2.5 text-xs text-slate-600">
                Investments set to{" "}
                <strong className="text-slate-900">
                  {allocation.principle.investPct}%
                </strong>{" "}
                and breathing room to{" "}
                <strong className="text-slate-900">
                  {allocation.breathingPercent}%
                </strong>{" "}
                by <strong>{allocation.principle.name}</strong>.
              </div>
            )}
          </div>

          {principle === "custom" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Monthly savings target ({space.currency})
                </label>
                <MoneyInput
                  defaultValue={customSavings || ""}
                  placeholder="e.g. 150,000"
                  onValueChange={(val) =>
                    patchProfile({ customSavingsAmount: String(val) })
                  }
                  className="w-full rounded-full border border-emerald-200 bg-emerald-50/40 px-4 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Monthly investment target ({space.currency})
                </label>
                <MoneyInput
                  defaultValue={customInvest || ""}
                  placeholder="e.g. 100,000"
                  onValueChange={(val) =>
                    patchProfile({ customInvestAmount: String(val) })
                  }
                  className="w-full rounded-full border border-indigo-200 bg-indigo-50/40 px-4 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          )}

          {principle === "zero_based" && (
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Monthly investing ({investPercent}%)
              </label>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full max-w-md">
                {[0, 5, 10, 15, 20, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => patchProfile({ investPercent: pct })}
                    className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition ${
                      investPercent === pct
                        ? "bg-[#1A1A1A] text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Step 3: Name Your Monthly Fixed Expenses */}
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-1.5">
              3. Name Your Monthly Fixed Expenses
              <HelpTip
                title="Monthly Fixed Expenses"
                text="List your regular monthly costs (feeding, transport, fuel, rent). Leave the amount blank for Twelve to suggest a realistic cap, or type an exact figure to lock it."
              />
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Just name what you spend on every month — leave the amount blank
              for Twelve to auto-calculate a realistic cap, or enter an exact
              figure to lock it.
            </p>
          </div>

          {/* Quick-Add Preset Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1">
              Quick add:
            </span>
            {QUICK_EXPENSE_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => addPreset(p)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200/80 px-3 py-1 text-[11px] font-semibold text-slate-700 transition"
              >
                <Plus className="h-3 w-3" />
                {p.name}
              </button>
            ))}
          </div>

          {/* Expense Items List */}
          {allocation.allocatedItems.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Tap a quick-add chip above (like <strong>Feeding</strong>,{" "}
              <strong>Transport</strong>, <strong>Fuel</strong>) or type your
              own monthly expense below.
            </div>
          ) : (
            <div className="space-y-2.5">
              {allocation.allocatedItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        updateItem(item.id, { name: e.target.value })
                      }
                      className="font-semibold text-xs text-slate-900 bg-white border border-slate-200 rounded-full px-3.5 py-2 flex-1 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                    />
                    <select
                      value={item.category}
                      onChange={(e) =>
                        updateItem(item.id, { category: e.target.value })
                      }
                      className="rounded-full bg-white border border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-700 focus:outline-none"
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 justify-between sm:justify-end">
                    <div className="relative w-32">
                      <MoneyInput
                        defaultValue={item.lockedAmount || ""}
                        placeholder="Auto"
                        onValueChange={(val) =>
                          updateItem(item.id, {
                            lockedAmount: val > 0 ? val : null,
                          })
                        }
                        className={`w-full rounded-full border pl-3 pr-7 py-2 text-xs font-semibold text-right focus:outline-none ${
                          item.isLocked
                            ? "border-slate-300 bg-white text-slate-900"
                            : "border-emerald-200 bg-emerald-50/50 text-emerald-800 placeholder:text-emerald-600"
                        }`}
                      />
                      {item.isLocked ? (
                        <Lock className="h-3 w-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      )}
                    </div>

                    <div className="w-24 text-right">
                      <div className="text-xs font-bold text-slate-900 tabular-nums">
                        {formatMoney(item.allocatedAmount, space.currency)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.isLocked ? "Locked" : "Suggested"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                      aria-label={`Remove ${item.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Custom Expense Form */}
          <form
            onSubmit={handleAddExpense}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Expense name (e.g. Fuel, Feeding)..."
              className="sm:col-span-5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="sm:col-span-3 rounded-full border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            <div className="sm:col-span-2">
              <MoneyInput
                key={newAmountResetKey}
                placeholder="Auto"
                onValueChange={(val) => setNewLockedAmount(val)}
                className="w-full rounded-full border border-slate-200 bg-white px-3 py-2.5 text-xs text-right focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="sm:col-span-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        </section>
      </div>

      {/* Right 5 Cols: Recommended Monthly Split Summary */}
      <div className="xl:col-span-5 space-y-5">
        <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5 sticky top-24">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {allocation.principle.name} Split
              </h2>
              <p className="text-xs text-slate-400">
                Based on {formatMoney(allocation.monthlyIncome, space.currency)}
                /mo income
              </p>
            </div>
            <PiggyBank className="h-5 w-5 text-emerald-600" />
          </div>

          {/* Status Message */}
          {allocation.monthlyIncome === 0 ? (
            <div className="rounded-2xl bg-[#EBF4FF] p-4 text-xs text-slate-700">
              Enter your monthly income on the left to see your{" "}
              <strong>{allocation.principle.name}</strong> breakdown.
            </div>
          ) : allocation.isOverBudget ? (
            <div className="rounded-2xl bg-[#FFF1F5] border border-rose-200/70 p-4 text-xs text-rose-900 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                {principle === "custom" ? (
                  <>
                    Your custom savings, investments, and expenses exceed your
                    monthly income by{" "}
                    <strong>
                      {formatMoney(allocation.overBudgetBy, space.currency)}/mo
                    </strong>
                    . Try lowering your custom targets or unlocking an expense.
                  </>
                ) : (
                  <>
                    Your locked expenses exceed the{" "}
                    <strong>{allocation.principle.name}</strong> needs budget by{" "}
                    <strong>
                      {formatMoney(allocation.overBudgetBy, space.currency)}/mo
                    </strong>
                    .{" "}
                    {principle === "pay_yourself_first"
                      ? "Try unlocking an expense or switching to Custom (My Numbers)."
                      : "Try unlocking an expense or switching to Pay Yourself First."}
                  </>
                )}
              </span>
            </div>
          ) : allocation.goalsGap > 0 ? (
            <div className="rounded-2xl bg-[#FFE6D0]/50 border border-orange-200/70 p-4 text-xs text-orange-950 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <span>
                <strong>{allocation.principle.name}</strong> sets aside{" "}
                <strong>
                  {formatMoney(allocation.recommendedSavings, space.currency)}
                  /mo
                </strong>{" "}
                for savings, but your Money Goals currently need{" "}
                <strong>
                  {formatMoney(allocation.goalsNeed, space.currency)}/mo
                </strong>
                .{" "}
                {principle === "custom" ? (
                  <>
                    Try raising your <strong>Monthly savings target</strong> on
                    the left or extending a goal deadline.
                  </>
                ) : principle === "aggressive_saver" ? (
                  <>
                    Try switching to <strong>Zero-Based Budget</strong>,{" "}
                    <strong>Custom (My Numbers)</strong>, or extending a goal
                    deadline.
                  </>
                ) : principle === "zero_based" ? (
                  <>
                    Try extending a goal deadline or adjusting your monthly
                    income.
                  </>
                ) : (
                  <>
                    Try switching to <strong>Aggressive Saver</strong>,{" "}
                    <strong>Zero-Based Budget</strong>, or{" "}
                    <strong>Custom (My Numbers)</strong>.
                  </>
                )}
              </span>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#EFFCF6] border border-emerald-200/70 p-4 text-xs text-emerald-950 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                This split sets aside{" "}
                <strong>
                  {formatMoney(allocation.recommendedSavings, space.currency)}
                  /mo
                </strong>{" "}
                for savings,{" "}
                <strong>
                  {formatMoney(
                    allocation.recommendedInvestments,
                    space.currency
                  )}
                  /mo
                </strong>{" "}
                for investments,{" "}
                <strong>
                  {formatMoney(allocation.livingBudget, space.currency)}/mo
                </strong>{" "}
                for monthly needs, and{" "}
                <strong>
                  {formatMoney(allocation.breathingRoomAmount, space.currency)}
                  /mo
                </strong>{" "}
                for breathing room.
              </span>
            </div>
          )}

          {/* Top 4 Bucket Bars */}
          <div className="space-y-3.5">
            {[
              {
                label: "Savings & Money Goals",
                amount: allocation.recommendedSavings,
                color: "bg-[#2038E2]",
              },
              {
                label: `Investments (${allocation.investPercent}%)`,
                amount: allocation.recommendedInvestments,
                color: "bg-[#007BFF]",
              },
              {
                label: "Monthly Fixed Needs",
                amount:
                  allocation.allocatedItems.length > 0
                    ? allocation.totalAllocatedExpenses
                    : allocation.livingBudget,
                color: "bg-[#FF5A00]",
              },
              {
                label: `Breathing Room (${allocation.breathingPercent}%)`,
                amount: allocation.breathingRoomAmount,
                color: "bg-[#1A1A1A]",
              },
            ].map((bucket) => {
              const pct =
                allocation.monthlyIncome > 0
                  ? Math.min(
                      100,
                      Math.round((bucket.amount / maxBarAmount) * 100)
                    )
                  : 0;
              return (
                <div key={bucket.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {bucket.label}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatMoney(bucket.amount, space.currency)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${bucket.color} transition-all duration-300`}
                      style={{
                        width: `${Math.max(pct, bucket.amount > 0 ? 4 : 0)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Per-Expense Breakdown */}
          {allocation.allocatedItems.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Suggested Expense Caps
              </div>
              {allocation.allocatedItems.map((item, idx) => {
                const barPct =
                  allocation.totalAllocatedExpenses > 0
                    ? Math.max(
                        6,
                        Math.round(
                          (item.allocatedAmount /
                            allocation.totalAllocatedExpenses) *
                            100
                        )
                      )
                    : 0;
                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium truncate">
                        {item.name}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatMoney(item.allocatedAmount, space.currency)}{" "}
                        <span className="text-[10px] text-slate-400">
                          ({item.shareOfIncome}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${EXPENSE_BAR_COLORS[idx % EXPENSE_BAR_COLORS.length]}`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Total Expenses Row */}
              <div className="pt-2.5 mt-1 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  Total Monthly Expenses
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatMoney(
                    allocation.totalAllocatedExpenses,
                    space.currency
                  )}{" "}
                  <span className="text-[10px] font-semibold text-slate-400">
                    (
                    {allocation.monthlyIncome > 0
                      ? Math.round(
                          (allocation.totalAllocatedExpenses /
                            allocation.monthlyIncome) *
                            100
                        )
                      : 0}
                    %)
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* Save & Sync CTA */}
          <button
            type="button"
            disabled={isPending}
            onClick={handleSaveAllocation}
            className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-3 px-5 text-xs font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save &amp; Apply to Money Planner
          </button>
        </section>
      </div>
    </div>
  );
}
