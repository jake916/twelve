"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { moneyGoals, contributions, financeProfile, activityLog, spaces } =
  schema;

function revalidateMoney(spaceId, goalId = null) {
  revalidatePath(`/spaces/${spaceId}/money`);
  revalidatePath(`/spaces/${spaceId}/contributions`);
  revalidatePath(`/spaces/${spaceId}`);
  revalidatePath(`/spaces/${spaceId}/goals`);
  if (goalId) {
    revalidatePath(`/spaces/${spaceId}/goals/${goalId}`);
  }
}

export async function saveFinanceProfileAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const monthlyIncome = Math.max(0, Number(formData.get("monthlyIncome")) || 0);
  const monthlyFixedExpenses = Math.max(
    0,
    Number(formData.get("monthlyFixedExpenses")) || 0
  );

  if (!spaceId) return { error: "Missing space." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .insert(financeProfile)
        .values({
          spaceId,
          monthlyIncome: String(monthlyIncome),
          monthlyFixedExpenses: String(monthlyFixedExpenses),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: financeProfile.spaceId,
          set: {
            monthlyIncome: String(monthlyIncome),
            monthlyFixedExpenses: String(monthlyFixedExpenses),
            updatedAt: new Date(),
          },
        });
    });
  } catch (err) {
    return { error: err.message || "Could not save income profile." };
  }

  revalidateMoney(spaceId);
  return { success: "Income & fixed expenses updated!" };
}

export async function saveFundsAllocationAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  if (!spaceId) return { error: "Missing space." };

  const monthlyIncome = Math.max(0, Number(payload?.monthlyIncome) || 0);
  const budgetPrinciple = String(payload?.budgetPrinciple || "50_30_20");
  const cushionPercent = Math.min(
    30,
    Math.max(0, Number(payload?.cushionPercent) || 0)
  );
  const investPercent = Math.min(
    40,
    Math.max(0, Number(payload?.investPercent) || 0)
  );
  const customSavingsAmount = Math.max(
    0,
    Number(payload?.customSavingsAmount) || 0
  );
  const customInvestAmount = Math.max(
    0,
    Number(payload?.customInvestAmount) || 0
  );
  const totalAllocatedExpenses = Math.max(
    0,
    Number(payload?.totalAllocatedExpenses) || 0
  );

  const sanitizedItems = Array.isArray(payload?.expenseItems)
    ? payload.expenseItems
        .map((i, idx) => ({
          id: String(i.id || `exp_${idx}`),
          name: String(i.name || "").trim(),
          category: String(i.category || "other"),
          lockedAmount:
            i.lockedAmount !== null &&
            i.lockedAmount !== undefined &&
            i.lockedAmount !== "" &&
            Number(i.lockedAmount) > 0
              ? Number(i.lockedAmount)
              : null,
        }))
        .filter((i) => i.name.length > 0)
    : [];

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .insert(financeProfile)
        .values({
          spaceId,
          monthlyIncome: String(monthlyIncome),
          monthlyFixedExpenses: String(totalAllocatedExpenses),
          budgetPrinciple,
          cushionPercent,
          investPercent,
          customSavingsAmount: String(customSavingsAmount),
          customInvestAmount: String(customInvestAmount),
          expenseItems: sanitizedItems,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: financeProfile.spaceId,
          set: {
            monthlyIncome: String(monthlyIncome),
            monthlyFixedExpenses: String(totalAllocatedExpenses),
            budgetPrinciple,
            cushionPercent,
            investPercent,
            customSavingsAmount: String(customSavingsAmount),
            customInvestAmount: String(customInvestAmount),
            expenseItems: sanitizedItems,
            updatedAt: new Date(),
          },
        });
    });
  } catch (err) {
    return { error: err.message || "Could not save funds allocation." };
  }

  revalidateMoney(spaceId);
  return { ok: true };
}

export async function createMoneyGoalAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const name = String(formData.get("name") || "").trim();
  const targetAmount = Math.max(1, Number(formData.get("targetAmount")) || 0);
  const savedSoFar = Math.max(0, Number(formData.get("savedSoFar")) || 0);
  const deadline = String(formData.get("deadline") || "").trim();
  const priority = Math.min(3, Math.max(1, Number(formData.get("priority")) || 2));
  const type = String(formData.get("type") || "one_off") === "recurring" ? "recurring" : "one_off";
  const recurrenceRaw = String(formData.get("recurrence") || "monthly");
  const recurrence = type === "recurring" ? recurrenceRaw : null;
  const currency = String(formData.get("currency") || "NGN");
  const exchangeRateRaw = Number(formData.get("exchangeRate"));
  const exchangeRate = exchangeRateRaw > 0 ? String(exchangeRateRaw) : null;
  const goalIdRaw = String(formData.get("goalId") || "").trim();
  const goalId = goalIdRaw || null;
  const splitMode = String(formData.get("splitMode") || "none");

  if (!spaceId || !name) return { error: "Goal name is required." };
  if (!deadline) return { error: "Deadline date is required." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ planYear: spaces.planYear })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found or access denied.");

      const [created] = await tx
        .insert(moneyGoals)
        .values({
          spaceId,
          goalId,
          name,
          targetAmount: String(targetAmount),
          savedSoFar: String(savedSoFar),
          deadline,
          priority,
          type,
          recurrence,
          currency,
          exchangeRate,
          splitMode,
          planYear: space.planYear,
        })
        .returning();

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "money_goal_created",
        entity: "money_goal",
        meta: { moneyGoalId: created.id },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not create money goal." };
  }

  revalidateMoney(spaceId, goalId);
  return { success: "Money goal added!" };
}

export async function updateMoneyGoalAction(spaceId, moneyGoalId, patch) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const updates = {};
  if (patch.name !== undefined) updates.name = String(patch.name).trim();
  if (patch.targetAmount !== undefined) {
    updates.targetAmount = String(Math.max(1, Number(patch.targetAmount) || 0));
  }
  if (patch.savedSoFar !== undefined) {
    updates.savedSoFar = String(Math.max(0, Number(patch.savedSoFar) || 0));
  }
  if (patch.deadline !== undefined) updates.deadline = String(patch.deadline);
  if (patch.priority !== undefined) {
    updates.priority = Math.min(3, Math.max(1, Number(patch.priority) || 2));
  }
  if (patch.type !== undefined) {
    updates.type = patch.type === "recurring" ? "recurring" : "one_off";
    updates.recurrence =
      updates.type === "recurring" ? patch.recurrence || "yearly" : null;
  }
  if (patch.currency !== undefined) updates.currency = String(patch.currency);
  if (patch.exchangeRate !== undefined) {
    const r = Number(patch.exchangeRate);
    updates.exchangeRate = r > 0 ? String(r) : null;
  }
  if (patch.goalId !== undefined) {
    updates.goalId = patch.goalId ? String(patch.goalId) : null;
  }
  if (patch.splitMode !== undefined) updates.splitMode = String(patch.splitMode);

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(moneyGoals)
        .set(updates)
        .where(
          and(eq(moneyGoals.id, moneyGoalId), eq(moneyGoals.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not update money goal." };
  }

  revalidateMoney(spaceId, patch.goalId || null);
  return { ok: true };
}

export async function deleteMoneyGoalAction(spaceId, moneyGoalId, goalId = null) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(moneyGoals)
        .where(
          and(eq(moneyGoals.id, moneyGoalId), eq(moneyGoals.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not delete money goal." };
  }

  revalidateMoney(spaceId, goalId);
  return { ok: true };
}

export async function logContributionAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const moneyGoalId = String(formData.get("moneyGoalId") || "");
  const amount = Number(formData.get("amount")) || 0;
  const month =
    String(formData.get("month") || "").trim() ||
    new Date().toISOString().slice(0, 7);
  const note = String(formData.get("note") || "").trim() || null;

  if (!spaceId || !moneyGoalId || amount <= 0) {
    return { error: "Enter a contribution amount greater than 0." };
  }

  let linkedGoalId = null;
  try {
    await withUserDb(user.id, async (tx) => {
      await tx.insert(contributions).values({
        spaceId,
        moneyGoalId,
        userId: user.id,
        amount: String(amount),
        month,
        note,
      });

      const [updated] = await tx
        .update(moneyGoals)
        .set({
          savedSoFar: sql`${moneyGoals.savedSoFar} + ${amount}`,
        })
        .where(
          and(eq(moneyGoals.id, moneyGoalId), eq(moneyGoals.spaceId, spaceId))
        )
        .returning({ goalId: moneyGoals.goalId });

      linkedGoalId = updated?.goalId || null;

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "contribution_logged",
        entity: "contribution",
        meta: { moneyGoalId },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not log contribution." };
  }

  revalidateMoney(spaceId, linkedGoalId);
  return { success: "Contribution logged!" };
}

export async function deleteContributionAction(spaceId, contributionId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  if (!spaceId || !contributionId) {
    return { error: "Missing contribution reference." };
  }

  let linkedGoalId = null;
  try {
    await withUserDb(user.id, async (tx) => {
      const [existing] = await tx
        .select({
          id: contributions.id,
          moneyGoalId: contributions.moneyGoalId,
          amount: contributions.amount,
        })
        .from(contributions)
        .where(
          and(
            eq(contributions.id, contributionId),
            eq(contributions.spaceId, spaceId)
          )
        )
        .limit(1);

      if (!existing) {
        throw new Error("Contribution not found.");
      }

      const deductAmount = Math.max(0, Number(existing.amount) || 0);

      await tx
        .delete(contributions)
        .where(
          and(
            eq(contributions.id, contributionId),
            eq(contributions.spaceId, spaceId)
          )
        );

      const [updated] = await tx
        .update(moneyGoals)
        .set({
          savedSoFar: sql`GREATEST(0, ${moneyGoals.savedSoFar} - ${deductAmount})`,
        })
        .where(
          and(
            eq(moneyGoals.id, existing.moneyGoalId),
            eq(moneyGoals.spaceId, spaceId)
          )
        )
        .returning({ goalId: moneyGoals.goalId });

      linkedGoalId = updated?.goalId || null;

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "contribution_deleted",
        entity: "contribution",
        meta: { moneyGoalId: existing.moneyGoalId },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not remove contribution." };
  }

  revalidateMoney(spaceId, linkedGoalId);
  return { success: "Contribution removed and balance updated." };
}
