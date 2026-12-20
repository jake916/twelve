import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { hasCapability, maskEmailForRole } from "@/lib/admin/permissions";
import WaitlistClient from "@/components/admin/WaitlistClient";
import { TablePageSkeleton } from "@/components/Skeletons";

export const instant = false;

const { waitlist, inviteCodes } = schema;

async function WaitlistInner() {
  const admin = await requireAdmin("VIEW_USERS_GROUPS", "/admin/waitlist");
  const db = getAdminDb();

  const rows = await db
    .select({
      id: waitlist.id,
      email: waitlist.email,
      status: waitlist.status,
      joinedAt: waitlist.joinedAt,
      code: inviteCodes.code,
    })
    .from(waitlist)
    .leftJoin(inviteCodes, eq(waitlist.codeId, inviteCodes.id))
    .orderBy(desc(waitlist.joinedAt))
    .limit(200);

  const entries = rows.map((r) => ({
    id: r.id,
    email: maskEmailForRole(r.email, admin.role),
    status: r.status,
    joinedAt: r.joinedAt ? r.joinedAt.toISOString() : null,
    code: r.code || null,
  }));

  return (
    <WaitlistClient
      entries={entries}
      canManage={hasCapability(admin.role, "MANAGE_INVITE_CODES")}
    />
  );
}

export default function AdminWaitlistPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <WaitlistInner />
    </Suspense>
  );
}
