import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import GoalDetailClient from "@/components/goals/GoalDetailClient";
import { GoalDetailSkeleton } from "@/components/Skeletons";

export const instant = false;

const { goals, goalSteps, planItems, tasks, moneyGoals, spaceMembers, profiles } =
  schema;

async function GoalDetailInner({ paramsPromise }) {
  const { spaceId, goalId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) {
    redirect(`/auth/sign-in?next=/spaces/${spaceId}/goals/${goalId}`);
  }

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const data = await withUserDb(user.id, async (tx) => {
    const [goalRow] = await tx
      .select()
      .from(goals)
      .where(and(eq(goals.id, goalId), eq(goals.spaceId, spaceId)))
      .limit(1);

    if (!goalRow) return null;

    const [stepRows, planRows, taskRows, moneyRows, memberRows] = await Promise.all([
      tx
        .select()
        .from(goalSteps)
        .where(
          and(eq(goalSteps.goalId, goalId), eq(goalSteps.spaceId, spaceId))
        )
        .orderBy(asc(goalSteps.sortOrder)),
      tx
        .select()
        .from(planItems)
        .where(
          and(eq(planItems.goalId, goalId), eq(planItems.spaceId, spaceId))
        )
        .orderBy(asc(planItems.quarter), asc(planItems.month)),
      tx
        .select()
        .from(tasks)
        .where(and(eq(tasks.goalId, goalId), eq(tasks.spaceId, spaceId)))
        .orderBy(asc(tasks.done), asc(tasks.dueDate), asc(tasks.priority)),
      tx
        .select()
        .from(moneyGoals)
        .where(
          and(eq(moneyGoals.goalId, goalId), eq(moneyGoals.spaceId, spaceId))
        )
        .limit(1),
      tx
        .select({
          userId: spaceMembers.userId,
          role: spaceMembers.role,
          displayName: profiles.displayName,
        })
        .from(spaceMembers)
        .innerJoin(profiles, eq(spaceMembers.userId, profiles.id))
        .where(eq(spaceMembers.spaceId, spaceId)),
    ]);

    return {
      goal: goalRow,
      steps: stepRows,
      planItems: planRows,
      goalTasks: taskRows.map((t) => ({
        ...t,
        createdAt: t.createdAt ? t.createdAt.toISOString() : null,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      })),
      linkedMoneyGoal: moneyRows[0] || null,
      members: memberRows,
    };
  });

  if (!data) notFound();

  return (
    <GoalDetailClient
      space={space}
      currentUserId={user.id}
      members={data.members}
      goal={data.goal}
      steps={data.steps}
      planItems={data.planItems}
      goalTasks={data.goalTasks}
      linkedMoneyGoal={data.linkedMoneyGoal}
    />
  );
}

export default function GoalDetailPage({ params }) {
  return (
    <Suspense fallback={<GoalDetailSkeleton />}>
      <GoalDetailInner paramsPromise={params} />
    </Suspense>
  );
}
