/**
 * Twelve — Smart Money Planner Calculation Engine (Pure JS)
 *
 * Rounding rules:
 * - Months left: inclusive calendar months from `today` to `deadline`, minimum 1.
 *   Example: today in Jan 2026, deadline in Jun 2026 -> 6 months left.
 * - Monthly needed: rounded to nearest whole currency unit (`Math.round`),
 *   preventing fractional kobo/cent noise while staying accurate for budgets.
 * - Slippage months: rounded up (`Math.ceil`) so deadlines are never underestimated.
 */

function parseYearMonth(dateInput) {
  if (!dateInput) return null;
  if (dateInput instanceof Date) {
    return {
      year: dateInput.getFullYear(),
      month: dateInput.getMonth() + 1,
      day: dateInput.getDate(),
    };
  }
  const str = String(dateInput).trim();
  const parts = str.split("T")[0].split("-").map(Number);
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { year: parts[0], month: parts[1], day: parts[2] || 1 };
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

/**
 * Computes inclusive whole months from `fromDate` to `toDate`.
 * Returns raw signed month count (can be <= 0 if `toDate` is in the past).
 */
export function diffMonthsInclusive(fromDate, toDate) {
  const a = parseYearMonth(fromDate);
  const b = parseYearMonth(toDate);
  if (!a || !b) return 1;
  return (b.year - a.year) * 12 + (b.month - a.month) + 1;
}

/**
 * Converts a goal amount into the space's base currency.
 */
export function toSpaceCurrency(amount, goalCurrency, spaceCurrency, exchangeRate) {
  const num = Number(amount) || 0;
  if (!goalCurrency || !spaceCurrency || goalCurrency === spaceCurrency) {
    return num;
  }
  const rate = Number(exchangeRate);
  if (!rate || rate <= 0) return num;
  return num * rate;
}

/**
 * Calculates full savings status and monthly target for a single money goal.
 */
export function calculateMoneyGoal(goal, options = {}) {
  const today = options.today || new Date();
  const spaceCurrency = options.spaceCurrency || goal.currency || "NGN";
  const planYear = options.planYear || goal.planYear || today.getFullYear();

  const targetNative = Math.max(0, Number(goal.targetAmount) || 0);
  const savedNative = Math.max(0, Number(goal.savedSoFar) || 0);
  const remainingNative = Math.max(0, targetNative - savedNative);

  const isForeign = Boolean(goal.currency && goal.currency !== spaceCurrency);
  const rate = isForeign ? Number(goal.exchangeRate) || 1 : 1;

  const targetSpace = toSpaceCurrency(
    targetNative,
    goal.currency,
    spaceCurrency,
    rate
  );
  const savedSpace = toSpaceCurrency(
    savedNative,
    goal.currency,
    spaceCurrency,
    rate
  );
  const remainingSpace = Math.max(0, targetSpace - savedSpace);

  const isRecurring = goal.type === "recurring";
  const recurrence = isRecurring ? goal.recurrence || "monthly" : null;

  // Runway calculation
  const rawMonthsLeft = diffMonthsInclusive(today, goal.deadline);
  const isPastDeadline = !isRecurring && rawMonthsLeft <= 0 && remainingNative > 0;
  const monthsLeft = Math.max(1, rawMonthsLeft);
  const isTinyRunway = !isRecurring && !isPastDeadline && monthsLeft === 1 && remainingNative > 0;

  let monthlyNeededNative = 0;
  if (isRecurring) {
    monthlyNeededNative =
      recurrence === "yearly"
        ? Math.round(targetNative / 12)
        : Math.round(targetNative);
  } else {
    monthlyNeededNative =
      remainingNative === 0 ? 0 : Math.round(remainingNative / monthsLeft);
  }

  const monthlyNeededSpace = Math.round(
    toSpaceCurrency(monthlyNeededNative, goal.currency, spaceCurrency, rate)
  );

  // Expected saved by now (comparing plan start Jan 1 of planYear -> deadline)
  const planStart = new Date(planYear, 0, 1);
  const totalMonths = Math.max(1, diffMonthsInclusive(planStart, goal.deadline));
  const monthsElapsed = Math.min(
    totalMonths,
    Math.max(0, diffMonthsInclusive(planStart, today) - 1)
  );

  const expectedSavedNative = isRecurring
    ? 0
    : Math.round(targetNative * (monthsElapsed / totalMonths));

  const progressPct =
    targetNative > 0
      ? Math.min(100, Math.round((savedNative / targetNative) * 100))
      : 0;

  let status = "on_track";
  let catchUpNative = 0;

  if (!isRecurring && remainingNative === 0 && targetNative > 0) {
    status = "completed";
  } else if (isPastDeadline) {
    status = "past_deadline";
    catchUpNative = remainingNative;
  } else if (isRecurring) {
    status = "recurring";
  } else if (expectedSavedNative === 0) {
    status = savedNative > 0 ? "ahead" : "on_track";
  } else if (savedNative >= expectedSavedNative * 1.05) {
    status = "ahead";
  } else if (savedNative >= expectedSavedNative * 0.95) {
    status = "on_track";
  } else {
    status = "behind";
    catchUpNative = Math.max(0, expectedSavedNative - savedNative);
  }

  const warning = isPastDeadline
    ? "This deadline has passed. Update the deadline or log remaining savings."
    : isTinyRunway
      ? "Less than 1 month left — full remaining amount is due this month."
      : null;

  return {
    id: goal.id,
    name: goal.name,
    currency: goal.currency || spaceCurrency,
    spaceCurrency,
    isForeign,
    exchangeRate: rate,
    type: goal.type || "one_off",
    recurrence,
    priority: Number(goal.priority) || 2,
    deadline: goal.deadline,
    targetNative,
    savedNative,
    remainingNative,
    targetSpace,
    savedSpace,
    remainingSpace,
    monthsLeft,
    rawMonthsLeft,
    isPastDeadline,
    isTinyRunway,
    warning,
    monthlyNeededNative,
    monthlyNeededSpace,
    expectedSavedNative,
    catchUpNative,
    progressPct,
    status,
  };
}

/**
 * Whole-space income check + Priority Funding allocation when there is a shortfall.
 */
export function calculateSpaceFinanceSummary({
  moneyGoals = [],
  monthlyIncome = 0,
  monthlyFixedExpenses = 0,
  availableForSavingsOverride,
  spaceCurrency = "NGN",
  planYear,
  today = new Date(),
}) {
  const income = Math.max(0, Number(monthlyIncome) || 0);
  const fixed = Math.max(0, Number(monthlyFixedExpenses) || 0);
  const availableForSavings =
    typeof availableForSavingsOverride === "number" &&
    Number.isFinite(availableForSavingsOverride)
      ? Math.max(0, availableForSavingsOverride)
      : income - fixed;

  const analyzedGoals = moneyGoals.map((g) =>
    calculateMoneyGoal(g, { today, spaceCurrency, planYear })
  );

  const totalMonthlyNeeded = analyzedGoals.reduce(
    (sum, g) => sum + g.monthlyNeededSpace,
    0
  );

  const surplusOrShortfall = availableForSavings - totalMonthlyNeeded;
  const hasShortfall = surplusOrShortfall < 0;
  const shortfallAmount = hasShortfall ? Math.abs(surplusOrShortfall) : 0;
  const surplusAmount = hasShortfall ? 0 : surplusOrShortfall;

  // Priority funding: sort by priority ASC (1 = highest), then earliest deadline
  const sortedForPriority = [...analyzedGoals].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return String(a.deadline || "").localeCompare(String(b.deadline || ""));
  });

  let remainingPool = Math.max(0, availableForSavings);
  const priorityPlan = sortedForPriority.map((g) => {
    if (g.monthlyNeededSpace === 0) {
      return {
        ...g,
        allocatedMonthlySpace: 0,
        fundingStatus: "completed",
        slipMonths: 0,
      };
    }

    if (remainingPool >= g.monthlyNeededSpace) {
      remainingPool -= g.monthlyNeededSpace;
      return {
        ...g,
        allocatedMonthlySpace: g.monthlyNeededSpace,
        fundingStatus: "funded",
        slipMonths: 0,
      };
    }

    if (remainingPool > 0) {
      const allocated = Math.round(remainingPool);
      remainingPool = 0;
      const slipMonths =
        g.type === "recurring"
          ? 0
          : Math.max(
              1,
              Math.ceil(g.remainingSpace / Math.max(1, allocated)) -
                g.monthsLeft
            );
      return {
        ...g,
        allocatedMonthlySpace: allocated,
        fundingStatus: "partial",
        slipMonths,
      };
    }

    return {
      ...g,
      allocatedMonthlySpace: 0,
      fundingStatus: "deferred",
      slipMonths: null,
    };
  });

  return {
    spaceCurrency,
    monthlyIncome: income,
    monthlyFixedExpenses: fixed,
    availableForSavings,
    totalMonthlyNeeded,
    surplusOrShortfall,
    hasShortfall,
    shortfallAmount,
    surplusAmount,
    goals: analyzedGoals,
    priorityPlan,
  };
}

/**
 * Calculates per-person monthly split for a group money goal.
 */
export function calculateMemberSplit(monthlyAmount, members = [], splitMode = "none", splitConfig = null) {
  if (!members.length || splitMode === "none") return [];

  if (splitMode === "even") {
    const share = Math.round(monthlyAmount / members.length);
    return members.map((m) => ({
      userId: m.userId,
      displayName: m.displayName,
      percent: Math.round(100 / members.length),
      amount: share,
    }));
  }

  if (splitMode === "custom" && splitConfig && typeof splitConfig === "object") {
    return members.map((m) => {
      const pct = Math.max(0, Math.min(100, Number(splitConfig[m.userId]) || 0));
      return {
        userId: m.userId,
        displayName: m.displayName,
        percent: pct,
        amount: Math.round((monthlyAmount * pct) / 100),
      };
    });
  }

  return [];
}
