import { Suspense } from "react";
import { desc, eq, sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { hasCapability } from "@/lib/admin/permissions";
import OverviewBento from "@/components/admin/OverviewBento";
import { DashboardSkeleton } from "@/components/Skeletons";

const { inviteCodes, adminActions, appSettings } = schema;

export const instant = false;

async function OverviewInner() {
  const admin = await requireAdmin("VIEW_OVERVIEW", "/admin");
  const db = getAdminDb();

  const [metricsRes, activeCodes, recentActions, signupModeRow] =
    await Promise.all([
      db.execute(sql`SELECT public.admin_get_overview_metrics() AS metrics`),
      db
        .select()
        .from(inviteCodes)
        .where(eq(inviteCodes.status, "active"))
        .orderBy(desc(inviteCodes.createdAt))
        .limit(4),
      db
        .select()
        .from(adminActions)
        .orderBy(desc(adminActions.createdAt))
        .limit(4),
      db
        .select()
        .from(appSettings)
        .where(eq(appSettings.key, "signup_mode"))
        .limit(1),
    ]);

  const metrics = metricsRes.rows[0]?.metrics || {};
  const signupMode = signupModeRow[0]?.value || "invite_only";

  return (
    <OverviewBento
      metrics={metrics}
      activeCodes={activeCodes}
      recentActions={recentActions}
      signupMode={signupMode}
      canManageCodes={hasCapability(admin.role, "MANAGE_INVITE_CODES")}
      canReadAudit={hasCapability(admin.role, "READ_AUDIT_LOG")}
    />
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OverviewInner />
    </Suspense>
  );
}
