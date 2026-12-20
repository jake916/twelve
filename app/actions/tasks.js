"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { getAdminDb, withUserDb, schema } from "@/db";
import { sendEmail, getAppUrl } from "@/lib/email/resend";
import { taskAssignedEmail } from "@/lib/email/templates";
import { createNotification } from "@/lib/notifications";

const { tasks, spaces, profiles, activityLog } = schema;

async function notifyTaskAssignee({
  spaceId,
  assignerId,
  assigneeId,
  taskTitle,
  dueDate,
}) {
  if (!assigneeId || assigneeId === assignerId) return;
  try {
    const db = getAdminDb();
    const [[assignee], [assigner], [space]] = await Promise.all([
      db
        .select({ id: profiles.id, email: profiles.email })
        .from(profiles)
        .where(eq(profiles.id, assigneeId))
        .limit(1),
      db
        .select({ displayName: profiles.displayName })
        .from(profiles)
        .where(eq(profiles.id, assignerId))
        .limit(1),
      db
        .select({ name: spaces.name })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .limit(1),
    ]);

    const assignerName = assigner?.displayName || "A teammate";
    const groupName = space?.name || "your space";
    const href = `/spaces/${spaceId}/tasks`;

    await createNotification({
      userId: assigneeId,
      spaceId,
      type: "task_assigned",
      title: `New task assigned: ${taskTitle}`,
      body: `${assignerName} assigned you a task in ${groupName}${dueDate ? ` (Due ${dueDate})` : ""}.`,
      href,
    });

    if (assignee?.email) {
      const tpl = taskAssignedEmail({
        assignerName,
        groupName,
        taskTitle,
        dueDate,
        taskUrl: `${getAppUrl()}${href}`,
      });
      await sendEmail({ to: assignee.email, subject: tpl.subject, html: tpl.html });
    }
  } catch {
    // Non-fatal
  }
}

function revalidateTasks(spaceId, goalId = null) {
  revalidatePath(`/spaces/${spaceId}/tasks`);
  revalidatePath(`/spaces/${spaceId}`);
  if (goalId) {
    revalidatePath(`/spaces/${spaceId}/goals/${goalId}`);
  }
}

export async function createTaskAction(spaceId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const title = String(payload?.title || "").trim();
  const notes = String(payload?.notes || "").trim() || null;
  const dueDate = String(payload?.dueDate || "").trim() || null;
  const priority = [1, 2, 3].includes(Number(payload?.priority))
    ? Number(payload.priority)
    : 2;
  const goalId = String(payload?.goalId || "").trim() || null;
  const assigneeId = String(payload?.assigneeId || "").trim() || null;

  if (!spaceId || !title) {
    return { error: "Task title is required." };
  }

  try {
    await withUserDb(user.id, async (tx) => {
      await tx.insert(tasks).values({
        spaceId,
        goalId,
        title,
        notes,
        dueDate,
        priority,
        done: false,
        assigneeId,
        createdBy: user.id,
      });

      await tx.insert(activityLog).values({
        spaceId,
        userId: user.id,
        action: "task_created",
        entity: "task",
        meta: { goalId, priority },
      });
    });
  } catch (err) {
    return { error: err.message || "Could not create task." };
  }

  await notifyTaskAssignee({
    spaceId,
    assignerId: user.id,
    assigneeId,
    taskTitle: title,
    dueDate,
  });

  revalidateTasks(spaceId, goalId);
  return { ok: true };
}

export async function toggleTaskDoneAction(spaceId, taskId, currentDone, goalId = null) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const nextDone = !currentDone;

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(tasks)
        .set({
          done: nextDone,
          completedAt: nextDone ? new Date() : null,
        })
        .where(and(eq(tasks.id, taskId), eq(tasks.spaceId, spaceId)));

      if (nextDone) {
        await tx.insert(activityLog).values({
          spaceId,
          userId: user.id,
          action: "task_completed",
          entity: "task",
          meta: { taskId, goalId },
        });
      }
    });
  } catch (err) {
    return { error: err.message || "Could not update task." };
  }

  revalidateTasks(spaceId, goalId);
  return { ok: true };
}

export async function updateTaskAction(spaceId, taskId, payload) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  const title = String(payload?.title || "").trim();
  if (!title) return { error: "Task title is required." };

  const updates = {
    title,
    notes: String(payload?.notes || "").trim() || null,
    dueDate: String(payload?.dueDate || "").trim() || null,
    priority: [1, 2, 3].includes(Number(payload?.priority))
      ? Number(payload.priority)
      : 2,
    goalId: String(payload?.goalId || "").trim() || null,
    assigneeId: String(payload?.assigneeId || "").trim() || null,
  };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .update(tasks)
        .set(updates)
        .where(and(eq(tasks.id, taskId), eq(tasks.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not update task." };
  }

  revalidateTasks(spaceId, updates.goalId);
  return { ok: true };
}

export async function deleteTaskAction(spaceId, taskId, goalId = null) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in first." };

  try {
    await withUserDb(user.id, async (tx) => {
      await tx
        .delete(tasks)
        .where(and(eq(tasks.id, taskId), eq(tasks.spaceId, spaceId)));
    });
  } catch (err) {
    return { error: err.message || "Could not delete task." };
  }

  revalidateTasks(spaceId, goalId);
  return { ok: true };
}
