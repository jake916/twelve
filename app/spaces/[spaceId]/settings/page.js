import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import SettingsClient from "@/components/settings/SettingsClient";
import { DashboardSkeleton } from "@/components/Skeletons";

export const instant = false;

const { spaceMembers, goals, moneyGoals } = schema;

async function SettingsInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/settings`);

  const { profile, spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const data = await withUserDb(user.id, async (tx) => {
    const [memberRows, openGoals, spaceMoneyGoals] = await Promise.all([
      tx
        .select({ role: spaceMembers.role })
        .from(spaceMembers)
        .where(
          and(
            eq(spaceMembers.spaceId, spaceId),
            eq(spaceMembers.userId, user.id)
          )
        )
        .limit(1),
      tx
        .select({ id: goals.id })
        .from(goals)
        .where(
          and(
            eq(goals.spaceId, spaceId),
            eq(goals.planYear, space.planYear),
            ne(goals.status, "done")
          )
        ),
      tx
        .select({
          id: moneyGoals.id,
          type: moneyGoals.type,
          targetAmount: moneyGoals.targetAmount,
          savedSoFar: moneyGoals.savedSoFar,
        })
        .from(moneyGoals)
        .where(
          and(
            eq(moneyGoals.spaceId, spaceId),
            eq(moneyGoals.planYear, space.planYear)
          )
        ),
    ]);

    const carryableMoneyGoals = spaceMoneyGoals.filter(
      (mg) =>
        mg.type === "recurring" ||
        Number(mg.savedSoFar || 0) < Number(mg.targetAmount || 0)
    );

    return {
      userRole: memberRows[0]?.role || "owner",
      unfinishedGoalsCount: openGoals.length,
      carryableMoneyGoalsCount: carryableMoneyGoals.length,
    };
  });

  return (
    <SettingsClient
      space={space}
      profile={profile}
      userRole={data.userRole}
      unfinishedGoalsCount={data.unfinishedGoalsCount}
      carryableMoneyGoalsCount={data.carryableMoneyGoalsCount}
    />
  );
}

export default function SettingsPage({ params }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <SettingsInner paramsPromise={params} />
    </Suspense>
  );
}
