import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateMoneyGoal,
  calculateSpaceFinanceSummary,
  calculateMemberSplit,
} from "./calculator.js";

test("Acceptance test: 60M house, 6M saved, deadline June, today January -> 9M/month for 6 months", () => {
  const result = calculateMoneyGoal(
    {
      id: "house",
      name: "House Deposit",
      targetAmount: 60_000_000,
      savedSoFar: 6_000_000,
      deadline: "2026-06-30",
      priority: 1,
      type: "one_off",
      currency: "NGN",
    },
    { today: new Date("2026-01-15"), spaceCurrency: "NGN", planYear: 2026 }
  );

  assert.equal(result.monthsLeft, 6);
  assert.equal(result.remainingNative, 54_000_000);
  assert.equal(result.monthlyNeededNative, 9_000_000);
  assert.equal(result.progressPct, 10);
});

test("Past deadline returns clear warning and minimum 1 month without crashing", () => {
  const result = calculateMoneyGoal(
    {
      id: "past",
      name: "Overdue Goal",
      targetAmount: 1_000_000,
      savedSoFar: 200_000,
      deadline: "2025-11-30",
      priority: 1,
      type: "one_off",
      currency: "NGN",
    },
    { today: new Date("2026-02-10"), spaceCurrency: "NGN", planYear: 2026 }
  );

  assert.equal(result.isPastDeadline, true);
  assert.equal(result.monthsLeft, 1);
  assert.equal(result.status, "past_deadline");
  assert.ok(result.warning);
});

test("Recurring yearly cost divides cleanly across 12 months", () => {
  const result = calculateMoneyGoal(
    {
      id: "rent",
      name: "Annual Rent",
      targetAmount: 2_400_000,
      savedSoFar: 0,
      deadline: "2026-12-31",
      priority: 1,
      type: "recurring",
      recurrence: "yearly",
      currency: "NGN",
    },
    { today: new Date("2026-01-15"), spaceCurrency: "NGN", planYear: 2026 }
  );

  assert.equal(result.monthlyNeededNative, 200_000);
  assert.equal(result.status, "recurring");
});

test("Foreign currency goal converts to space currency equivalent", () => {
  const result = calculateMoneyGoal(
    {
      id: "usd-trip",
      name: "London Trip",
      targetAmount: 2_000,
      savedSoFar: 500,
      deadline: "2026-06-30",
      priority: 2,
      type: "one_off",
      currency: "USD",
      exchangeRate: 1600,
    },
    { today: new Date("2026-01-10"), spaceCurrency: "NGN", planYear: 2026 }
  );

  assert.equal(result.isForeign, true);
  assert.equal(result.monthlyNeededNative, 250);
  assert.equal(result.monthlyNeededSpace, 400_000);
});

test("Shortfall triggers priority funding and computes deadline slippage", () => {
  const summary = calculateSpaceFinanceSummary({
    today: new Date("2026-01-15"),
    spaceCurrency: "NGN",
    planYear: 2026,
    monthlyIncome: 1_000_000,
    monthlyFixedExpenses: 400_000, // 600k available
    moneyGoals: [
      {
        id: "g1",
        name: "Emergency Fund",
        targetAmount: 2_400_000,
        savedSoFar: 0,
        deadline: "2026-06-30", // 400k/mo
        priority: 1,
        type: "one_off",
        currency: "NGN",
      },
      {
        id: "g2",
        name: "New Car",
        targetAmount: 2_400_000,
        savedSoFar: 0,
        deadline: "2026-06-30", // 400k/mo -> only 200k left -> needs 12mo -> +6mo slip
        priority: 2,
        type: "one_off",
        currency: "NGN",
      },
    ],
  });

  assert.equal(summary.availableForSavings, 600_000);
  assert.equal(summary.totalMonthlyNeeded, 800_000);
  assert.equal(summary.hasShortfall, true);
  assert.equal(summary.shortfallAmount, 200_000);

  const [first, second] = summary.priorityPlan;
  assert.equal(first.fundingStatus, "funded");
  assert.equal(first.slipMonths, 0);
  assert.equal(second.fundingStatus, "partial");
  assert.equal(second.allocatedMonthlySpace, 200_000);
  assert.equal(second.slipMonths, 6);
});

test("Even group split divides monthly target across members", () => {
  const splits = calculateMemberSplit(
    450_000,
    [
      { userId: "u1", displayName: "Ada" },
      { userId: "u2", displayName: "Tunde" },
    ],
    "even"
  );
  assert.equal(splits.length, 2);
  assert.equal(splits[0].amount, 225_000);
  assert.equal(splits[1].amount, 225_000);
});
