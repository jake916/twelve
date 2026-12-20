import { Suspense } from "react";
import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { maskEmailForRole } from "@/lib/admin/permissions";
import { ChevronRight } from "lucide-react";
import { TablePageSkeleton } from "@/components/Skeletons";

const { profiles } = schema;

export const instant = false;

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  suspended: "bg-orange-50 text-orange-700 border-orange-200",
  pending_verification: "bg-amber-50 text-amber-700 border-amber-200",
  deleted: "bg-rose-50 text-rose-700 border-rose-200",
};

async function UsersListInner({ searchParamsPromise }) {
  const admin = await requireAdmin("VIEW_USERS_GROUPS", "/admin/users");
  const sp = await searchParamsPromise;
  const q = typeof sp?.q === "string" ? sp.q.trim().toLowerCase() : "";
  const statusFilter = typeof sp?.status === "string" ? sp.status : "all";

  const db = getAdminDb();

  // Fetch profiles + group membership counts (metadata only, never user content)
  const rows = await db.execute(sql`
    SELECT
      p.id,
      p.display_name,
      p.email,
      p.user_status,
      p.signup_method,
      p.currency,
      p.country,
      p.created_at,
      p.last_active_at,
      (
        SELECT count(*)::int
        FROM public.space_members sm
        JOIN public.spaces s ON s.id = sm.space_id
        WHERE sm.user_id = p.id AND s.type = 'group'
      ) AS groups_count
    FROM public.profiles p
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.admin_roles ar
      WHERE ar.user_id = p.id
    )
    ORDER BY p.created_at DESC
    LIMIT 200
  `);

  const allUsers = rows.rows || [];
  const filtered = allUsers.filter((u) => {
    if (statusFilter !== "all" && u.user_status !== statusFilter) return false;
    if (q) {
      const nameMatch = String(u.display_name || "").toLowerCase().includes(q);
      const emailMatch = String(u.email || "").toLowerCase().includes(q);
      return nameMatch || emailMatch;
    }
    return true;
  });

  const statuses = ["all", "active", "suspended", "pending_verification", "deleted"];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Account metadata &amp; support status ({filtered.length} shown)
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Users
          </h1>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80">
          {statuses.map((st) => (
            <Link
              key={st}
              href={`/admin/users?status=${st}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition ${
                statusFilter === st
                  ? "bg-[#1A1A1A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st.replace("_", " ")}
            </Link>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5">User</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Sign-up Source</th>
                <th className="py-3.5 px-4">Groups</th>
                <th className="py-3.5 px-4">Joined</th>
                <th className="py-3.5 px-4">Last Active</th>
                <th className="py-3.5 px-5 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    No users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5">
                      <div className="text-xs font-semibold text-slate-900">
                        {u.display_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {maskEmailForRole(u.email, admin.role)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize ${
                          STATUS_STYLES[u.user_status] ||
                          "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {String(u.user_status || "active").replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 capitalize">
                      {String(u.signup_method || "open").replace("_", " ")}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold tabular-nums text-slate-700">
                      {u.groups_count || 0}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {u.created_at
                        ? new Date(u.created_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {u.last_active_at
                        ? new Date(u.last_active_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200/80 px-3 py-1 text-[11px] font-semibold text-slate-700 transition"
                      >
                        Inspect
                        <ChevronRight className="h-3 w-3" />
                      </Link>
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

export default function AdminUsersPage({ searchParams }) {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <UsersListInner searchParamsPromise={searchParams} />
    </Suspense>
  );
}
