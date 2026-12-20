import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import AdminTeamClient from "@/components/admin/AdminTeamClient";
import { TablePageSkeleton } from "@/components/Skeletons";

const { adminRoles, profiles } = schema;

export const instant = false;

async function AdminTeamInner() {
  await requireAdmin("MANAGE_ADMINS", "/admin/admins");
  const db = getAdminDb();

  const rows = await db
    .select({
      userId: adminRoles.userId,
      role: adminRoles.role,
      active: adminRoles.active,
      twoFactorEnabled: adminRoles.twoFactorEnabled,
      lastSignInAt: adminRoles.lastSignInAt,
      displayName: profiles.displayName,
      email: profiles.email,
    })
    .from(adminRoles)
    .innerJoin(profiles, eq(adminRoles.userId, profiles.id))
    .orderBy(desc(adminRoles.createdAt));

  return <AdminTeamClient admins={rows} />;
}

export default function AdminTeamPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <AdminTeamInner />
    </Suspense>
  );
}
