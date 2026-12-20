import { Suspense } from "react";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { withUserDb, schema } from "@/db";
import YearPlanClient from "@/components/plan/YearPlanClient";
import { YearPlanSkeleton } from "@/components/Skeletons";

export const instant = false;

const { planItems, goals } = schema;

async function YearPlanInner({ paramsPromise }) {
  const { spaceId } = await paramsPromise;
  const user = await getSessionUser();
  if (!user) redirect(`/auth/sign-in?next=/spaces/${spaceId}/plan`);

  const { spaces } = await ensureProfileAndPersonalSpace(user);
  const space = spaces.find((s) => s.id === spaceId);
  if (!space) redirect("/");

  const { items, spaceGoals } = await withUserDb(user.id, async (tx) => {
    const [pRows, gRows] = await Promise.all([
      tx
        .select()
        .from(planItems)
        .where(
          and(
            eq(planItems.spaceId, spaceId),
            eq(planItems.planYear, space.planYear)
          )
        )
        .orderBy(asc(planItems.sortOrder), asc(planItems.createdAt)),
      tx
        .select({
          id: goals.id,
          title: goals.title,
          category: goals.category,
          status: goals.status,
          targetDate: goals.targetDate,
        })
        .from(goals)
        .where(
          and(eq(goals.spaceId, spaceId), eq(goals.planYear, space.planYear))
        )
        .orderBy(asc(goals.priority)),
    ]);

    return { items: pRows, spaceGoals: gRows };
  });

  const goalsByMonth = {};
  for (const g of spaceGoals) {
    if (g.targetDate) {
      const m = Number(String(g.targetDate).split("-")[1]);
      if (m >= 1 && m <= 12) {
        if (!goalsByMonth[m]) goalsByMonth[m] = [];
        goalsByMonth[m].push(g);
      }
    }
  }

  return (
    <YearPlanClient
      space={space}
      initialItems={items}
      goals={spaceGoals}
      goalsByMonth={goalsByMonth}
    />
  );
}

export default function YearPlanPage({ params }) {
  return (
    <Suspense fallback={<YearPlanSkeleton />}>
      <YearPlanInner paramsPromise={params} />
    </Suspense>
  );
}
