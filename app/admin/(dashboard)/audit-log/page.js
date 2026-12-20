import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { Lock } from "lucide-react";
import { TablePageSkeleton } from "@/components/Skeletons";

const { adminActions } = schema;

export const instant = false;

async function AuditLogInner() {
  await requireAdmin("READ_AUDIT_LOG", "/admin/audit-log");
  const db = getAdminDb();

  const actions = await db
    .select()
    .from(adminActions)
    .orderBy(desc(adminActions.createdAt))
    .limit(150);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Immutable record of every Twelve Admin action
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Audit Log
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 self-start">
          <Lock className="h-3.5 w-3.5 text-slate-400" />
          Append-only in Postgres
        </span>
      </div>

      <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5">Time</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Target</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-5">Admin ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {actions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-slate-400"
                  >
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                actions.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 text-slate-500 whitespace-nowrap">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {a.action.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px]">
                        {a.targetType}
                        {a.targetId ? `:${String(a.targetId).slice(0, 12)}` : ""}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-md">
                      {a.reason || "—"}
                    </td>
                    <td className="py-3 px-5 font-mono text-[11px] text-slate-400">
                      {String(a.adminId).slice(0, 14)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AdminAuditLogPage() {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <AuditLogInner />
    </Suspense>
  );
}
