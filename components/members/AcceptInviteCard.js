"use client";

import { useState, useTransition } from "react";
import { sileo } from "sileo";
import { acceptGroupInviteAction } from "@/app/actions/members";
import { GROUP_SEAT_PRICE_NGN, formatNaira } from "@/lib/billing/plans";
import {
  Loader2,
  Users,
  ArrowRight,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

export default function AcceptInviteCard({
  token,
  groupName,
  role,
  billingMode = "free",
  seatsFull = false,
}) {
  const [isPending, startTransition] = useTransition();
  const [paying, setPaying] = useState(false);

  function handleFreeAccept() {
    startTransition(async () => {
      const res = await acceptGroupInviteAction(token);
      if (res?.error) {
        sileo.error({ title: res.error });
      }
    });
  }

  async function handlePaidJoin() {
    if (paying) return;
    setPaying(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "member_join",
          inviteToken: token,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not start payment." });
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      if (data.preview && data.spaceId) {
        sileo.success({
          title: `Welcome to ${groupName}!`,
          description: "Your monthly group membership is active.",
        });
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/spaces/${data.spaceId}`;
      }
    } catch {
      sileo.error({ title: "Network error — please try again." });
    } finally {
      setPaying(false);
    }
  }

  if (seatsFull) {
    return (
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2 text-left">
        <div className="font-bold flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          All paid seats in {groupName} are currently full
        </div>
        <p className="leading-relaxed">
          Ask the group admin to add 1 more seat ({formatNaira(GROUP_SEAT_PRICE_NGN)}
          /mo) in <strong>Members</strong>, then refresh this invite link to join.
        </p>
      </div>
    );
  }

  if (billingMode === "member_pays") {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl bg-[#FFE6D0]/60 border border-[#FF5A00]/20 p-3.5 text-xs text-slate-800 text-left space-y-1">
          <div className="font-bold text-[#1A1A1A] flex items-center justify-between">
            <span>Individual Group Membership</span>
            <span className="text-[#FF5A00] tabular-nums">
              {formatNaira(GROUP_SEAT_PRICE_NGN)} / mo
            </span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Members in <strong>{groupName}</strong> each pay their own monthly
            seat. You manage your own renewal anytime.
          </p>
        </div>

        <button
          type="button"
          disabled={paying}
          onClick={handlePaidJoin}
          className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-3 px-6 text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {paying ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CreditCard className="h-4 w-4" />
          )}
          Pay {formatNaira(GROUP_SEAT_PRICE_NGN)}/mo &amp; Join {groupName}
          {!paying && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {billingMode === "admin_pays" && (
        <div className="rounded-2xl bg-[#EFFCF6] border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center justify-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          Your seat is covered by the group admin — free to join!
        </div>
      )}

      <button
        type="button"
        disabled={isPending}
        onClick={handleFreeAccept}
        className="w-full rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white py-3 px-6 text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Users className="h-4 w-4" />
        )}
        Accept &amp; Join {groupName} ({role})
        {!isPending && <ArrowRight className="h-4 w-4" />}
      </button>
    </div>
  );
}
