import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { getAdminDb } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { hasCapability, maskEmailForRole } from "@/lib/admin/permissions";
import GroupsAdminClient from "@/components/admin/GroupsAdminClient";
import { TablePageSkeleton } from "@/components/Skeletons";

export const instant = false;

async function GroupsAdminInner() {
  const admin = await requireAdmin("VIEW_USERS_GROUPS", "/admin/groups");
  const db = getAdminDb();

  // Privacy-safe counts & metadata ONLY — zero goal titles or money amounts
  const res = await db.execute(sql`
    SELECT
      s.id,
      s.name,
      s.currency,
      s.plan_year,
      s.space_status,
      s.status_reason,
      s.created_at,
      p.display_name AS owner_name,
      p.email AS owner_email,
      (SELECT count(*)::int FROM public.space_members sm WHERE sm.space_id = s.id) AS members_count,
      (SELECT count(*)::int FROM public.goals g WHERE g.space_id = s.id) AS goals_count,
      (SELECT count(*)::int FROM public.money_goals mg WHERE mg.space_id = s.id) AS money_goals_count
    FROM public.spaces s
    LEFT JOIN public.profiles p ON p.id = s.owner_id
    WHERE s.type = 'group'
    ORDER BY s.created_at DESC
    LIMIT 200
  `);

  const groups = (res.rows || []).map((r) => ({
    id: r.id,
    name: r.name,
    currency: r.currency,
    planYear: r.plan_year,
    spaceStatus: r.space_status || "active",
    statusReason: r.status_reason || null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
    ownerName: r.owner_name || "—",
    ownerEmail: maskEmailForRole(r.owner_email, admin.role),
    membersCount: Number(r.members_count) || 0,
    goalsCount: Number(r.goals_count) || 0,
    moneyGoalsCount: Number(r.money_goals_count) || 0,
  }));

  return (
    <GroupsAdminClient
      groups={groups}
      canManage={hasCapability(admin.role, "MANAGE_GROUPS")}
    />
  );
}

export default function AdminGroupsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <GroupsAdminInner />
    </Suspense>
  );
}
