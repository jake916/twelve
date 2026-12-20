/**
 * Twelve — Smart Funds Allocator Engine (Pure JS)
 *
 * Supports 6 proven budgeting & wealth principles (all fixed-percentage rules sum to 100%):
 * 1. Balanced Rule (50 / 20 / 10 / 20): 50% Needs, 20% Savings, 10% Investments, 20% Breathing Room
 * 2. Pay Yourself First (55 / 20 / 15 / 10): 55% Needs, 20% Savings, 15% Investments, 10% Breathing Room
 * 3. Aggressive Saver (45 / 35 / 10 / 10): 45% Needs, 35% Savings, 10% Investments, 10% Breathing Room
 * 4. Aggressive Investor (45 / 15 / 30 / 10): 45% Needs, 15% Savings, 30% Investments, 10% Breathing Room
 * 5. Zero-Based Budget: Funds exact Money Goals + Investing % + Breathing Room %, assigns 100% of remainder to Needs
 * 6. Custom ("My Numbers"): User enters exact monthly Savings & Investment amounts + Breathing Room %
 */

export const MONEY_PRINCIPLES = [
  {
    id: "50_30_20",
    name: "Balanced Rule",
    tag: "50 / 20 / 10 / 20",
    description:
      "50% needs, 20% savings & goals, 10% investments, and 20% breathing room.",
    needsPct: 50,
    savingsPct: 20,
    investPct: 10,
    breathingPct: 20,
  },
  {
    id: "pay_yourself_first",
    name: "Pay Yourself First",
    tag: "55 / 20 / 15 / 10",
    description:
      "Steady wealth builder: 20% savings, 15% investments, 55% needs, 10% breathing room.",
    needsPct: 55,
    savingsPct: 20,
    investPct: 15,
    breathingPct: 10,
  },
  {
    id: "aggressive_saver",
    name: "Aggressive Saver",
    tag: "45 / 35 / 10 / 10",
    description:
      "Built for big targets (house, car, land): 35% savings, 10% investments, 45% needs, 10% breathing room.",
    needsPct: 45,
    savingsPct: 35,
    investPct: 10,
    breathingPct: 10,
  },
  {
    id: "aggressive_investor",
    name: "Aggressive Investor",
    tag: "45 / 15 / 30 / 10",
    description:
      "Long-term wealth focus: 30% investments, 15% savings, 45% needs, 10% breathing room.",
    needsPct: 45,
    savingsPct: 15,
    investPct: 30,
    breathingPct: 10,
  },
  {
    id: "zero_based",
    name: "Zero-Based Budget",
    tag: "Goal-driven",
    description:
      "Covers your exact Money Goals first, sets aside investing & breathing room, and gives every remaining unit a job.",
    needsPct: null,
    savingsPct: null,
    investPct: 10,
    breathingPct: 10,
  },
  {
    id: "custom",
    name: "Custom (My Numbers)",
    tag: "Your exact amounts",
    description:
      "Type the exact monthly amount you want to save and invest — Twelve allocates the rest across your expenses.",
    needsPct: null,
    savingsPct: null,
    investPct: null,
    breathingPct: 10,
  },
];

export const EXPENSE_CATEGORIES = [
  { id: "food", label: "Food & Feeding", weight: 3.2 },
  { id: "housing", label: "Housing & Rent", weight: 4.0 },
  { id: "transport", label: "Transport & Commute", weight: 2.0 },
  { id: "utilities", label: "Fuel & Utilities", weight: 1.8 },
  { id: "family", label: "Family & Support", weight: 2.2 },
  { id: "bills", label: "Data, Internet & Bills", weight: 1.2 },
  { id: "other", label: "Other Monthly", weight: 1.4 },
];

export const QUICK_EXPENSE_PRESETS = [
  { name: "Feeding", category: "food" },
  { name: "Transport", category: "transport" },
  { name: "Fuel", category: "utilities" },
  { name: "Electricity", category: "utilities" },
  { name: "Internet & Data", category: "bills" },
  { name: "Family Support", category: "family" },
];

const WEIGHT_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.id, c.weight])
);

const PRINCIPLE_MAP = Object.fromEntries(
  MONEY_PRINCIPLES.map((p) => [p.id, p])
);

function roundNice(amount) {
  if (amount <= 0) return 0;
  if (amount >= 100_000) return Math.round(amount / 1000) * 1000;
  if (amount >= 10_000) return Math.round(amount / 500) * 500;
  if (amount >= 1_000) return Math.round(amount / 100) * 100;
  return Math.round(amount);
}

/**
 * Calculates realistic monthly allocations across fixed expenses, savings,
 * investments, and breathing room according to the selected money principle.
 */
export function calculateFundsAllocation({
  monthlyIncome = 0,
  totalMonthlyGoalsNeeded = 0,
  budgetPrinciple = "50_30_20",
  cushionPercent,
  investPercent,
  customSavingsAmount = 0,
  customInvestAmount = 0,
  expenseItems = [],
}) {
  const income = Math.max(0, Number(monthlyIncome) || 0);
  const goalsNeed = Math.max(0, Number(totalMonthlyGoalsNeeded) || 0);
  const principle =
    PRINCIPLE_MAP[budgetPrinciple] || PRINCIPLE_MAP["50_30_20"];

  const isZeroBased = principle.id === "zero_based";
  const isCustom = principle.id === "custom";
  const hasMoneyGoals = goalsNeed > 0;

  const breathingPct =
    isZeroBased || isCustom
      ? Math.min(
          30,
          Math.max(0, Number(cushionPercent ?? principle.breathingPct) || 0)
        )
      : principle.breathingPct;

  const effectiveInvestPct = isZeroBased
    ? Math.min(
        40,
        Math.max(0, Number(investPercent ?? principle.investPct) || 0)
      )
    : principle.investPct ?? 0;

  const normalized = (expenseItems || []).map((item, idx) => {
    const lockedVal =
      item.lockedAmount !== null &&
      item.lockedAmount !== undefined &&
      item.lockedAmount !== "" &&
      Number(item.lockedAmount) > 0
        ? Number(item.lockedAmount)
        : null;
    return {
      id: item.id || `exp_${idx}`,
      name: String(item.name || "Expense").trim(),
      category: WEIGHT_MAP[item.category] ? item.category : "other",
      weight: WEIGHT_MAP[item.category] || WEIGHT_MAP.other,
      lockedAmount: lockedVal,
      isLocked: lockedVal !== null,
    };
  });

  const lockedTotal = normalized.reduce(
    (sum, i) => sum + (i.isLocked ? i.lockedAmount : 0),
    0
  );

  let recommendedSavings = 0;
  let recommendedInvestments = 0;
  let breathingRoomAmount = 0;
  let livingBudget = 0;
  let availableForMoneyGoals = 0;

  if (isCustom) {
    recommendedSavings = Math.max(0, Math.round(Number(customSavingsAmount) || 0));
    recommendedInvestments = Math.max(
      0,
      Math.round(Number(customInvestAmount) || 0)
    );
    breathingRoomAmount = roundNice(income * (breathingPct / 100));
    livingBudget = Math.max(
      0,
      income - recommendedSavings - recommendedInvestments - breathingRoomAmount
    );
    availableForMoneyGoals = recommendedSavings;
  } else if (isZeroBased) {
    recommendedInvestments = roundNice(income * (effectiveInvestPct / 100));
    breathingRoomAmount = roundNice(income * (breathingPct / 100));
    const maxZeroBasedSavings = Math.max(
      0,
      income - recommendedInvestments - breathingRoomAmount - lockedTotal
    );
    recommendedSavings = hasMoneyGoals
      ? Math.min(maxZeroBasedSavings, goalsNeed)
      : Math.min(maxZeroBasedSavings, roundNice(income * 0.2));
    livingBudget = Math.max(
      0,
      income - recommendedSavings - recommendedInvestments - breathingRoomAmount
    );
    availableForMoneyGoals = hasMoneyGoals
      ? maxZeroBasedSavings
      : recommendedSavings;
  } else {
    recommendedSavings = roundNice(income * (principle.savingsPct / 100));
    recommendedInvestments = roundNice(income * (principle.investPct / 100));
    breathingRoomAmount = roundNice(income * (principle.breathingPct / 100));
    livingBudget = Math.max(
      0,
      income - recommendedSavings - recommendedInvestments - breathingRoomAmount
    );
    availableForMoneyGoals = recommendedSavings;
  }

  const autoItems = normalized.filter((i) => !i.isLocked);
  const totalAutoWeight = autoItems.reduce((sum, i) => sum + i.weight, 0);
  const flexBudget = Math.max(0, livingBudget - lockedTotal);

  const allocatedItems = normalized.map((item) => {
    if (item.isLocked) {
      return {
        ...item,
        allocatedAmount: Math.round(item.lockedAmount),
        shareOfIncome:
          income > 0 ? Math.round((item.lockedAmount / income) * 100) : 0,
      };
    }

    const rawShare =
      totalAutoWeight > 0 ? (flexBudget * item.weight) / totalAutoWeight : 0;
    const allocatedAmount = roundNice(rawShare);

    return {
      ...item,
      allocatedAmount,
      shareOfIncome:
        income > 0 ? Math.round((allocatedAmount / income) * 100) : 0,
    };
  });

  const totalAllocatedExpenses = allocatedItems.reduce(
    (sum, i) => sum + i.allocatedAmount,
    0
  );

  const effectiveMonthlyExpenses =
    allocatedItems.length > 0 ? totalAllocatedExpenses : livingBudget;

  const totalCommitted =
    recommendedSavings +
    recommendedInvestments +
    breathingRoomAmount +
    totalAllocatedExpenses;

  const goalsGap = hasMoneyGoals
    ? Math.max(0, goalsNeed - recommendedSavings)
    : 0;

  const isOverBudget =
    income > 0 &&
    (lockedTotal > livingBudget ||
      recommendedSavings + recommendedInvestments + lockedTotal > income ||
      totalCommitted > income + 2000); // small rounding tolerance

  const overBudgetBy = isOverBudget
    ? Math.max(
        0,
        lockedTotal - livingBudget,
        recommendedSavings + recommendedInvestments + totalAllocatedExpenses - income
      )
    : 0;

  return {
    principle,
    monthlyIncome: income,
    hasMoneyGoals,
    goalsNeed,
    goalsGap,
    recommendedSavings,
    availableForMoneyGoals,
    recommendedInvestments,
    investPercent:
      income > 0 ? Math.round((recommendedInvestments / income) * 100) : effectiveInvestPct,
    breathingPercent: breathingPct,
    breathingRoomAmount,
    livingBudget,
    effectiveMonthlyExpenses,
    lockedTotal,
    flexBudget,
    allocatedItems,
    totalAllocatedExpenses,
    isOverBudget,
    overBudgetBy,
  };
}
