"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import {
  approveWaitlistEntryAction,
  removeWaitlistEntryAction,
} from "@/app/actions/admin";
import {
  Clock,
  CheckCircle2,
  Trash2,
  Copy,
  Loader2,
  Sparkles,
  Check,
} from "lucide-react";

const STATUS_STYLES = {
  waiting: "bg-[#FFE6D0] text-[#FF5A00] border-[#FF5A00]/25",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  removed: "bg-slate-100 text-slate-500 border-slate-200",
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

export default function WaitlistClient({ entries, canManage }) {
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState("waiting");
  const [copiedCode, setCopiedCode] = useState(null);

  const filtered = entries.filter((e) =>
    filter === "all" ? true : e.status === filter
  );

  const waitingCount = entries.filter((e) => e.status === "waiting").length;
  const approvedCount = entries.filter((e) => e.status === "approved").length;

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      sileo.success({
        title: `Copied ${code}`,
        description: "Send this single-use code to the user to create their account.",
      });
      setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
    } catch {
      sileo.info({ title: "Invite Code", description: code });
    }
  }

  function handleApprove(entry) {
    startTransition(async () => {
      const res = await approveWaitlistEntryAction(entry.id);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else if (res?.code) {
        try {
          await navigator.clipboard.writeText(res.code);
        } catch {
          // Ignore clipboard error
        }
        sileo.success({
          title: `Approved! Issued ${res.code}`,
          description: `Code copied to clipboard for ${entry.email}.`,
        });
      }
    });
  }

  function handleRemove(entry) {
    startTransition(async () => {
      const res = await removeWaitlistEntryAction(entry.id);
      if (res?.error) sileo.error({ title: res.error });
      else sileo.success({ title: `Removed ${entry.email} from waitlist` });
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Approve people waiting for access and auto-issue single-use invite
            codes
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Waitlist
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80">
          {["waiting", "approved", "removed", "all"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
                filter === st
                  ? "bg-[#2038E2] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st}
              {st === "waiting" && waitingCount > 0 ? ` (${waitingCount})` : ""}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Waiting for Approval</div>
          <div className="mt-1 text-2xl font-bold text-[#FF5A00] tabular-nums">
            {waitingCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Ready to review
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Approved</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">
            {approvedCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Issued single-use codes
          </div>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">Total Waitlist Entries</div>
          <div className="mt-1 text-2xl font-bold text-[#1A1A1A] tabular-nums">
            {entries.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">All time</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5">Email</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Issued Code</th>
                <th className="py-3.5 px-4">Joined Waitlist</th>
                {canManage && (
                  <th className="py-3.5 px-5 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 5 : 4}
                    className="py-12 text-center text-slate-400"
                  >
                    <Clock className="h-6 w-6 mx-auto mb-2 text-slate-300" />
                    No waitlist entries in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      {entry.email}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_STYLES[entry.status] || STATUS_STYLES.waiting
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {entry.code ? (
                        <button
                          type="button"
                          onClick={() => copyCode(entry.code)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4FF] text-[#2038E2] px-3 py-1 font-mono text-[11px] font-bold hover:bg-[#DDEAFF] transition"
                        >
                          {entry.code}
                          {copiedCode === entry.code ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {formatDate(entry.joinedAt)}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-5 text-right">
                        {entry.status === "waiting" ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleApprove(entry)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-3.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50"
                            >
                              {isPending ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              Approve &amp; Issue Code
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleRemove(entry)}
                              title="Remove from waitlist"
                              className="h-7 w-7 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : entry.status === "approved" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Issued
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Removed
                          </span>
                        )}
                      </td>
                    )}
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
