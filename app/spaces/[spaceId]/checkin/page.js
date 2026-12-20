import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import CheckinClient from "@/components/checkin/CheckinClient";
import { DashboardSkeleton } from "@/components/Skeletons";

export const instant = false;

const { checkins, goals, moneyGoals, contributions, profiles } = schema;

async function CheckinInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/checkin`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const data = await withUserDb(user.id, async (tx) => {
    const [checkinRows, goalRows, mgRows, contribRows] = await Promise.all([
      tx
        .select({
          id: checkins.id,
          userId: checkins.userId,
          planYear: checkins.planYear,
          month: checkins.month,
          wins: checkins.wins,
          misses: checkins.misses,
          nextMonthFocus: checkins.nextMonthFocus,
          createdAt: checkins.createdAt,
          memberName: profiles.displayName,
        })
        .from(checkins)
        .leftJoin(profiles, eq(checkins.userId, profiles.id))
        .where(
          and(
            eq(checkins.spaceId, spaceId),
            eq(checkins.planYear, space.planYear)
          )
        )
        .orderBy(desc(checkins.month)),
      tx
        .select()
        .from(goals)
        .where(
          and(eq(goals.spaceId, spaceId), eq(goals.planYear, space.planYear))
        )
        .orderBy(asc(goals.priority), asc(goals.targetDate)),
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
          id: contributions.id,
          amount: contributions.amount,
          month: contributions.month,
          goalCurrency: moneyGoals.currency,
          goalExchangeRate: moneyGoals.exchangeRate,
        })
        .from(contributions)
        .innerJoin(moneyGoals, eq(contributions.moneyGoalId, moneyGoals.id))
        .where(eq(contributions.spaceId, spaceId)),
    ]);

    return {
      checkins: checkinRows.map((c) => ({
        ...c,
        createdAt: c.createdAt ? c.createdAt.toISOString() : null,
      })),
      goals: goalRows,
      moneyGoals: mgRows,
      contributions: contribRows,
    };
  });

  return (
    <CheckinClient
      space={space}
      currentUserId={user.id}
      initialCheckins={data.checkins}
      goals={data.goals}
      moneyGoals={data.moneyGoals}
      contributions={data.contributions}
    />
  );
}

export default function CheckinPage({ params }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <CheckinInner paramsPromise={params} />
    </Suspense>
  );
}
