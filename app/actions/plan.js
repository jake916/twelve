"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { planItems, spaces } = schema;

function revalidatePlan(spaceId, goalId = null) {
  revalidatePath(`/spaces/${spaceId}/plan`);
  revalidatePath(`/spaces/${spaceId}`);
  if (goalId) {
    revalidatePath(`/spaces/${spaceId}/goals/${goalId}`);
  }
}

export async function createPlanItemAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const title = String(formData.get("title") || "").trim();
  const level = String(formData.get("level") || "month"); // 'year' | 'quarter' | 'month'
  const quarterRaw = formData.get("quarter");
  const monthRaw = formData.get("month");
  const goalIdRaw = String(formData.get("goalId") || "").trim();
  const goalId = goalIdRaw || null;
  const notes = String(formData.get("notes") || "").trim() || null;

  if (!spaceId || !title) {
    return { error: "Title is required." };
  }

  const month =
    level === "month"
      ? Math.min(12, Math.max(1, Number(monthRaw) || 1))
      : null;
  const quarter =
    level === "quarter"
      ? Math.min(4, Math.max(1, Number(quarterRaw) || 1))
      : level === "month" && month
        ? Math.ceil(month / 3)
        : null;

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ planYear: spaces.planYear })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found or access denied.");

      await tx.insert(planItems).values({
        spaceId,
        goalId,
        title,
        level,
        quarter,
        month,
        planYear: space.planYear,
        done: false,
        notes,
      });
    });
  } catch (err) {
    return { error: err.message || "Could not add plan item." };
  }

  revalidatePlan(spaceId, goalId);
  return { success: "Added to your plan!" };
}

export async function togglePlanItemAction(
  spaceId,
  itemId,
  currentDone,
  goalId = null
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(planItems)
        .set({ done: !currentDone })
        .where(and(eq(planItems.id, itemId), eq(planItems.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not update item." };
  }

  revalidatePlan(spaceId, goalId);
  return { ok: true };
}

export async function movePlanItemMonthAction(
  spaceId,
  itemId,
  targetMonth,
  goalId = null
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const safeMonth = Math.min(12, Math.max(1, Number(targetMonth) || 1));
  const safeQuarter = Math.ceil(safeMonth / 3);

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(planItems)
        .set({
          level: "month",
          month: safeMonth,
          quarter: safeQuarter,
        })
        .where(and(eq(planItems.id, itemId), eq(planItems.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not move item." };
  }

  revalidatePlan(spaceId, goalId);
  return { ok: true };
}

export async function carryOverPlanItemAction(spaceId, itemId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    let nextMonthLabel = "";
    await withUserDb(user.id, async (tx) => {
      const [orig] = await tx
        .select()
        .from(planItems)
        .where(and(eq(planItems.id, itemId), eq(planItems.spaceId, spaceId)))
        .limit(1);

      if (!orig) throw new Error("Item not found.");
      const nextMonth = Math.min(12, (orig.month || 1) + 1);
      if (nextMonth === orig.month) {
        throw new Error("Already in December — use Year Rollover for next year.");
      }

      const months = [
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
      nextMonthLabel = months[nextMonth - 1];

      await tx.insert(planItems).values({
        spaceId: orig.spaceId,
        goalId: orig.goalId,
        title: orig.title,
        level: "month",
        month: nextMonth,
        quarter: Math.ceil(nextMonth / 3),
        planYear: orig.planYear,
        done: false,
        carriedOverFrom: orig.id,
        notes: orig.notes,
      });

      revalidatePlan(spaceId, orig.goalId);
    });

    return { ok: true, nextMonthLabel };
  } catch (err) {
    return { error: err.message || "Could not carry over item." };
  }
}

export async function updatePlanItemAction(
  spaceId,
  itemId,
  title,
  goalId = null
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return { error: "Title cannot be empty." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(planItems)
        .set({ title: cleanTitle })
        .where(and(eq(planItems.id, itemId), eq(planItems.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not update item." };
  }

  revalidatePlan(spaceId, goalId);
  return { ok: true };
}

export async function deletePlanItemAction(spaceId, itemId, goalId = null) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(planItems)
        .where(and(eq(planItems.id, itemId), eq(planItems.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not delete item." };
  }

  revalidatePlan(spaceId, goalId);
  return { ok: true };
}
