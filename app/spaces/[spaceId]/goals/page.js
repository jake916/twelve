import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import GoalsClient from "@/components/goals/GoalsClient";
import { GoalsListSkeleton } from "@/components/Skeletons";

export const instant = false;

const { goals, goalSteps, moneyGoals, spaceMembers, profiles } = schema;

async function GoalsPageInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/goals`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const { goalRows, stepRows, moneyRows, memberRows } = await withUserDb(
    user.id,
    async (tx) => {
      const [gRows, sRows, mRows, memRows] = await Promise.all([
        tx
          .select()
          .from(goals)
          .where(
            and(eq(goals.spaceId, spaceId), eq(goals.planYear, space.planYear))
          )
          .orderBy(asc(goals.priority), desc(goals.createdAt)),
        tx
          .select()
          .from(goalSteps)
          .where(eq(goalSteps.spaceId, spaceId))
          .orderBy(asc(goalSteps.sortOrder)),
        tx
          .select()
          .from(moneyGoals)
          .where(
            and(
              eq(moneyGoals.spaceId, spaceId),
              eq(moneyGoals.planYear, space.planYear)
            )
          ),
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
        goalRows: gRows,
        stepRows: sRows,
        moneyRows: mRows,
        memberRows: memRows,
      };
    }
  );

  const stepsByGoal = {};
  for (const s of stepRows) {
    if (!stepsByGoal[s.goalId]) stepsByGoal[s.goalId] = [];
    stepsByGoal[s.goalId].push(s);
  }

  const moneyGoalsByGoal = {};
  for (const mg of moneyRows) {
    if (mg.goalId) {
      moneyGoalsByGoal[mg.goalId] = mg;
    }
  }

  return (
    <GoalsClient
      space={space}
      currentUserId={user.id}
      members={memberRows}
      initialGoals={goalRows}
      stepsByGoal={stepsByGoal}
      moneyGoalsByGoal={moneyGoalsByGoal}
    />
  );
}

export default function GoalsPage({ params }) {
  return (
    <Suspense fallback={<GoalsListSkeleton />}>
      <GoalsPageInner paramsPromise={params} />
    </Suspense>
  );
}
