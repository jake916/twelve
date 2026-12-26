import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { getAdminDb, withUserDb, schema } from "@/db";
import SettingsClient from "@/components/settings/SettingsClient";
import { DashboardSkeleton } from "@/components/Skeletons";

export const instant = false;

const { spaceMembers, goals, moneyGoals, paymentTransactions } = schema;

async function SettingsInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/settings`);

  const { profile, spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const [data, txRows] = await Promise.all([
    withUserDb(user.id, async (tx) => {
      const [memberRows, openGoals, spaceMoneyGoals] = await Promise.all([
        tx
          .select({
            userId: spaceMembers.userId,
            role: spaceMembers.role,
            paidUntil: spaceMembers.paidUntil,
          })
          .from(spaceMembers)
          .where(eq(spaceMembers.spaceId, spaceId)),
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

      const myMember = memberRows.find((m) => m.userId === user.id);

      const carryableMoneyGoals = spaceMoneyGoals.filter(
        (mg) =>
          mg.type === "recurring" ||
          Number(mg.savedSoFar || 0) < Number(mg.targetAmount || 0)
      );

      return {
        userRole: myMember?.role || "owner",
        memberCount: memberRows.length,
        myPaidUntil: myMember?.paidUntil
          ? myMember.paidUntil.toISOString()
          : null,
        unfinishedGoalsCount: openGoals.length,
        carryableMoneyGoalsCount: carryableMoneyGoals.length,
      };
    }),
    getAdminDb()
      .select({
        id: paymentTransactions.id,
        txRef: paymentTransactions.txRef,
        kind: paymentTransactions.kind,
        amountNgn: paymentTransactions.amountNgn,
        status: paymentTransactions.status,
        provider: paymentTransactions.provider,
        meta: paymentTransactions.meta,
        createdAt: paymentTransactions.createdAt,
      })
      .from(paymentTransactions)
      .where(eq(paymentTransactions.userId, user.id))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(20),
  ]);

  const transactions = txRows.map((t) => ({
    ...t,
    createdAt: t.createdAt ? t.createdAt.toISOString() : null,
  }));

  return (
    <SettingsClient
      space={{
        ...space,
        billingExpiresAt: space.billingExpiresAt
          ? new Date(space.billingExpiresAt).toISOString()
          : null,
      }}
      profile={profile}
      userRole={data.userRole}
      memberCount={data.memberCount}
      myPaidUntil={data.myPaidUntil}
      transactions={transactions}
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
