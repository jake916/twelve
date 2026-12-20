import test from "node:test";
import assert from "node:assert/strict";
import { calculateFundsAllocation } from "./allocator.js";

test("Balanced Rule splits 1,000,000 into 500k needs, 200k savings, 100k investments, 200k breathing room", () => {
  const res = calculateFundsAllocation({
    monthlyIncome: 1_000_000,
    totalMonthlyGoalsNeeded: 180_000,
    budgetPrinciple: "50_30_20",
    expenseItems: [
      { id: "1", name: "Feeding", category: "food" },
      { id: "2", name: "Transport", category: "transport" },
    ],
  });

  assert.equal(res.recommendedSavings, 200_000);
  assert.equal(res.recommendedInvestments, 100_000);
  assert.equal(res.breathingRoomAmount, 200_000);
  assert.equal(res.livingBudget, 500_000);
  assert.equal(res.isOverBudget, false);
});

test("Aggressive Investor allocates 30% to Investments and 15% to Savings", () => {
  const res = calculateFundsAllocation({
    monthlyIncome: 1_000_000,
    totalMonthlyGoalsNeeded: 150_000,
    budgetPrinciple: "aggressive_investor",
    expenseItems: [{ id: "1", name: "Feeding", category: "food" }],
  });

  assert.equal(res.recommendedInvestments, 300_000);
  assert.equal(res.recommendedSavings, 150_000);
  assert.equal(res.breathingRoomAmount, 100_000);
  assert.equal(res.livingBudget, 450_000);
});

test("Aggressive Saver allocates 35% to Savings and 10% to Investments", () => {
  const res = calculateFundsAllocation({
    monthlyIncome: 1_000_000,
    totalMonthlyGoalsNeeded: 300_000,
    budgetPrinciple: "aggressive_saver",
    expenseItems: [{ id: "1", name: "Feeding", category: "food" }],
  });

  assert.equal(res.recommendedSavings, 350_000);
  assert.equal(res.recommendedInvestments, 100_000);
  assert.equal(res.livingBudget, 450_000);
});

test("Custom (My Numbers) respects exact user savings & investment amounts and distributes remainder", () => {
  const res = calculateFundsAllocation({
    monthlyIncome: 1_000_000,
    budgetPrinciple: "custom",
    customSavingsAmount: 250_000,
    customInvestAmount: 150_000,
    cushionPercent: 10, // 100k breathing room -> 500k living budget
    expenseItems: [
      { id: "1", name: "Internet", category: "bills", lockedAmount: 20_000 },
      { id: "2", name: "Feeding", category: "food" },
    ],
  });

  assert.equal(res.recommendedSavings, 250_000);
  assert.equal(res.recommendedInvestments, 150_000);
  assert.equal(res.breathingRoomAmount, 100_000);
  assert.equal(res.livingBudget, 500_000);
  assert.equal(res.allocatedItems[0].allocatedAmount, 20_000);
  assert.equal(res.allocatedItems[1].allocatedAmount, 480_000);
});
