"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { goals, goalSteps, planItems, activityLog, spaces } = schema;

function revalidateSpace(spaceId, goalId = null) {
  revalidatePath(`/spaces/${spaceId}/goals`);
  if (goalId) {
    revalidatePath(`/spaces/${spaceId}/goals/${goalId}`);
  }
  revalidatePath(`/spaces/${spaceId}`);
  revalidatePath(`/spaces/${spaceId}/plan`);
}

export async function createGoalAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const category = String(formData.get("category") || "General");
  const ownerRaw = String(formData.get("ownerUserId") || "").trim();
  const ownerUserId =
    ownerRaw === "" || ownerRaw === "shared" ? null : ownerRaw;
  const visibilityRaw = String(formData.get("visibility") || "shared");
  const visibility = visibilityRaw === "private" ? "private" : "shared";
  const targetDate = String(formData.get("targetDate") || "").trim() || null;
  const priority = Math.min(
    3,
    Math.max(1, Number(formData.get("priority")) || 2)
  );

  if (!spaceId || !title) {
    return { error: "Goal title is required." };
  }
  if (!targetDate) {
    return { error: "Target date is required." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ planYear: spaces.planYear })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found or access denied.");

      const [created] = await tx
        .insert(goals)
        .values({
          spaceId,
          title,
          description,
          category,
          ownerUserId: visibility === "private" ? user.id : ownerUserId,
          visibility,
          targetDate,
          status: "not_started",
          priority,
          planYear: space.planYear,
          createdBy: user.id,
        })
        .returning();

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "goal_created",
        entity: "goal",
        meta: { goalId: created.id },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not create goal." };
  }

  revalidateSpace(spaceId);
  return { success: "Goal added!" };
}

export async function updateGoalAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const spaceId = String(formData.get("spaceId") || "");
  const goalId = String(formData.get("goalId") || "");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const category = String(formData.get("category") || "General");
  const ownerRaw = String(formData.get("ownerUserId") || "").trim();
  const ownerUserId =
    ownerRaw === "" || ownerRaw === "shared" ? null : ownerRaw;
  const visibilityRaw = String(formData.get("visibility") || "shared");
  const visibility = visibilityRaw === "private" ? "private" : "shared";
  const targetDate = String(formData.get("targetDate") || "").trim() || null;
  const status = String(formData.get("status") || "not_started");
  const priority = Math.min(
    3,
    Math.max(1, Number(formData.get("priority")) || 2)
  );

  if (!spaceId || !goalId || !title) {
    return { error: "Goal title is required." };
  }
  if (!targetDate) {
    return { error: "Target date is required." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(goals)
        .set({
          title,
          description,
          category,
          ownerUserId: visibility === "private" ? user.id : ownerUserId,
          visibility,
          targetDate,
          status,
          priority,
          completedAt: status === "done" ? new Date() : null,
        })
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not update goal." };
  }

  revalidateSpace(spaceId, goalId);
  return { success: "Goal updated!" };
}

export async function toggleGoalCompleteAction(spaceId, goalId, currentStatus) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const nextStatus = currentStatus === "done" ? "in_progress" : "done";

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(goals)
        .set({
          status: nextStatus,
          completedAt: nextStatus === "done" ? new Date() : null,
        })
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)));

      if (nextStatus === "done") {
        await tx.insert(activityLog).values({
          spaceId,
          userId: user.id,
          action: "goal_completed",
          entity: "goal",
          meta: { goalId },
        });
      }
    });
  } catch (err) {
    return { error: err.message || "Could not update goal status." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true, status: nextStatus };
}

export async function deleteGoalAction(spaceId, goalId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(goals)
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not delete goal." };
  }

  revalidateSpace(spaceId);
  return { ok: true };
}

export async function addGoalStepAction(spaceId, goalId, title, dueMonth) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return { error: "Step title is required." };

  const monthNum = dueMonth
    ? Math.min(12, Math.max(1, Number(dueMonth)))
    : null;

  try {
    await withUserDb(user.id, async (tx) => {
      const existing = await tx
        .select({ id: goalSteps.id })
        .from(goalSteps)
        .where(eq(goalSteps.goalId, goalId));

      await tx.insert(goalSteps).values({
        spaceId,
        goalId,
        title: cleanTitle,
        done: false,
        dueMonth: monthNum,
        sortOrder: existing.length,
      });

      await tx
        .update(goals)
        .set({ status: "in_progress" })
        .where(
          and(
            eq(goals.id, goalId),
            eq(goals.spaceId, spaceId),
            eq(goals.status, "not_started")
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not add step." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function toggleGoalStepAction(
  spaceId,
  stepId,
  currentDone,
  goalId = null
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(goalSteps)
        .set({ done: !currentDone })
        .where(and(eq(goalSteps.id, stepId), eq(goalSteps.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not toggle step." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function deleteGoalStepAction(spaceId, stepId, goalId = null) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(goalSteps)
        .where(and(eq(goalSteps.id, stepId), eq(goalSteps.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not delete step." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function breakGoalIntoQuartersAction(spaceId, goalId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [goal] = await tx
        .select()
        .from(goals)
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)))
        .limit(1);

      if (!goal) throw new Error("Goal not found.");

      const existingQuarters = await tx
        .select({ id: planItems.id })
        .from(planItems)
        .where(
          and(
            eq(planItems.goalId, goalId),
            eq(planItems.spaceId, spaceId),
            eq(planItems.level, "quarter")
          )
        )
        .limit(1);

      if (existingQuarters.length > 0) {
        throw new Error("This goal is already broken into Q1–Q4.");
      }

      const drafts = [
        { quarter: 1, title: `Q1: Kick off — ${goal.title}` },
        { quarter: 2, title: `Q2: Build momentum — ${goal.title}` },
        { quarter: 3, title: `Q3: Mid-year push — ${goal.title}` },
        { quarter: 4, title: `Q4: Complete — ${goal.title}` },
      ];

      await tx.insert(planItems).values(
        drafts.map((d, idx) => ({
          spaceId,
          goalId: goal.id,
          title: d.title,
          level: "quarter",
          quarter: d.quarter,
          planYear: goal.planYear,
          done: false,
          sortOrder: idx,
        }))
      );
    });
  } catch (err) {
    return { error: err.message || "Could not generate quarterly plan." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function unbreakGoalQuartersAction(spaceId, goalId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(planItems)
        .where(
          and(eq(planItems.goalId, goalId), eq(planItems.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not remove quarterly breakdown." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function addGoalPlanItemAction(
  spaceId,
  goalId,
  title,
  quarterOrMonth
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return { error: "Milestone title is required." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [goal] = await tx
        .select({ planYear: goals.planYear })
        .from(goals)
        .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)))
        .limit(1);

      if (!goal) throw new Error("Goal not found.");

      const str = String(quarterOrMonth || "Q1");
      const isQuarter = str.startsWith("Q");
      const num = Number(str.replace(/\D/g, "")) || 1;

      await tx.insert(planItems).values({
        spaceId,
        goalId,
        title: cleanTitle,
        level: isQuarter ? "quarter" : "month",
        quarter: isQuarter ? Math.min(4, Math.max(1, num)) : Math.ceil(num / 3),
        month: isQuarter ? null : Math.min(12, Math.max(1, num)),
        planYear: goal.planYear,
        done: false,
      });
    });
  } catch (err) {
    return { error: err.message || "Could not add milestone." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function updateGoalPlanItemAction(
  spaceId,
  goalId,
  planItemId,
  title
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return { error: "Milestone title cannot be empty." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(planItems)
        .set({ title: cleanTitle })
        .where(
          and(eq(planItems.id, planItemId), eq(planItems.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not rename milestone." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function deleteGoalPlanItemAction(spaceId, goalId, planItemId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(planItems)
        .where(
          and(eq(planItems.id, planItemId), eq(planItems.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not delete milestone." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}

export async function toggleGoalPlanItemAction(
  spaceId,
  goalId,
  planItemId,
  currentDone
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(planItems)
        .set({ done: !currentDone })
        .where(
          and(eq(planItems.id, planItemId), eq(planItems.spaceId, spaceId))
        );
    });
  } catch (err) {
    return { error: err.message || "Could not update plan item." };
  }

  revalidateSpace(spaceId, goalId);
  return { ok: true };
}
