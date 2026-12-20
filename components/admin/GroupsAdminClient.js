"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import { updateGroupStatusAction } from "@/app/actions/admin";
import {
  Users,
  Search,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
} from "lucide-react";

const STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  suspended: "bg-[#FFE6D0] text-[#FF5A00] border-[#FF5A00]/25",
  closed: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function GroupsAdminClient({ groups, canManage }) {
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [actionModal, setActionModal] = useState(null); // { group, nextStatus }
  const [reason, setReason] = useState("");

  const filtered = groups.filter((g) => {
    if (statusFilter !== "all" && g.spaceStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${g.name} ${g.ownerName || ""} ${g.ownerEmail || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCount = groups.filter((g) => g.spaceStatus === "active").length;
  const suspendedCount = groups.filter(
    (g) => g.spaceStatus === "suspended"
  ).length;
  const totalMembers = groups.reduce((s, g) => s + (g.membersCount || 0), 0);

  function handleConfirmStatus(e) {
    e.preventDefault();
    if (!actionModal) return;
    startTransition(async () => {
      const res = await updateGroupStatusAction(
        actionModal.group.id,
        actionModal.nextStatus,
        reason
      );
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        sileo.success({
          title: `Group marked as ${actionModal.nextStatus}`,
          description: `${actionModal.group.name} updated and logged to Audit Log.`,
        });
        setActionModal(null);
        setReason("");
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Group spaces metadata &amp; counts only — goals and amounts remain
            private
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Groups
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80">
          {["all", "active", "suspended", "closed"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? "bg-[#2038E2] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Group Spaces</div>
          <div className="mt-1 text-2xl font-bold text-[#1A1A1A] tabular-nums">
            {groups.length}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
            {activeCount} active · {suspendedCount} suspended
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Group Memberships</div>
          <div className="mt-1 text-2xl font-bold text-[#1A1A1A] tabular-nums">
            {totalMembers}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Avg{" "}
            {groups.length > 0
              ? (totalMembers / groups.length).toFixed(1)
              : "0"}{" "}
            members / group
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Privacy Guarantee</div>
          <div className="mt-1 text-sm font-bold text-[#2038E2]">
            Counts &amp; Metadata Only
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Zero goal titles or money values shown
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search group name or owner..."
          className="w-full rounded-full bg-white border border-slate-200/80 pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
        />
      </div>

      {/* Groups Table */}
      <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5">Group Space</th>
                <th className="py-3.5 px-4">Owner</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Members</th>
                <th className="py-3.5 px-4">Goals / Money</th>
                <th className="py-3.5 px-4">Created</th>
                {canManage && (
                  <th className="py-3.5 px-5 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-12 text-center text-slate-400"
                  >
                    <Users className="h-6 w-6 mx-auto mb-2 text-slate-300" />
                    No group spaces found.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-slate-900">{g.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {g.currency} · {g.planYear}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {g.ownerName || "—"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {g.ownerEmail || "—"}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_BADGES[g.spaceStatus] || STATUS_BADGES.active
                        }`}
                      >
                        {g.spaceStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 tabular-nums">
                      {g.membersCount}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                      {g.goalsCount} goals · {g.moneyGoalsCount} money
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {formatDate(g.createdAt)}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {g.spaceStatus !== "active" && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ group: g, nextStatus: "active" });
                                setReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1 text-[11px] font-semibold transition"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Restore
                            </button>
                          )}
                          {g.spaceStatus === "active" && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({
                                  group: g,
                                  nextStatus: "suspended",
                                });
                                setReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[#FFE6D0] hover:bg-[#FFD8B5] text-[#FF5A00] px-3 py-1 text-[11px] font-semibold transition"
                            >
                              <ShieldAlert className="h-3 w-3" />
                              Suspend
                            </button>
                          )}
                          {g.spaceStatus !== "closed" && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ group: g, nextStatus: "closed" });
                                setReason("");
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1 text-[11px] font-semibold transition"
                            >
                              <XCircle className="h-3 w-3" />
                              Close
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Status Change Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1A1A1A] capitalize">
                {actionModal.nextStatus === "active"
                  ? `Restore ${actionModal.group.name}`
                  : `${actionModal.nextStatus} ${actionModal.group.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Provide a short reason for this action. It will be recorded in the
              append-only Audit Log.
            </p>
            <form onSubmit={handleConfirmStatus} className="space-y-4">
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for status change..."
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionModal(null)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-[#1A1A1A] hover:bg-slate-800 text-white px-5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
