"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { checkins, goals, activityLog, spaces } = schema;

function revalidateCheckin(spaceId) {
  revalidatePath(`/spaces/${spaceId}/checkin`);
  revalidatePath(`/spaces/${spaceId}`);
  revalidatePath(`/spaces/${spaceId}/plan`);
  revalidatePath(`/spaces/${spaceId}/goals`);
}

export async function saveCheckinAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const month = Number(payload?.month);
  const wins = String(payload?.wins || "").trim();
  const misses = String(payload?.misses || "").trim();
  const nextMonthFocus = String(payload?.nextMonthFocus || "").trim();

  if (!spaceId || !month || month < 1 || month > 12) {
    return { error: "Invalid month selected." };
  }

  if (!wins && !misses && !nextMonthFocus) {
    return { error: "Write at least one reflection note before saving." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ planYear: spaces.planYear })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      const planYear = space?.planYear || new Date().getFullYear();

      const [existing] = await tx
        .select({ id: checkins.id })
        .from(checkins)
        .where(
          and(
            eq(checkins.spaceId, spaceId),
            eq(checkins.userId, user.id),
            eq(checkins.planYear, planYear),
            eq(checkins.month, month)
          )
        )
        .limit(1);

      if (existing) {
        await tx
          .update(checkins)
          .set({
            wins: wins || null,
            misses: misses || null,
            nextMonthFocus: nextMonthFocus || null,
          })
          .where(eq(checkins.id, existing.id));
      } else {
        await tx.insert(checkins).values({
          spaceId,
          userId: user.id,
          planYear,
          month,
          wins: wins || null,
          misses: misses || null,
          nextMonthFocus: nextMonthFocus || null,
        });
      }

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "checkin_saved",
        entity: "checkin",
        meta: { month, planYear },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not save check-in." };
  }

  revalidateCheckin(spaceId);
  return { success: "Monthly check-in saved!" };
}

export async function carryOverGoalToNextMonthAction(spaceId, goalId, planYear, fromMonth) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  if (!spaceId || !goalId) return { error: "Missing goal reference." };

  const nextMonth = Math.min(12, Math.max(1, Number(fromMonth) + 1));
  const lastDay = new Date(planYear, nextMonth, 0).getDate();
  const nextDate = `${planYear}-${String(nextMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const nextQuarter = Math.ceil(nextMonth / 3);

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(goals)
        .set({
          targetDate: nextDate,
          quarter: nextQuarter,
          updatedAt: new Date(),
        })
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)));

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "goal_carried_over",
        entity: "goal",
        meta: { goalId, nextMonth },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not carry goal over." };
  }

  revalidateCheckin(spaceId);
  return { success: "Goal moved to next month!" };
}
