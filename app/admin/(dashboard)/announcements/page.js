import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { hasCapability } from "@/lib/admin/permissions";
import AnnouncementsClient from "@/components/admin/AnnouncementsClient";
import { TablePageSkeleton } from "@/components/Skeletons";

export const instant = false;

const { announcements } = schema;

function getCurrentTimestamp() {
  return Date.now();
}

async function AnnouncementsInner() {
  const admin = await requireAdmin("VIEW_OVERVIEW", "/admin/announcements");
  const db = getAdminDb();

  const rows = await db
    .select()
    .from(announcements)
    .orderBy(desc(announcements.createdAt))
    .limit(50);

  const now = getCurrentTimestamp();
  const items = rows.map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    audience: a.audience,
    startsAt: a.startsAt ? a.startsAt.toISOString() : null,
    endsAt: a.endsAt ? a.endsAt.toISOString() : null,
    isActive:
      a.startsAt &&
      a.endsAt &&
      new Date(a.startsAt).getTime() <= now &&
      new Date(a.endsAt).getTime() > now,
  }));

  return (
    <AnnouncementsClient
      items={items}
      canSend={hasCapability(admin.role, "SEND_ANNOUNCEMENTS")}
    />
  );
}

export default function AdminAnnouncementsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <AnnouncementsInner />
    </Suspense>
  );
}
