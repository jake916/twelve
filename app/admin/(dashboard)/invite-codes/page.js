import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import InviteCodesClient from "@/components/admin/InviteCodesClient";
import { TablePageSkeleton } from "@/components/Skeletons";

const { inviteCodes } = schema;

export const instant = false;

async function InviteCodesInner() {
  await requireAdmin("MANAGE_INVITE_CODES", "/admin/invite-codes");
  const db = getAdminDb();
  const codes = await db
    .select()
    .from(inviteCodes)
    .orderBy(desc(inviteCodes.createdAt))
    .limit(200);

  return <InviteCodesClient codes={codes} />;
}

export default function InviteCodesPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <InviteCodesInner />
    </Suspense>
  );
}
