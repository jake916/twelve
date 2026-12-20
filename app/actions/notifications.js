"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { withUserDb, schema } from "@/db";

const { notifications, profiles } = schema;

export async function markNotificationReadAction(spaceId, notificationId) {
  const user = await getSessionUser();
  if (!user || !notificationId) return { error: "Invalid request." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(notifications)
        .set({ read: true })
        .where(
          and(
            eq(notifications.id, notificationId),
            eq(notifications.userId, user.id)
          )
        );
    });
  } catch (err) {
    return { error: err.message || "Could not update notification." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(spaceId) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(notifications)
        .set({ read: true })
        .where(eq(notifications.userId, user.id));
    });
  } catch (err) {
    return { error: err.message || "Could not clear notifications." };
  }

  revalidatePath(`/spaces/${spaceId}`, "layout");
  return { ok: true };
}

export async function updateEmailPreferencesAction(spaceId, prefs) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const clean = {
    taskReminders: Boolean(prefs?.taskReminders),
    goalDeadlines: Boolean(prefs?.goalDeadlines),
    savingsReminders: Boolean(prefs?.savingsReminders),
    checkinReminders: Boolean(prefs?.checkinReminders),
  };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(profiles)
        .set({ emailPreferences: clean })
        .where(eq(profiles.id, user.id));
    });
  } catch (err) {
    return { error: err.message || "Could not save notification preferences." };
  }

  revalidatePath(`/spaces/${spaceId}/settings`);
  return { ok: true };
}
