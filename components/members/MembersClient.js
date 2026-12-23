"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import {
  createGroupInviteAction,
  revokeGroupInviteAction,
  updateMemberRoleAction,
  removeMemberAction,
  leaveGroupSpaceAction,
} from "@/app/actions/members";
import {
  Users,
  Link2,
  Mail,
  Copy,
  Trash2,
  Shield,
  LogOut,
  Loader2,
  AlertTriangle,
  UserPlus,
  Check,
  Clock,
  CreditCard,
  Plus,
} from "lucide-react";
import { GROUP_SEAT_PRICE_NGN, formatNaira } from "@/lib/billing/plans";

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const ROLE_STYLES = {
  owner: "bg-[#1A1A1A] text-white",
  admin: "bg-[#2038E2] text-white",
  member: "bg-slate-100 text-slate-700",
};

export default function MembersClient({
  space,
  currentUserId,
  userRole,
  members,
  pendingInvites,
}) {
  const [isPending, startTransition] = useTransition();
  const canManage = userRole === "owner" || userRole === "admin";

  // Email invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [copiedId, setCopiedId] = useState(null);

  // Confirmation popups
  const [removeTarget, setRemoveTarget] = useState(null);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

  function buildInviteUrl(token) {
    if (typeof window === "undefined") return `/invite/${token}`;
    return `${window.location.origin}/invite/${token}`;
  }

  async function copyInviteLink(token, idKey) {
    const url = buildInviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(idKey);
      sileo.success({
        title: "Invite link copied!",
        description: "Share this link with someone who has a Twelve account.",
      });
      setTimeout(() => setCopiedId((prev) => (prev === idKey ? null : prev)), 2000);
    } catch {
      sileo.info({ title: "Copy this link", description: url });
    }
  }

  function handleGenerateShareLink() {
    startTransition(async () => {
      const res = await createGroupInviteAction(space.id, {
        email: null,
        role: "member",
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else if (res?.token) {
        await copyInviteLink(res.token, "new_link");
      }
    });
  }

  function handleCreateEmailInvite(e) {
    e.preventDefault();
    const clean = inviteEmail.trim();
    if (!clean) return;
    startTransition(async () => {
      const res = await createGroupInviteAction(space.id, {
        email: clean,
        role: inviteRole,
      });
      if (res?.error) {
        sileo.error({ title: res.error });
      } else if (res?.token) {
        setInviteEmail("");
        if (res.emailSent) {
          sileo.success({
            title: `Invite emailed to ${clean}!`,
            description: "We sent them a branded Twelve invite link to join.",
          });
        } else {
          await copyInviteLink(res.token, "new_email");
          sileo.success({
            title: `Invite created for ${clean}`,
            description: "Link copied to clipboard — send it to them to join.",
          });
        }
      }
    });
  }

  function handleRevoke(inviteId) {
    startTransition(async () => {
      const res = await revokeGroupInviteAction(space.id, inviteId);
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: "Invite revoked" });
    });
  }

  function handleToggleRole(member) {
    const nextRole = member.role === "admin" ? "member" : "admin";
    startTransition(async () => {
      const res = await updateMemberRoleAction(
        space.id,
        member.userId,
        nextRole
      );
      if (res?.error) sileo.error({ title: res.error });
      else
        sileo.success({
          title: `${member.displayName} is now ${nextRole === "admin" ? "an Admin" : "a Member"}`,
        });
    });
  }

  function handleConfirmRemove() {
    if (!removeTarget) return;
    const target = removeTarget;
    startTransition(async () => {
      const res = await removeMemberAction(space.id, target.userId);
      if (res?.error) sileo.error({ title: res.error });
      else {
        setRemoveTarget(null);
        sileo.success({ title: `${target.displayName} removed from group` });
      }
    });
  }

  function handleConfirmLeave() {
    startTransition(async () => {
      const res = await leaveGroupSpaceAction(space.id);
      if (res?.error) sileo.error({ title: res.error });
    });
  }

  const [billingLoading, setBillingLoading] = useState(false);

  async function handleBillingAction(kind, extra = {}) {
    if (billingLoading) return;
    setBillingLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, spaceId: space.id, ...extra }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not start billing action." });
        return;
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.preview && data.ok) {
        sileo.success({
          title:
            kind === "group_add_seats"
              ? "Seat added!"
              : "Subscription renewed!",
          description: "Preview checkout completed.",
        });
        window.location.reload();
      }
    } catch {
      sileo.error({ title: "Network error — please try again." });
    } finally {
      setBillingLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {space.name} · Manage group members, roles, and invite links
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Members &amp; Invites
          </h1>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/80 px-4 py-2 text-xs font-semibold text-slate-700 shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <Users className="h-3.5 w-3.5 text-[#2038E2]" />
            <strong className="text-slate-900">{members.length}</strong> member
            {members.length === 1 ? "" : "s"}
          </span>

          {userRole !== "owner" && (
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-rose-200 hover:bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave group
            </button>
          )}
        </div>
      </div>

      {/* Group Billing & Seats Card (₦1,500/member/mo) */}
      <div className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center shrink-0">
            <CreditCard className="h-5 w-5" />
          </span>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#1A1A1A]">
                {space.billingMode === "member_pays"
                  ? "Individual Billing"
                  : "Group Admin Billing"}
              </span>
              <span className="rounded-full bg-[#FFE6D0] text-[#FF5A00] px-2.5 py-0.5 text-[10px] font-bold">
                {formatNaira(GROUP_SEAT_PRICE_NGN)} / member / mo
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {space.billingMode === "member_pays"
                ? "Each member pays their own monthly seat when joining and manages their own renewal."
                : `${members.length} of ${Math.max(members.length, Number(space.paidSeats) || 1)} paid seat${(Number(space.paidSeats) || 1) === 1 ? "" : "s"} used. Invited members join free.`}
              {space.billingExpiresAt
                ? ` · Renews ${formatDateShort(space.billingExpiresAt)}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {space.billingMode === "member_pays" ? (
            <button
              type="button"
              disabled={billingLoading}
              onClick={() => handleBillingAction("member_renew")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
            >
              {billingLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Renew My Seat ({formatNaira(GROUP_SEAT_PRICE_NGN)}/mo)
            </button>
          ) : (
            (userRole === "owner" || userRole === "admin") && (
              <>
                <button
                  type="button"
                  disabled={billingLoading}
                  onClick={() =>
                    handleBillingAction("group_add_seats", { extraSeats: 1 })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-[#1A1A1A] px-4 py-2 text-xs font-semibold transition disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5 text-[#2038E2]" />
                  Add 1 Seat (+{formatNaira(GROUP_SEAT_PRICE_NGN)}/mo)
                </button>
                <button
                  type="button"
                  disabled={billingLoading}
                  onClick={() => handleBillingAction("group_renew")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
                >
                  {billingLoading && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Renew Group
                </button>
              </>
            )
          )}
        </div>
      </div>

      {/* Main 2-Column Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 7 Cols: Members List */}
        <section className="xl:col-span-7 bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Group Members
              </h2>
              <p className="text-xs text-slate-400">
                Everyone who shares goals, plans, and money goals in{" "}
                {space.name}
              </p>
            </div>
            <Shield className="h-4 w-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100">
            {members.map((m) => {
              const isMe = m.userId === currentUserId;
              const initials = (m.displayName || "TW")
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <div
                  key={m.userId}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#007BFF] to-[#2038E2] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {m.displayName}
                        </span>
                        {isMe && (
                          <span className="rounded-full bg-[#FFE6D0] text-[#FF5A00] px-2 py-0.5 text-[10px] font-bold">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize ${
                            ROLE_STYLES[m.role] || ROLE_STYLES.member
                          }`}
                        >
                          {m.role}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {m.email || "No email"} · Joined{" "}
                        {formatDateShort(m.joinedAt)}
                      </div>
                    </div>
                  </div>

                  {canManage && m.role !== "owner" && !isMe && (
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleToggleRole(m)}
                        className="rounded-full bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition disabled:opacity-50"
                      >
                        {m.role === "admin" ? "Make Member" : "Make Admin"}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setRemoveTarget(m)}
                        title={`Remove ${m.displayName}`}
                        className="h-8 w-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 Cols: Invite Controls + Active Invites */}
        <div className="xl:col-span-5 space-y-5">
          {canManage && (
            <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Invite People
                  </h2>
                  <p className="text-xs text-slate-400">
                    Members need a Twelve account to accept an invite
                  </p>
                </div>
                <div className="h-9 w-9 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center">
                  <UserPlus className="h-4 w-4" />
                </div>
              </div>

              {/* 1-Click Shareable Link */}
              <div className="rounded-2xl bg-[#FFE6D0]/45 border border-[#FF5A00]/15 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1A1A1A]">
                  <Link2 className="h-4 w-4 text-[#FF5A00]" />
                  Shareable Group Link
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Generate a reusable invite link (valid for 14 days) and drop
                  it in your group chat. Anyone with a Twelve account can join.
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleGenerateShareLink}
                  className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-2.5 px-4 text-xs font-semibold shadow-2xs transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  Generate &amp; Copy Invite Link
                </button>
              </div>

              {/* Specific Email Invite */}
              <form
                onSubmit={handleCreateEmailInvite}
                className="pt-2 border-t border-slate-100 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Mail className="h-3.5 w-3.5 text-[#007BFF]" />
                  Invite by Email (Single-Use Link)
                </div>

                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="friend@example.com"
                    className="flex-1 min-w-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white py-2.5 px-4 text-xs font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Create Email Invite &amp; Copy Link
                </button>
              </form>
            </section>
          )}

          {/* Active Pending Invites */}
          <section className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Active Invite Links
                </h2>
                <p className="text-xs text-slate-400">
                  {pendingInvites.length} pending invite
                  {pendingInvites.length === 1 ? "" : "s"}
                </p>
              </div>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>

            {pendingInvites.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                No active invite links yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {inv.email ? inv.email : "Shareable link"}
                        </span>
                        <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 capitalize">
                          {inv.role}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Expires {formatDateShort(inv.expiresAt)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyInviteLink(inv.token, inv.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 hover:bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition"
                      >
                        {copiedId === inv.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>

                      {canManage && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleRevoke(inv.id)}
                          title="Revoke invite"
                          className="h-7 w-7 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Remove Member Confirmation Popup */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Remove {removeTarget.displayName}?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  They will lose access to{" "}
                  <strong className="text-slate-800">{space.name}</strong> and
                  its goals, plans, and money goals.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmRemove}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Remove member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Group Confirmation Popup */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <LogOut className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  Leave {space.name}?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  You&apos;ll need a new invite link to rejoin this group space.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmLeave}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Leave group
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
