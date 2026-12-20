"use client";

import { useActionState, useEffect, useState } from "react";
import { sileo } from "sileo";
import {
  upsertAdminRoleAction,
  toggleAdminActiveAction,
} from "@/app/actions/admin";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/admin/permissions";
import {
  ShieldCheck,
  Loader2,
  UserPlus,
  Copy,
  Check,
  Mail,
} from "lucide-react";

export default function AdminTeamClient({ admins }) {
  const [addState, addAction, adding] = useActionState(
    upsertAdminRoleAction,
    null
  );
  const [toggleState, toggleAction, toggling] = useActionState(
    toggleAdminActiveAction,
    null
  );
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (addState?.success) {
      sileo.success({ title: addState.success });
    } else if (addState?.error) {
      sileo.error({ title: addState.error });
    }
  }, [addState]);

  useEffect(() => {
    if (toggleState?.success) {
      sileo.success({ title: toggleState.success });
    } else if (toggleState?.error) {
      sileo.error({ title: toggleState.error });
    }
  }, [toggleState]);

  function copyInviteLink(link) {
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    sileo.success({ title: "Admin invite link copied" });
    setTimeout(() => setCopiedLink(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Invite Twelve admins &amp; manage least-privilege roles (Super Admin
          only)
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
          Admin Team
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Table */}
        <div className="lg:col-span-8 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">Admin</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Authenticator 2FA</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {admins.map((a) => (
                  <tr key={a.userId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900">
                        {a.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {a.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">
                      {ROLE_LABELS[a.role] || a.role}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          a.twoFactorEnabled
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {a.twoFactorEnabled ? "Active" : "Awaiting setup"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          a.active
                            ? "bg-sky-50 text-sky-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {a.active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <form action={toggleAction} className="inline-flex">
                        <input type="hidden" name="userId" value={a.userId} />
                        <input
                          type="hidden"
                          name="active"
                          value={a.active ? "false" : "true"}
                        />
                        <input
                          type="hidden"
                          name="reason"
                          value={
                            a.active
                              ? "Deactivated via Admin Team page"
                              : "Reactivated via Admin Team page"
                          }
                        />
                        <button
                          type="submit"
                          disabled={toggling}
                          className="rounded-full bg-slate-100 hover:bg-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-700 transition"
                        >
                          {a.active ? "Deactivate" : "Reactivate"}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {toggleState?.error && (
            <div className="m-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700">
              {toggleState.error}
            </div>
          )}
        </div>

        {/* Invite Admin Card */}
        <div className="lg:col-span-4 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 space-y-4 self-start">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Invite New Admin
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              They&apos;ll be prompted to scan a QR code and link their
              authenticator app on first login.
            </p>
          </div>

          <form action={addAction} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Name (optional)
              </label>
              <input
                type="text"
                name="displayName"
                placeholder="e.g. Tunde Okafor"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                name="email"
                required
                placeholder="teammate@twelve.app"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role
              </label>
              <select
                name="role"
                defaultValue="support"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason
              </label>
              <input
                type="text"
                name="reason"
                placeholder="e.g. Onboarding support teammate"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>

            {addState?.error && (
              <div className="text-xs text-rose-600">{addState.error}</div>
            )}

            <button
              type="submit"
              disabled={adding}
              className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              Invite admin
            </button>
          </form>

          {/* Invite Link Box */}
          {addState?.inviteLink && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-emerald-900">
                {addState.emailSent
                  ? "Invite email sent!"
                  : "Invite link ready to send"}
              </div>
              <div className="rounded-xl bg-white border border-emerald-200/80 px-2.5 py-2 font-mono text-[10px] text-slate-700 break-all">
                {addState.inviteLink}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyInviteLink(addState.inviteLink)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1A1A1A] text-white py-2 px-3 text-[11px] font-semibold"
                >
                  {copiedLink ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy link
                </button>
                <a
                  href={`mailto:${addState.invitedEmail}?subject=${encodeURIComponent("You're invited to Twelve Admin")}&body=${encodeURIComponent(`Hi,\n\nYou've been invited to Twelve Admin as ${addState.invitedRole}.\n\nOpen this link to connect your authenticator app and sign in:\n${addState.inviteLink}`)}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white border border-emerald-300 text-emerald-800 py-2 px-3 text-[11px] font-semibold"
                >
                  <Mail className="h-3 w-3" />
                  Email
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
