"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";
import {
  completeOnboarding,
  createGroupSpace,
  ensureProfileAndPersonalSpace,
} from "@/lib/spaces";

const { spaces, spaceMembers, profiles, goals, moneyGoals, activityLog } =
  schema;

export async function completeOnboardingAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in");
  }

  const displayName = String(formData.get("displayName") || "").trim();
  const currency = String(formData.get("currency") || "NGN");
  const planYear = Number(formData.get("planYear")) || new Date().getFullYear();
  const mode = String(formData.get("mode") || "personal");
  const groupName = String(formData.get("groupName") || "").trim();

  if (!displayName) {
    return { error: "Please enter your name." };
  }
  if (mode === "group" && !groupName) {
    return { error: "Please enter a name for your group space." };
  }

  const { personalSpace } = await ensureProfileAndPersonalSpace(user);
  const { createdGroup } = await completeOnboarding(user.id, {
    displayName,
    currency,
    planYear,
    createGroup: mode === "group",
    groupName,
  });

  const targetSpaceId = createdGroup ? createdGroup.id : personalSpace.id;
  revalidatePath("/");
  redirect(`/spaces/${targetSpaceId}`);
}

export async function createGroupSpaceAction(_prevState, formData) {
  const user = await getSessionUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const name = String(formData.get("name") || "").trim();
  const currency = String(formData.get("currency") || "NGN");
  const planYear = Number(formData.get("planYear")) || new Date().getFullYear();

  if (!name) {
    return { error: "Group name is required." };
  }

  let created;
  try {
    created = await createGroupSpace(user.id, { name, planYear, currency });
  } catch (err) {
    return { error: err.message || "Could not create group." };
  }

  revalidatePath("/");
  redirect(`/spaces/${created.id}`);
}

function shiftDateOneYear(dateStr) {
  if (!dateStr) return null;
  const parts = String(dateStr).split("-").map(Number);
  if (parts.length < 3) return dateStr;
  const [y, m, d] = parts;
  const maxDay = new Date(y + 1, m, 0).getDate();
  return `${y + 1}-${String(m).padStart(2, "0")}-${String(Math.min(d, maxDay)).padStart(2, "0")}`;
}

export async function updateSpaceSettingsAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const name = String(payload?.name || "").trim();
  const currency = String(payload?.currency || "NGN").trim();
  const planYear = Number(payload?.planYear);

  if (!spaceId || !name) return { error: "Space name is required." };
  if (!planYear || planYear < 2020 || planYear > 2050) {
    return { error: "Please select a valid plan year." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select({ id: spaces.id, type: spaces.type })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found.");

      if (space.type === "group") {
        const [mem] = await tx
          .select({ role: spaceMembers.role })
          .from(spaceMembers)
          .where(
            and(
              eq(spaceMembers.spaceId, spaceId),
              eq(spaceMembers.userId, user.id)
            )
          )
          .limit(1);
        if (!mem || (mem.role !== "owner" && mem.role !== "admin")) {
          throw new Error("Only the group owner or an admin can edit settings.");
        }
      }

      await tx
        .update(spaces)
        .set({ name, currency, planYear })
        .where(eq(spaces.id, spaceId));

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "space_updated",
        entity: "space",
        meta: { currency, planYear },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not update space settings." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  revalidatePath("/");
  return { ok: true };
}

export async function updateProfileSettingsAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const displayName = String(payload?.displayName || "").trim();
  const phoneNumber = String(payload?.phoneNumber || "").trim() || null;
  const currency = String(payload?.currency || "NGN").trim();

  if (!displayName) return { error: "Full name is required." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(profiles)
        .set({ displayName, phoneNumber, currency })
        .where(eq(profiles.id, user.id));
    });
  } catch (err) {
    return { error: err.message || "Could not update profile." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  return { ok: true };
}

export async function rolloverPlanYearAction(spaceId, options = {}) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const carryUnfinishedGoals = Boolean(options.carryUnfinishedGoals);
  const carryUnfinishedMoneyGoals = Boolean(options.carryUnfinishedMoneyGoals);

  let nextYear = new Date().getFullYear() + 1;
  let copiedGoals = 0;
  let copiedMoneyGoals = 0;

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select()
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found.");

      if (space.type === "group") {
        const [mem] = await tx
          .select({ role: spaceMembers.role })
          .from(spaceMembers)
          .where(
            and(
              eq(spaceMembers.spaceId, spaceId),
              eq(spaceMembers.userId, user.id)
            )
          )
          .limit(1);
        if (!mem || (mem.role !== "owner" && mem.role !== "admin")) {
          throw new Error("Only the group owner or an admin can roll over the year.");
        }
      }

      const oldYear = Number(space.planYear);
      nextYear = oldYear + 1;

      if (carryUnfinishedGoals) {
        const openGoals = await tx
          .select()
          .from(goals)
          .where(
            and(
              eq(goals.spaceId, spaceId),
              eq(goals.planYear, oldYear),
              ne(goals.status, "done")
            )
          );

        for (const g of openGoals) {
          await tx.insert(goals).values({
            spaceId,
            title: g.title,
            description: g.description,
            category: g.category,
            status: g.status === "paused" ? "not_started" : g.status,
            priority: g.priority,
            ownerId: g.ownerId,
            planYear: nextYear,
            quarter: g.quarter,
            targetDate: shiftDateOneYear(g.targetDate),
          });
          copiedGoals += 1;
        }
      }

      if (carryUnfinishedMoneyGoals) {
        const currentMgs = await tx
          .select()
          .from(moneyGoals)
          .where(
            and(
              eq(moneyGoals.spaceId, spaceId),
              eq(moneyGoals.planYear, oldYear)
            )
          );

        for (const mg of currentMgs) {
          const isRecurring = mg.type === "recurring";
          const isUnfinished =
            Number(mg.savedSoFar || 0) < Number(mg.targetAmount || 0);
          if (!isRecurring && !isUnfinished) continue;

          await tx.insert(moneyGoals).values({
            spaceId,
            goalId: null,
            name: mg.name,
            targetAmount: mg.targetAmount,
            savedSoFar: isRecurring ? "0" : mg.savedSoFar,
            deadline: shiftDateOneYear(mg.deadline),
            priority: mg.priority,
            type: mg.type,
            recurrence: mg.recurrence,
            currency: mg.currency,
            exchangeRate: mg.exchangeRate,
            splitMode: mg.splitMode,
            splitConfig: mg.splitConfig,
            planYear: nextYear,
          });
          copiedMoneyGoals += 1;
        }
      }

      await tx
        .update(spaces)
        .set({ planYear: nextYear })
        .where(eq(spaces.id, spaceId));

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "year_rollover",
        entity: "space",
        meta: { fromYear: oldYear, toYear: nextYear, copiedGoals, copiedMoneyGoals },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not complete year rollover." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  revalidatePath("/");
  return { ok: true, nextYear, copiedGoals, copiedMoneyGoals };
}

export async function deleteGroupSpaceAction(spaceId, confirmName) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  if (!spaceId) return { error: "Missing space." };

  try {
    await withUserDb(user.id, async (tx) => {
      const [space] = await tx
        .select()
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1);

      if (!space) throw new Error("Space not found.");
      if (space.type !== "group") {
        throw new Error("Personal spaces cannot be deleted.");
      }

      const [mem] = await tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1);

      if (!mem || mem.role !== "owner") {
        throw new Error("Only the group owner can delete this space.");
      }

      if (
        String(confirmName || "").trim().toLowerCase() !==
        space.name.trim().toLowerCase()
      ) {
        throw new Error("Group name did not match.");
      }

      await tx.delete(spaces).where(eq(spaces.id, spaceId));
    });
  } catch (err) {
    return { error: err.message || "Could not delete group space." };
  }

  revalidatePath("/");
  redirect("/");
}
