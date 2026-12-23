"use server";

import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { profiles } = schema;

const VALID_TOURS = new Set([
  "dashboard",
  "goals",
  "tasks",
  "plan",
  "money",
  "contributions",
  "checkin",
  "settings",
]);

/**
 * Marks a page onboarding walkthrough as completed for the signed-in user
 * so it never appears again on any device.
 */
export async function completePageTourAction(tourKey) {
  const user = await getSessionUser();
  if (!user) return { error: "Unauthorized" };
  const key = String(tourKey || "").trim();
  if (!VALID_TOURS.has(key)) return { error: "Invalid tour key" };

  try {
    const updated = await withUserDb(user.id, async (tx) => {
      const [row] = await tx
        .select({ completedTours: profiles.completedTours })
        .from(profiles)
        .where(eq(profiles.id, user.id))
        .limit(1);

      const existing = Array.isArray(row?.completedTours)
        ? row.completedTours
        : [];
      if (existing.includes(key)) return existing;

      const next = [...existing, key];
      await tx
        .update(profiles)
        .set({ completedTours: next })
        .where(eq(profiles.id, user.id));

      return next;
    });

    return { ok: true, completedTours: updated };
  } catch (err) {
    return { error: err.message || "Could not save tour progress." };
  }
}

/**
 * Resets all completed onboarding tours so a user can replay guides if desired.
 */
export async function resetAllToursAction() {
  const user = await getSessionUser();
  if (!user) return { error: "Unauthorized" };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(profiles)
        .set({ completedTours: [] })
        .where(eq(profiles.id, user.id));
    });
    return { ok: true };
  } catch (err) {
    return { error: err.message || "Could not reset tours." };
  }
}
