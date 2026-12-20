import { Suspense } from "react";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import SignupSettingsClient from "@/components/admin/SignupSettingsClient";
import { TablePageSkeleton } from "@/components/Skeletons";

const { appSettings } = schema;

export const instant = false;

async function SettingsInner() {
  await requireAdmin("MANAGE_SETTINGS", "/admin/settings");
  const db = getAdminDb();
  const rows = await db.select().from(appSettings);
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  return <SignupSettingsClient settings={settings} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <SettingsInner />
    </Suspense>
  );
}
