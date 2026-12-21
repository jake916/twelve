"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const {
  financeProfile,
  aiConversations,
  aiMemories,
  spaces,
  goals,
  moneyGoals,
  tasks,
  activityLog,
} = schema;

export async function saveBusinessProfileAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };
  if (!spaceId) return { error: "Missing space." };

  const clean = {
    earnerType: String(payload?.earnerType || "").trim(),
    businessName: String(payload?.businessName || "").trim(),
    whatYouSell: String(payload?.whatYouSell || "").trim(),
    pricingModel: String(payload?.pricingModel || "").trim(),
    targetCustomers: String(payload?.targetCustomers || "").trim(),
    acquisitionChannels: String(payload?.acquisitionChannels || "").trim(),
    profitMargin: String(payload?.profitMargin || "").trim(),
    weeklyGrowthHours: String(payload?.weeklyGrowthHours || "").trim(),
    growthGoal: String(payload?.growthGoal || "").trim(),
    setupStep: Math.max(0, Math.min(8, Number(payload?.setupStep) || 0)),
    setupCompleted: Boolean(payload?.setupCompleted),
  };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .insert(financeProfile)
        .values({
          spaceId,
          businessProfile: clean,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: financeProfile.spaceId,
          set: {
            businessProfile: clean,
            updatedAt: new Date(),
          },
        });
    });
  } catch (err) {
    return { error: err.message || "Could not save business profile." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  return { ok: true, businessProfile: clean };
}

export async function renameAiConversationAction(
  spaceId,
  conversationId,
  newTitle
) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };
  const cleanTitle = String(newTitle || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!spaceId || !conversationId || !cleanTitle) {
    return { error: "Enter a conversation title." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(aiConversations)
        .set({ title: cleanTitle, updatedAt: new Date() })
        .where(
          and(
            eq(aiConversations.id, conversationId),
            eq(aiConversations.spaceId, spaceId),
            eq(aiConversations.userId, user.id)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not rename conversation." };
  }

  return { ok: true, title: cleanTitle };
}

export async function deleteAiConversationAction(spaceId, conversationId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };
  if (!spaceId || !conversationId) return { error: "Missing conversation." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(aiConversations)
        .where(
          and(
            eq(aiConversations.id, conversationId),
            eq(aiConversations.spaceId, spaceId),
            eq(aiConversations.userId, user.id)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not delete conversation." };
  }

  return { ok: true };
}

export async function addAiMemoryAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const fact = String(payload?.fact || "").trim();
  const category = ["business", "pricing", "preference", "constraint", "win"].includes(
    payload?.category
  )
    ? payload.category
    : "business";

  if (!spaceId || !fact) return { error: "Enter a memory note first." };

  let created = null;
  try {
    created = await withUserDb(user.id, async (tx) => {
      const [row] = await tx
        .insert(aiMemories)
        .values({
          spaceId,
          userId: user.id,
          category,
          fact: fact.slice(0, 240),
          source: "manual",
        })
        .returning({
          id: aiMemories.id,
          category: aiMemories.category,
          fact: aiMemories.fact,
          source: aiMemories.source,
          createdAt: aiMemories.createdAt,
        });
      return row;
    });
  } catch (err) {
    return { error: err.message || "Could not save memory." };
  }

  return {
    ok: true,
    memory: {
      ...created,
      createdAt: created.createdAt ? created.createdAt.toISOString() : null,
    },
  };
}

export async function deleteAiMemoryAction(spaceId, memoryId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };
  if (!spaceId || !memoryId) return { error: "Missing memory." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(aiMemories)
        .where(
          and(
            eq(aiMemories.id, memoryId),
            eq(aiMemories.spaceId, spaceId),
            eq(aiMemories.userId, user.id)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not delete memory." };
  }

  return { ok: true };
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeTitle(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Applies a structured AI Action Card (Create or Update a Goal Blueprint + Tasks
 * + optional Money Goal, or Create/Update a standalone Money Goal) under RLS.
 * Automatically updates an existing matching goal/moneyGoal instead of creating duplicates.
 */
export async function applyAiBlueprintAction(spaceId, actionData) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };
  if (!spaceId || !actionData || typeof actionData !== "object") {
    return { error: "Invalid action data." };
  }

  const kind = actionData.kind;
  const fallbackYear = new Date().getFullYear();

  try {
    const result = await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({
          id: spaces.id,
          planYear: spaces.planYear,
          currency: spaces.currency,
        })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found.");
      const planYear = Number(space.planYear) || fallbackYear;
      const currency = space.currency || "NGN";
      const defaultDeadline = `${planYear}-12-31`;

      if (kind === "money_goal" || kind === "update_money_goal") {
        const name = String(actionData.name || "").trim();
        const targetAmount = Math.max(0, Number(actionData.targetAmount) || 0);
        const deadline =
          String(actionData.deadline || "").trim() || defaultDeadline;
        const priority = [1, 2, 3].includes(Number(actionData.priority))
          ? Number(actionData.priority)
          : 1;

        // Try to find existing money goal by explicit ID or matching name in this space
        let existingMg = null;
        if (actionData.moneyGoalId && UUID_RE.test(String(actionData.moneyGoalId))) {
          const [byId] = await tx
            .select()
            .from(moneyGoals)
            .where(
              and(
                eq(moneyGoals.id, String(actionData.moneyGoalId)),
                eq(moneyGoals.spaceId, spaceId)
              )
            )
            .limit(1);
          existingMg = byId || null;
        }
        if (!existingMg && name) {
          const allMgs = await tx
            .select()
            .from(moneyGoals)
            .where(eq(moneyGoals.spaceId, spaceId));
          const norm = normalizeTitle(name);
          existingMg =
            allMgs.find((m) => normalizeTitle(m.name) === norm) || null;
        }

        if (existingMg) {
          const patch = {};
          if (name) patch.name = name;
          if (targetAmount > 0) patch.targetAmount = String(targetAmount);
          if (actionData.deadline) patch.deadline = deadline;
          if ([1, 2, 3].includes(Number(actionData.priority))) {
            patch.priority = priority;
          }

          await tx
            .update(moneyGoals)
            .set(patch)
            .where(eq(moneyGoals.id, existingMg.id));

          await tx.insert(activityLog).values({
            spaceId,
            userId: user.id,
            action: "ai_money_goal_updated",
            entity: "money_goal",
            meta: { moneyGoalId: existingMg.id },
          });

          return {
            kind: "money_goal",
            updated: true,
            moneyGoalId: existingMg.id,
            tasksCreated: 0,
          };
        }

        if (!name || targetAmount <= 0) {
          throw new Error("Money goal requires a name and target amount.");
        }

        const [mg] = await tx
          .insert(moneyGoals)
          .values({
            spaceId,
            goalId: null,
            name,
            targetAmount: String(targetAmount),
            savedSoFar: "0",
            deadline,
            priority,
            type: "one_off",
            currency,
            planYear,
          })
          .returning({ id: moneyGoals.id });

        await tx.insert(activityLog).values({
          spaceId,
          userId: user.id,
          action: "ai_money_goal_created",
          entity: "money_goal",
          meta: { moneyGoalId: mg.id },
        });

        return {
          kind: "money_goal",
          updated: false,
          moneyGoalId: mg.id,
          tasksCreated: 0,
        };
      }

      if (kind === "goal_blueprint" || kind === "update_goal_blueprint") {
        const title = String(actionData.title || "").trim();
        const category = String(actionData.category || "").trim();
        const priority = [1, 2, 3].includes(Number(actionData.priority))
          ? Number(actionData.priority)
          : 1;
        const targetDate = String(actionData.targetDate || "").trim();

        // Find existing goal by explicit goalId OR matching title (prevents duplicates!)
        let existingGoal = null;
        if (actionData.goalId && UUID_RE.test(String(actionData.goalId))) {
          const [byId] = await tx
            .select()
            .from(goals)
            .where(
              and(
                eq(goals.id, String(actionData.goalId)),
                eq(goals.spaceId, spaceId)
              )
            )
            .limit(1);
          existingGoal = byId || null;
        }
        if (!existingGoal && title) {
          const allGoals = await tx
            .select()
            .from(goals)
            .where(eq(goals.spaceId, spaceId));
          const norm = normalizeTitle(title);
          existingGoal =
            allGoals.find((g) => normalizeTitle(g.title) === norm) || null;
        }

        let goalId = null;
        let wasUpdated = false;
        const effectiveTargetDate =
          targetDate || existingGoal?.targetDate || defaultDeadline;
        const targetMonth = Number(effectiveTargetDate.split("-")[1]) || 12;
        const quarter = Math.min(4, Math.max(1, Math.ceil(targetMonth / 3)));

        if (existingGoal) {
          wasUpdated = true;
          goalId = existingGoal.id;
          const patch = {};
          if (title) patch.title = title;
          if (actionData.description !== undefined) {
            patch.description =
              String(actionData.description || "").trim() || null;
          }
          if (category) patch.category = category;
          if ([1, 2, 3].includes(Number(actionData.priority))) {
            patch.priority = priority;
          }
          if (targetDate) {
            patch.targetDate = targetDate;
            patch.quarter = quarter;
          }

          if (Object.keys(patch).length > 0) {
            await tx.update(goals).set(patch).where(eq(goals.id, goalId));
          }
        } else {
          if (!title) throw new Error("Goal title is required.");
          const [createdGoal] = await tx
            .insert(goals)
            .values({
              spaceId,
              title,
              description: String(actionData.description || "").trim() || null,
              category: category || "Finance",
              status: "not_started",
              priority,
              ownerUserId: user.id,
              createdBy: user.id,
              planYear,
              quarter,
              targetDate: effectiveTargetDate,
              visibility: "shared",
            })
            .returning({ id: goals.id });
          goalId = createdGoal.id;
        }

        // Handle linked Money Goal (update existing linked one, or create if requested)
        let moneyGoalId = null;
        const [linkedMg] = await tx
          .select()
          .from(moneyGoals)
          .where(
            and(eq(moneyGoals.spaceId, spaceId), eq(moneyGoals.goalId, goalId))
          )
          .limit(1);

        if (linkedMg) {
          moneyGoalId = linkedMg.id;
          const mgPatch = {};
          if (actionData.moneyGoal?.name) {
            mgPatch.name = String(actionData.moneyGoal.name).trim();
          } else if (title && wasUpdated) {
            mgPatch.name = title;
          }
          if (Number(actionData.moneyGoal?.targetAmount) > 0) {
            mgPatch.targetAmount = String(
              Math.max(0, Number(actionData.moneyGoal.targetAmount))
            );
          }
          const newMgDeadline =
            String(actionData.moneyGoal?.deadline || targetDate || "").trim();
          if (newMgDeadline) mgPatch.deadline = newMgDeadline;
          if ([1, 2, 3].includes(Number(actionData.priority))) {
            mgPatch.priority = priority;
          }
          if (Object.keys(mgPatch).length > 0) {
            await tx
              .update(moneyGoals)
              .set(mgPatch)
              .where(eq(moneyGoals.id, linkedMg.id));
          }
        } else if (
          actionData.moneyGoal &&
          Number(actionData.moneyGoal.targetAmount) > 0
        ) {
          const mgName =
            String(actionData.moneyGoal.name || title || existingGoal?.title || "").trim() ||
            "Money Goal";
          const mgTarget = Math.max(
            0,
            Number(actionData.moneyGoal.targetAmount) || 0
          );
          const mgDeadline =
            String(actionData.moneyGoal.deadline || effectiveTargetDate).trim() ||
            effectiveTargetDate;

          const [mg] = await tx
            .insert(moneyGoals)
            .values({
              spaceId,
              goalId,
              name: mgName,
              targetAmount: String(mgTarget),
              savedSoFar: "0",
              deadline: mgDeadline,
              priority,
              type: "one_off",
              currency,
              planYear,
            })
            .returning({ id: moneyGoals.id });
          moneyGoalId = mg.id;
        }

        // Handle tasks: if updating with replaceTasks, replace open tasks; otherwise upsert by title
        let tasksCreated = 0;
        if (Array.isArray(actionData.tasks) && actionData.tasks.length > 0) {
          if (wasUpdated && actionData.replaceTasks) {
            await tx
              .delete(tasks)
              .where(
                and(
                  eq(tasks.spaceId, spaceId),
                  eq(tasks.goalId, goalId),
                  eq(tasks.done, false)
                )
              );
          }

          const existingTasks = wasUpdated
            ? await tx
                .select()
                .from(tasks)
                .where(and(eq(tasks.spaceId, spaceId), eq(tasks.goalId, goalId)))
            : [];

          for (const t of actionData.tasks.slice(0, 12)) {
            const tTitle = String(t?.title || "").trim();
            if (!tTitle) continue;
            const tDue = String(t?.dueDate || "").trim() || null;
            const tPrio = [1, 2, 3].includes(Number(t?.priority))
              ? Number(t.priority)
              : 2;

            const match = existingTasks.find(
              (et) => normalizeTitle(et.title) === normalizeTitle(tTitle)
            );
            if (match) {
              await tx
                .update(tasks)
                .set({ dueDate: tDue, priority: tPrio })
                .where(eq(tasks.id, match.id));
            } else {
              await tx.insert(tasks).values({
                spaceId,
                goalId,
                title: tTitle,
                dueDate: tDue,
                priority: tPrio,
                done: false,
                createdBy: user.id,
              });
              tasksCreated += 1;
            }
          }
        }

        await tx.insert(activityLog).values({
          spaceId,
          userId: user.id,
          action: wasUpdated ? "ai_blueprint_updated" : "ai_blueprint_applied",
          entity: "goal",
          meta: { goalId, moneyGoalId, tasksCreated },
        });

        return {
          kind: "goal_blueprint",
          updated: wasUpdated,
          goalId,
          moneyGoalId,
          tasksCreated,
        };
      }

      throw new Error("Unsupported action type.");
    });

    revalidatePath(`/spaces/${spaceId}`, "layout");
    revalidatePath(`/spaces/${spaceId}/goals`);
    revalidatePath(`/spaces/${spaceId}/money`);
    revalidatePath(`/spaces/${spaceId}/tasks`);
    revalidatePath(`/spaces/${spaceId}/plan`);

    return { ok: true, ...result };
  } catch (err) {
    return { error: err.message || "Could not apply blueprint to Twelve." };
  }
}
