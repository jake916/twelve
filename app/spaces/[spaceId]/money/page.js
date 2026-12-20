import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import MoneyPlannerClient from "@/components/money/MoneyPlannerClient";
import { GoalsListSkeleton } from "@/components/Skeletons";

export const instant = false;

const { moneyGoals, financeProfile, goals, spaceMembers, profiles } = schema;

async function MoneyPlannerInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/money`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const data = await withUserDb(user.id, async (tx) => {
    const [mgRows, fpRows, gRows, memRows] = await Promise.all([
      tx
        .select()
        .from(moneyGoals)
        .where(
          and(
            eq(moneyGoals.spaceId, spaceId),
            eq(moneyGoals.planYear, space.planYear)
          )
        )
        .orderBy(asc(moneyGoals.priority), asc(moneyGoals.deadline)),
      tx
        .select()
        .from(financeProfile)
        .where(eq(financeProfile.spaceId, spaceId))
        .limit(1),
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
      moneyGoals: mgRows,
      financeProfile: fpRows[0] || {
        monthlyIncome: "0",
        monthlyFixedExpenses: "0",
      },
      goals: gRows,
      members: memRows,
    };
  });

  return (
    <MoneyPlannerClient
      space={space}
      financeProfile={data.financeProfile}
      initialMoneyGoals={data.moneyGoals}
      goals={data.goals}
      members={data.members}
    />
  );
}

export default function MoneyPlannerPage({ params }) {
  return (
    <Suspense fallback={<GoalsListSkeleton />}>
      <MoneyPlannerInner paramsPromise={params} />
    </Suspense>
  );
}
