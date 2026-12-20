import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import TasksClient from "@/components/tasks/TasksClient";
import { GoalsListSkeleton } from "@/components/Skeletons";

export const instant = false;

const { tasks, goals, spaceMembers, profiles } = schema;

async function TasksInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/tasks`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const data = await withUserDb(user.id, async (tx) => {
    const [taskRows, goalRows, memberRows] = await Promise.all([
      tx
        .select()
        .from(tasks)
        .where(eq(tasks.spaceId, spaceId))
        .orderBy(asc(tasks.done), asc(tasks.dueDate), asc(tasks.priority), desc(tasks.createdAt)),
      tx
        .select({ id: goals.id, title: goals.title })
        .from(goals)
        .where(
          and(eq(goals.spaceId, spaceId), eq(goals.planYear, space.planYear))
        )
        .orderBy(asc(goals.priority)),
      tx
        .select({
          userId: spaceMembers.userId,
          displayName: profiles.displayName,
        })
        .from(spaceMembers)
        .innerJoin(profiles, eq(spaceMembers.userId, profiles.id))
        .where(eq(spaceMembers.spaceId, spaceId)),
    ]);

    return {
      tasks: taskRows.map((t) => ({
        ...t,
        createdAt: t.createdAt ? t.createdAt.toISOString() : null,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      })),
      goals: goalRows,
      members: memberRows,
    };
  });

  return (
    <TasksClient
      space={space}
      initialTasks={data.tasks}
      goals={data.goals}
      members={data.members}
    />
  );
}

export default function TasksPage({ params }) {
  return (
    <Suspense fallback={<GoalsListSkeleton />}>
      <TasksInner paramsPromise={params} />
    </Suspense>
  );
}
