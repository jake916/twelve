import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import ContributionsClient from "@/components/money/ContributionsClient";
import { GoalsListSkeleton } from "@/components/Skeletons";

export const instant = false;

const { contributions, moneyGoals, spaceMembers, profiles } = schema;

async function ContributionsInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/contributions`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");
  if (space.type !== "group") redirect(`/spaces/${spaceId}/money`);

  const data = await withUserDb(user.id, async (tx) => {
    const [contribRows, mgRows, memRows] = await Promise.all([
      tx
        .select({
          id: contributions.id,
          moneyGoalId: contributions.moneyGoalId,
          userId: contributions.userId,
          amount: contributions.amount,
          month: contributions.month,
          note: contributions.note,
          createdAt: contributions.createdAt,
          goalName: moneyGoals.name,
          goalCurrency: moneyGoals.currency,
          goalExchangeRate: moneyGoals.exchangeRate,
          memberName: profiles.displayName,
        })
        .from(contributions)
        .innerJoin(moneyGoals, eq(contributions.moneyGoalId, moneyGoals.id))
        .leftJoin(profiles, eq(contributions.userId, profiles.id))
        .where(eq(contributions.spaceId, spaceId))
        .orderBy(desc(contributions.createdAt)),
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
        .select({
          userId: spaceMembers.userId,
          displayName: profiles.displayName,
        })
        .from(spaceMembers)
        .innerJoin(profiles, eq(spaceMembers.userId, profiles.id))
        .where(eq(spaceMembers.spaceId, spaceId)),
    ]);

    return {
      contributions: contribRows.map((r) => ({
        ...r,
        createdAt: r.createdAt ? r.createdAt.toISOString() : null,
      })),
      moneyGoals: mgRows,
      members: memRows,
    };
  });

  return (
    <ContributionsClient
      space={space}
      initialContributions={data.contributions}
      moneyGoals={data.moneyGoals}
      members={data.members}
    />
  );
}

export default function ContributionsPage({ params }) {
  return (
    <Suspense fallback={<GoalsListSkeleton />}>
      <ContributionsInner paramsPromise={params} />
    </Suspense>
  );
}
