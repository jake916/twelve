"use client";

import { useActionState, useEffect, useState } from "react";
import { sileo } from "sileo";
import {
  createInviteCodeAction,
  bulkCreateInviteCodesAction,
  revokeInviteCodeAction,
  duplicateInviteCodeAction,
} from "@/app/actions/admin";
import {
  Plus,
  Layers,
  Copy,
  Ban,
  Check,
  Download,
  X,
  Loader2,
  Files,
} from "lucide-react";

const STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  exhausted: "bg-sky-50 text-sky-700 border-sky-200",
  expired: "bg-amber-50 text-amber-700 border-amber-200",
  revoked: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function InviteCodesClient({ codes }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);

  const [createState, createAction, creating] = useActionState(
    createInviteCodeAction,
    null
  );
  const [bulkState, bulkAction, bulking] = useActionState(
    bulkCreateInviteCodesAction,
    null
  );
  const [revokeState, revokeAction, revoking] = useActionState(
    revokeInviteCodeAction,
    null
  );

  useEffect(() => {
    if (createState?.success) sileo.success({ title: createState.success });
    else if (createState?.error) sileo.error({ title: createState.error });
  }, [createState]);

  useEffect(() => {
    if (bulkState?.success) sileo.success({ title: bulkState.success });
    else if (bulkState?.error) sileo.error({ title: bulkState.error });
  }, [bulkState]);

  useEffect(() => {
    if (revokeState?.success) sileo.success({ title: revokeState.success });
    else if (revokeState?.error) sileo.error({ title: revokeState.error });
  }, [revokeState]);

  const filtered = codes.filter((c) => {
    if (statusFilter === "all") return true;
    return c.status === statusFilter;
  });

  function copyText(text) {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    sileo.success({ title: "Copied to clipboard", description: text });
    setTimeout(() => setCopiedCode(null), 1800);
  }

  function downloadCodes(list, label = "twelve-invite-codes") {
    const blob = new Blob([list.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${label}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Launch gate &amp; atomic invite redemptions
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1A1A]">
            Invite Codes
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition shadow-2xs"
          >
            <Layers className="h-3.5 w-3.5" />
            Bulk create
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] hover:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white transition shadow-2xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Create code
          </button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="inline-flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-full border border-slate-200/80">
        {["all", "active", "exhausted", "expired", "revoked"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition ${
              statusFilter === st
                ? "bg-[#1A1A1A] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Codes Table Card */}
      <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5">Code</th>
                <th className="py-3.5 px-4">Label</th>
                <th className="py-3.5 px-4">Uses</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Expires</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-slate-400"
                  >
                    No invite codes match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-5">
                      <div className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                          {c.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(c.code)}
                          title="Copy code"
                          className="text-slate-400 hover:text-slate-700"
                        >
                          {copiedCode === c.code ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-medium text-slate-800">
                        {c.label}
                      </div>
                      {c.note && (
                        <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                          {c.note}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold tabular-nums text-slate-700">
                      {c.usesCount} / {c.maxUses}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border capitalize ${
                          STATUS_BADGES[c.status] ||
                          "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {c.expiresAt
                        ? new Date(c.expiresAt).toLocaleDateString()
                        : "Never"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => duplicateInviteCodeAction(c.id)}
                          title="Duplicate settings"
                          className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800"
                        >
                          <Files className="h-3.5 w-3.5" />
                        </button>
                        {c.status === "active" && (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(c)}
                            title="Revoke code"
                            className="inline-flex items-center gap-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 text-[11px] font-medium transition"
                          >
                            <Ban className="h-3 w-3" />
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Code Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Create invite code
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={createAction} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Label *
                </label>
                <input
                  type="text"
                  name="label"
                  required
                  placeholder="e.g. Lagos meetup"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom code (optional)
                  </label>
                  <input
                    type="text"
                    name="code"
                    placeholder="Auto: TWELVE-XXXX"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Max uses
                  </label>
                  <input
                    type="number"
                    name="maxUses"
                    min={1}
                    defaultValue={1}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expiry date (optional)
                </label>
                <input
                  type="date"
                  name="expiresAt"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Internal note (optional)
                </label>
                <input
                  type="text"
                  name="note"
                  placeholder="Who is this batch for?"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              {createState?.error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {createState.error}
                </div>
              )}
              {createState?.success && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
                  {createState.success}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-full bg-[#1A1A1A] text-white px-5 py-2 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Create Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Bulk create single-use codes
              </h2>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={bulkAction} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shared label *
                </label>
                <input
                  type="text"
                  name="label"
                  required
                  placeholder="e.g. Early Beta Wave 1"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Number of codes (2–100)
                  </label>
                  <input
                    type="number"
                    name="count"
                    min={2}
                    max={100}
                    defaultValue={10}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expiry (optional)
                  </label>
                  <input
                    type="date"
                    name="expiresAt"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/15"
                  />
                </div>
              </div>

              {bulkState?.error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {bulkState.error}
                </div>
              )}

              {bulkState?.bulkCodes && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                    <span>{bulkState.success}</span>
                    <button
                      type="button"
                      onClick={() => downloadCodes(bulkState.bulkCodes)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-emerald-700 border border-emerald-200"
                    >
                      <Download className="h-3 w-3" />
                      Download .txt
                    </button>
                  </div>
                  <pre className="max-h-32 overflow-y-auto rounded-xl bg-white p-2.5 text-[11px] font-mono text-slate-800">
                    {bulkState.bulkCodes.join("\n")}
                  </pre>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={bulking}
                  className="rounded-full bg-[#1A1A1A] text-white px-5 py-2 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {bulking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Generate batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revoke Confirmation Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200 p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Revoke {revokeTarget.code}?
            </h2>
            <p className="text-xs text-slate-500">
              Revoking stops new sign-ups immediately while keeping existing
              accounts untouched. This action is logged.
            </p>
            <form
              action={async (fd) => {
                await revokeAction(fd);
                setRevokeTarget(null);
              }}
              className="space-y-3"
            >
              <input type="hidden" name="codeId" value={revokeTarget.id} />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason *
                </label>
                <input
                  type="text"
                  name="reason"
                  required
                  placeholder="e.g. Code leaked publicly"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>
              {revokeState?.error && (
                <div className="text-xs text-rose-600">{revokeState.error}</div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={revoking}
                  className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  {revoking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm revoke
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
