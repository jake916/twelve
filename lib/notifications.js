import { and, eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";

const { notifications } = schema;

/**
 * Inserts an in-app notification for a user.
 * If dedupeKey is provided and already exists for that user, skips cleanly.
 */
export async function createNotification({
  userId,
  spaceId = null,
  type = "info",
  title,
  body,
  href = null,
  dedupeKey = null,
}) {
  if (!userId || !title || !body) return { created: false };

  try {
    const db = getAdminDb();

    if (dedupeKey) {
      const [existing] = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, userId),
            eq(notifications.dedupeKey, dedupeKey)
          )
        )
        .limit(1);
      if (existing) return { created: false, duplicate: true };
    }

    await db.insert(notifications).values({
      userId,
      spaceId,
      type,
      title,
      body,
      href,
      read: false,
      dedupeKey,
    });

    return { created: true };
  } catch (err) {
    console.error("[Twelve Notification] Failed to insert:", err);
    return { created: false, error: err?.message };
  }
}
