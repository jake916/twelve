import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin/auth";
import { hasCapability, maskEmailForRole } from "@/lib/admin/permissions";
import UserDetailActions from "@/components/admin/UserDetailActions";
import { ArrowLeft, Shield } from "lucide-react";
import { TablePageSkeleton } from "@/components/Skeletons";

const {
  profiles,
  adminRoles,
  spaceMembers,
  spaces,
  inviteCodeUses,
  inviteCodes,
  loginEvents,
  adminNotes,
  adminActions,
} = schema;

export const instant = false;

async function UserDetailInner({ paramsPromise }) {
  const { userId } = await paramsPromise;
  const admin = await requireAdmin(
    "VIEW_USERS_GROUPS",
    `/admin/users/${userId}`
  );
  const db = getAdminDb();

  const [isAdminAccount] = await db
    .select({ userId: adminRoles.userId })
    .from(adminRoles)
    .where(eq(adminRoles.userId, userId))
    .limit(1);

  if (isAdminAccount) redirect("/admin/admins");

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!profile) notFound();

  const [countsRes, userGroups, usedCodeRows, logins, notes, history] =
    await Promise.all([
      db.execute(sql`SELECT public.admin_get_user_counts(${userId}) AS counts`),
      db
        .select({
          spaceId: spaces.id,
          name: spaces.name,
          type: spaces.type,
          role: spaceMembers.role,
          joinedAt: spaceMembers.joinedAt,
        })
        .from(spaceMembers)
        .innerJoin(spaces, eq(spaceMembers.spaceId, spaces.id))
        .where(eq(spaceMembers.userId, userId)),
      db
        .select({
          code: inviteCodes.code,
          label: inviteCodes.label,
          usedAt: inviteCodeUses.usedAt,
        })
        .from(inviteCodeUses)
        .innerJoin(inviteCodes, eq(inviteCodeUses.codeId, inviteCodes.id))
        .where(eq(inviteCodeUses.userId, userId))
        .limit(1),
      db
        .select()
        .from(loginEvents)
        .where(eq(loginEvents.userId, userId))
        .orderBy(desc(loginEvents.time))
        .limit(10),
      db
        .select()
        .from(adminNotes)
        .where(
          and(
            eq(adminNotes.targetType, "user"),
            eq(adminNotes.targetId, userId)
          )
        )
        .orderBy(desc(adminNotes.createdAt))
        .limit(20),
      db
        .select()
        .from(adminActions)
        .where(
          and(
            eq(adminActions.targetType, "user"),
            eq(adminActions.targetId, userId)
          )
        )
        .orderBy(desc(adminActions.createdAt))
        .limit(20),
    ]);

  const counts = countsRes.rows[0]?.counts || {};
  const usedCode = usedCodeRows[0] || null;
  const groupSpaces = userGroups.filter((g) => g.type === "group");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/users"
          className="h-9 w-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {profile.displayName}
          </h1>
          <p className="text-xs text-slate-500">
            {maskEmailForRole(profile.email, admin.role)} · Status:{" "}
            <strong className="capitalize text-slate-700">
              {profile.userStatus}
            </strong>
          </p>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-2xl bg-[#EBF4FF] border border-sky-200/60 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-700">
        <Shield className="h-4 w-4 text-sky-600 shrink-0" />
        <span>
          Privacy enforced: only aggregate counts and account metadata are shown
          here. Goal titles, plan notes, and savings amounts are never exposed
          to admins.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 cols */}
        <div className="lg:col-span-8 space-y-5">
          {/* Counts Only Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Goals Created", value: counts.goalsCreated || 0 },
              { label: "Goals Done", value: counts.goalsCompleted || 0 },
              { label: "Money Goals", value: counts.moneyGoals || 0 },
              { label: "Contributions", value: counts.contributionsLogged || 0 },
              { label: "Check-ins", value: counts.checkinsDone || 0 },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-2xl border border-slate-200/70 p-4 text-center"
              >
                <div className="text-xl font-bold text-slate-900">
                  {stat.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {/* Profile Basics & Invite Code */}
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Profile Basics
            </h2>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-slate-400">Phone Number</dt>
                <dd className="font-semibold text-slate-800 mt-0.5">
                  {profile.phoneNumber || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Currency</dt>
                <dd className="font-semibold text-slate-800 mt-0.5">
                  {profile.currency}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Sign-up Method</dt>
                <dd className="font-semibold text-slate-800 mt-0.5 capitalize">
                  {String(profile.signupMethod || "open").replace("_", " ")}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Invite Code Used</dt>
                <dd className="font-mono font-semibold text-slate-800 mt-0.5">
                  {usedCode ? `${usedCode.code} (${usedCode.label})` : "None"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Joined</dt>
                <dd className="font-medium text-slate-700 mt-0.5">
                  {new Date(profile.createdAt).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Last Active</dt>
                <dd className="font-medium text-slate-700 mt-0.5">
                  {profile.lastActiveAt
                    ? new Date(profile.lastActiveAt).toLocaleString()
                    : "—"}
                </dd>
              </div>
              {profile.statusReason && (
                <div>
                  <dt className="text-slate-400">Status Reason</dt>
                  <dd className="font-medium text-orange-700 mt-0.5">
                    {profile.statusReason}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Groups */}
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Group Spaces ({groupSpaces.length})
            </h2>
            {groupSpaces.length === 0 ? (
              <p className="text-xs text-slate-400">
                Not a member of any group spaces yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {groupSpaces.map((g) => (
                  <div
                    key={g.spaceId}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-slate-800">{g.name}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] capitalize text-slate-600">
                      {g.role}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Internal Notes */}
          <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Internal Admin Notes ({notes.length})
            </h2>
            {notes.length === 0 ? (
              <p className="text-xs text-slate-400">No internal notes yet.</p>
            ) : (
              <div className="space-y-2.5">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1"
                  >
                    <p className="text-slate-800">{n.note}</p>
                    <div className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sign-in History & Admin Action History */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Sign-ins (last 10)
              </h2>
              {logins.length === 0 ? (
                <p className="text-xs text-slate-400">No sign-in events yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {logins.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="text-slate-600">
                        {l.deviceType || "Web"} ·{" "}
                        {l.approximateLocation || "Unknown"}
                      </span>
                      <span
                        className={
                          l.result === "success"
                            ? "text-emerald-600 font-medium"
                            : "text-rose-600 font-medium"
                        }
                      >
                        {l.result}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-[24px] border border-slate-200/70 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Admin Action History
              </h2>
              {history.length === 0 ? (
                <p className="text-xs text-slate-400">No admin actions yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <div className="font-semibold text-slate-800">
                        {h.action.replace(/_/g, " ")}
                      </div>
                      {h.reason && (
                        <div className="text-slate-500">{h.reason}</div>
                      )}
                      <div className="text-[10px] text-slate-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right 4 cols: Actions */}
        <div className="lg:col-span-4">
          <UserDetailActions
            userId={profile.id}
            displayName={profile.displayName}
            userStatus={profile.userStatus}
            canSuspend={hasCapability(admin.role, "SUSPEND_USER")}
            canDelete={hasCapability(admin.role, "DELETE_PERMANENTLY")}
            canAddNotes={hasCapability(admin.role, "SUPPORT_USER_ACTIONS")}
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminUserDetailPage({ params }) {
  return (
    <Suspense fallback={<TablePageSkeleton />}>
      <UserDetailInner paramsPromise={params} />
    </Suspense>
  );
}
