"use client";

import { useState } from "react";
import { sileo } from "sileo";
import { X, Zap, Check, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { AI_CREDIT_PACKS, formatNaira } from "@/lib/billing/plans";

/**
 * Modal for topping up personal Twelve AI credits (₦1,000 – ₦2,500).
 * Automatically redirects to Flutterwave once FLW_SECRET_KEY is configured,
 * or fulfills cleanly in Preview Mode while testing UI.
 */
export default function AiCreditTopUpModal({
  open,
  onClose,
  spaceId,
  currentCredits = 0,
  onCredited,
}) {
  const [selectedId, setSelectedId] = useState("growth");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const selectedPack =
    AI_CREDIT_PACKS.find((p) => p.id === selectedId) || AI_CREDIT_PACKS[0];

  async function handleCheckout() {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "ai_credits",
          packId: selectedPack.id,
          spaceId,
        }),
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

      // Preview mode (Flutterwave key not yet connected)
      if (data.preview && data.ok) {
        onCredited?.(
          typeof data.aiCredits === "number"
            ? data.aiCredits
            : currentCredits + selectedPack.credits
        );
        sileo.success({
          title: `+${selectedPack.credits} AI credits added!`,
          description:
            "Preview checkout completed. Connect Flutterwave keys when ready to take live payments.",
        });
        onClose?.();
      }
    } catch {
      sileo.error({ title: "Network error — please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[28px] bg-white border border-slate-200/80 shadow-2xl overflow-hidden">
        {/* Top Crossroads Strip */}
        <div className="h-1.5 w-full bg-crossroads" />

        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE6D0] text-[#FF5A00] px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                <Zap className="h-3 w-3" />
                Current balance: {currentCredits} credit
                {currentCredits === 1 ? "" : "s"}
              </div>
              <h2 className="text-xl font-bold text-[#1A1A1A] mt-2">
                Top up Twelve AI Credits
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                1 credit = 1 AI reply. Your personal wallet works across your
                Personal Space and every Group Space.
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

          {/* 3 Credit Packs */}
          <div className="space-y-2.5">
            {AI_CREDIT_PACKS.map((pack) => {
              const active = selectedId === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setSelectedId(pack.id)}
                  className={`w-full text-left rounded-2xl p-4 border-2 transition flex items-center justify-between gap-3 ${
                    active
                      ? "border-[#2038E2] bg-[#EBF4FF]/55 shadow-2xs"
                      : "border-slate-200/80 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        active
                          ? "border-[#2038E2] bg-[#2038E2] text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {active && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#1A1A1A]">
                          {pack.credits} Credits
                        </span>
                        {pack.badge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              pack.id === "power"
                                ? "bg-[#FFE6D0] text-[#FF5A00]"
                                : "bg-[#2038E2] text-white"
                            }`}
                          >
                            {pack.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {pack.tagline}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base font-bold text-[#1A1A1A] tabular-nums">
                      {formatNaira(pack.priceNgn)}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      ₦{Math.round(pack.priceNgn / pack.credits)}/msg
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[#F6F7FA] px-4 py-3 flex items-center gap-2.5 text-[11px] text-slate-600">
            <Sparkles className="h-4 w-4 text-[#2038E2] shrink-0" />
            <span>
              Credits never expire. Business Profile setup &amp; 1-click Goal
              Blueprints are always <strong>free</strong>.
            </span>
          </div>

          {/* CTA */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Secured by Flutterwave
            </span>

            <button
              type="button"
              disabled={loading}
              onClick={handleCheckout}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-6 py-3 text-xs sm:text-sm font-bold shadow-md transition disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Pay {formatNaira(selectedPack.priceNgn)} · Get {selectedPack.credits}{" "}
              Credits
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
