"use client";

import { useState } from "react";
import { sileo } from "sileo";
import {
  X,
  Users,
  UserCheck,
  Check,
  Minus,
  Plus,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { CURRENCIES } from "@/lib/constants";
import { GROUP_SEAT_PRICE_NGN, formatNaira } from "@/lib/billing/plans";

/**
 * Group Space creation modal with built-in ₦1,500/member/month billing selector:
 * - Admin pays for everyone (choose seat count, invited members join free)
 * - Each member pays individually (creator pays ₦1,500/mo, invitees pay when joining)
 */
export default function CreateGroupPaywallModal({
  open,
  onClose,
  defaultCurrency = "NGN",
  defaultPlanYear = new Date().getFullYear(),
}) {
  const [groupName, setGroupName] = useState("");
  const [planYear, setPlanYear] = useState(defaultPlanYear);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [billingMode, setBillingMode] = useState("admin_pays"); // 'admin_pays' | 'member_pays'
  const [seats, setSeats] = useState(3);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const payableSeats = billingMode === "admin_pays" ? seats : 1;
  const totalNgn = payableSeats * GROUP_SEAT_PRICE_NGN;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!groupName.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "group_create",
          groupName: groupName.trim(),
          planYear: Number(planYear),
          currency,
          billingMode,
          seats: payableSeats,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not start group checkout." });
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      if (data.preview && data.spaceId) {
        sileo.success({
          title: `${groupName.trim()} created!`,
          description:
            "Preview checkout completed. Connect Flutterwave keys when ready to take live payments.",
        });
        onClose?.();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/spaces/${data.spaceId}`;
      }
    } catch {
      sileo.error({ title: "Network error — please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-[28px] border border-slate-200/80 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="h-1.5 w-full bg-crossroads shrink-0" />

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE6D0] text-[#FF5A00] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                {formatNaira(GROUP_SEAT_PRICE_NGN)} / member / month
              </span>
              <h2 className="text-xl font-bold text-[#1A1A1A] mt-1.5">
                Create a Group Space
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Plan goals, track shared savings, and log contributions together.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Group Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Group name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Family 2027, Founders Circle, House Fund"
                className="w-full rounded-full border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2038E2]/20"
              />
            </div>

            {/* Plan Year & Currency */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Plan year
                </label>
                <select
                  value={planYear}
                  onChange={(e) => setPlanYear(Number(e.target.value))}
                  className="w-full rounded-full border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 focus:outline-none"
                >
                  {[2025, 2026, 2027, 2028].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 focus:outline-none"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.symbol} {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Billing Mode Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Who pays for group members?
              </label>

              {/* Mode A: Admin pays for everyone */}
              <button
                type="button"
                onClick={() => setBillingMode("admin_pays")}
                className={`w-full text-left rounded-2xl p-3.5 border-2 transition flex items-start gap-3 ${
                  billingMode === "admin_pays"
                    ? "border-[#2038E2] bg-[#EBF4FF]/55"
                    : "border-slate-200/80 hover:border-slate-300 bg-white"
                }`}
              >
                <span
                  className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    billingMode === "admin_pays"
                      ? "border-[#2038E2] bg-[#2038E2] text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {billingMode === "admin_pays" && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#1A1A1A] inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#2038E2]" />
                      Pay as a Group (Admin pays)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    You pay for all seats on one bill. Invited members join free
                    with zero payment step.
                  </p>
                </div>
              </button>

              {/* Seat Stepper when Admin Pays */}
              {billingMode === "admin_pays" && (
                <div className="rounded-2xl bg-[#F6F7FA] border border-slate-200/70 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#1A1A1A]">
                      Number of member seats
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Includes you + {seats - 1} invitee
                      {seats - 1 === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSeats((s) => Math.max(2, s - 1))}
                      className="h-8 w-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-[#1A1A1A] tabular-nums">
                      {seats}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSeats((s) => Math.min(50, s + 1))}
                      className="h-8 w-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Mode B: Each member pays individually */}
              <button
                type="button"
                onClick={() => setBillingMode("member_pays")}
                className={`w-full text-left rounded-2xl p-3.5 border-2 transition flex items-start gap-3 ${
                  billingMode === "member_pays"
                    ? "border-[#2038E2] bg-[#EBF4FF]/55"
                    : "border-slate-200/80 hover:border-slate-300 bg-white"
                }`}
              >
                <span
                  className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    billingMode === "member_pays"
                      ? "border-[#2038E2] bg-[#2038E2] text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {billingMode === "member_pays" && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-xs sm:text-sm font-bold text-[#1A1A1A] inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-[#FF5A00]" />
                    Each Member Pays Individually
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    You pay {formatNaira(GROUP_SEAT_PRICE_NGN)}/mo for yourself.
                    Every invited member pays their own{" "}
                    {formatNaira(GROUP_SEAT_PRICE_NGN)}/mo when accepting the
                    invite.
                  </p>
                </div>
              </button>
            </div>

            {/* Summary Bar */}
            <div className="rounded-2xl bg-[#1A1A1A] text-white px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                  Due today (Monthly)
                </div>
                <div className="text-xs text-white/80 mt-0.5">
                  {payableSeats} seat{payableSeats === 1 ? "" : "s"} ×{" "}
                  {formatNaira(GROUP_SEAT_PRICE_NGN)}/mo
                </div>
              </div>
              <div className="text-xl font-bold tabular-nums">
                {formatNaira(totalNgn)}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Secured by Flutterwave
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !groupName.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-5 py-2.5 text-xs font-bold shadow-sm transition disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Pay {formatNaira(totalNgn)} &amp; Create
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
