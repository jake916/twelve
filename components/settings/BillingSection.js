"use client";

import { useState } from "react";
import { sileo } from "sileo";
import {
  Zap,
  CreditCard,
  ReceiptText,
  Plus,
  Loader2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { GROUP_SEAT_PRICE_NGN, formatNaira } from "@/lib/billing/plans";
import AiCreditTopUpModal from "@/components/ai/AiCreditTopUpModal";

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function describeTransaction(tx) {
  const meta = tx.meta && typeof tx.meta === "object" ? tx.meta : {};
  switch (tx.kind) {
    case "ai_credits":
      return `Twelve AI Credits (${meta.credits || 100} credits)`;
    case "group_create":
      return `Group Space: ${meta.groupName || "New Group"} (${meta.seats || 1} seat${(meta.seats || 1) === 1 ? "" : "s"})`;
    case "group_add_seats":
      return `Added ${meta.extraSeats || 1} Group Seat${(meta.extraSeats || 1) === 1 ? "" : "s"}`;
    case "group_renew":
      return `Group Space Monthly Renewal (${meta.seats || 1} seat${(meta.seats || 1) === 1 ? "" : "s"})`;
    case "member_join":
      return "Joined Group Space (Individual Seat)";
    case "member_renew":
      return "Individual Group Seat Renewal";
    default:
      return "Twelve Payment";
  }
}

export default function BillingSection({
  space,
  profile,
  userRole,
  memberCount = 1,
  myPaidUntil = null,
  transactions = [],
}) {
  const [aiCredits, setAiCredits] = useState(Number(profile?.aiCredits ?? 0));
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);

  const isGroup = space.type === "group";
  const canManageGroupBilling = userRole === "owner" || userRole === "admin";

  async function handleGroupCheckout(kind, extra = {}) {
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
        sileo.error({ title: data.error || "Could not start checkout." });
        return;
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (data.preview && data.ok) {
        sileo.success({
          title:
            kind === "group_add_seats"
              ? "Seat added!"
              : "Subscription renewed!",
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
      {/* Top 2-Card Bento Row: AI Credits Wallet + Plan / Group Subscription */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Personal AI Credits Wallet */}
        <section className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE6D0] text-[#FF5A00] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <Zap className="h-3 w-3" />
                Personal AI Wallet
              </span>
              <h2 className="text-lg font-bold text-[#1A1A1A] pt-1">
                Twelve AI Credits
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                1 credit = 1 AI reply. Your personal wallet works across your
                Personal Space and all Group Spaces. Credits never expire.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-bold text-[#1A1A1A] tabular-nums">
                {aiCredits}
              </div>
              <div className="text-[11px] text-slate-400">credits left</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              Top-ups from <strong>₦1,000</strong> (100 messages)
            </span>
            <button
              type="button"
              onClick={() => setTopUpOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-5 py-2.5 text-xs font-bold shadow-2xs transition"
            >
              <Zap className="h-3.5 w-3.5" />
              Top up credits
            </button>
          </div>
        </section>

        {/* Space Plan / Group Subscription Card */}
        <section className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between gap-5">
          {!isGroup ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFFCF6] text-emerald-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    <CheckCircle2 className="h-3 w-3" />
                    Free Forever
                  </span>
                  <h2 className="text-lg font-bold text-[#1A1A1A] pt-1">
                    Personal Space Plan
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Your personal goals, tasks, calendar, Money Planner, and
                    Funds Allocator are completely free. Upgrade only when you
                    create a shared Group Space ({formatNaira(GROUP_SEAT_PRICE_NGN)}
                    /member/mo) or top up AI credits.
                  </p>
                </div>
                <span className="h-10 w-10 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </span>
              </div>
              <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                Payments secured by Flutterwave (NGN)
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4FF] text-[#2038E2] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    <Users className="h-3 w-3" />
                    {space.billingMode === "member_pays"
                      ? "Individual Seat Billing"
                      : "Group Admin Billing"}
                  </span>
                  <h2 className="text-lg font-bold text-[#1A1A1A] pt-1">
                    {space.name} Subscription
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {space.billingMode === "member_pays"
                      ? `Each member pays ${formatNaira(GROUP_SEAT_PRICE_NGN)}/mo for their own seat.`
                      : `${memberCount} of ${Math.max(memberCount, Number(space.paidSeats) || 1)} paid seats used (${formatNaira(GROUP_SEAT_PRICE_NGN)}/seat/mo).`}
                  </p>
                </div>
                <span className="h-10 w-10 rounded-2xl bg-[#EBF4FF] text-[#2038E2] flex items-center justify-center shrink-0">
                  <CreditCard className="h-5 w-5" />
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-500">
                  {space.billingMode === "member_pays"
                    ? myPaidUntil
                      ? `Your seat renews ${formatShortDate(myPaidUntil)}`
                      : "Monthly individual seat"
                    : space.billingExpiresAt
                      ? `Group renews ${formatShortDate(space.billingExpiresAt)}`
                      : "Active group plan"}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {space.billingMode === "member_pays" ? (
                    <button
                      type="button"
                      disabled={billingLoading}
                      onClick={() => handleGroupCheckout("member_renew")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold transition disabled:opacity-60"
                    >
                      {billingLoading && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Renew Seat ({formatNaira(GROUP_SEAT_PRICE_NGN)})
                    </button>
                  ) : (
                    canManageGroupBilling && (
                      <>
                        <button
                          type="button"
                          disabled={billingLoading}
                          onClick={() =>
                            handleGroupCheckout("group_add_seats", {
                              extraSeats: 1,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-[#1A1A1A] px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5 text-[#2038E2]" />
                          Add Seat
                        </button>
                        <button
                          type="button"
                          disabled={billingLoading}
                          onClick={() => handleGroupCheckout("group_renew")}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold transition disabled:opacity-60"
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
            </>
          )}
        </section>
      </div>

      {/* Payment History & Receipts */}
      <section className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#1A1A1A]">
              Payment History &amp; Receipts
            </h2>
            <p className="text-xs text-slate-400">
              All your AI credit top-ups and Group Space payments in one place
            </p>
          </div>
          <ReceiptText className="h-4 w-4 text-slate-400" />
        </div>

        {transactions.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ReceiptText className="h-7 w-7 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-800">
              No payments yet
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Your AI credit top-ups and group membership receipts will appear
              here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => {
              const isPaid = tx.status === "completed";
              const isFailed = tx.status === "failed";
              return (
                <div
                  key={tx.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-[#1A1A1A] truncate">
                      {describeTransaction(tx)}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>{formatShortDate(tx.createdAt)}</span>
                      <span>·</span>
                      <span className="font-mono text-[10px] truncate max-w-[200px]">
                        {tx.txRef}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-sm font-bold text-[#1A1A1A] tabular-nums">
                      {formatNaira(tx.amountNgn)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        isPaid
                          ? "bg-emerald-50 text-emerald-700"
                          : isFailed
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isPaid ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : isFailed ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {isPaid ? "Paid" : isFailed ? "Failed" : "Pending"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <AiCreditTopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        spaceId={space.id}
        currentCredits={aiCredits}
        onCredited={(nextBal) => setAiCredits(nextBal)}
      />
    </div>
  );
}
