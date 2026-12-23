"use client";

import { useEffect, useState } from "react";
import { Sparkles, ArrowRight, TrendingUp, Zap } from "lucide-react";
import { formatMoney } from "@/lib/constants";

/**
 * Full-width Dashboard hero banner for Twelve AI.
 * - Portland Orange (#FF5A00) while Business Profile setup is incomplete (prompts 60-sec setup).
 * - Switches live to Electric Blue (#2038E2) once setup is complete (opens Twelve AI Coach).
 */
export default function DashboardAiBanner({
  initialBusinessProfile,
  planYear,
  currency,
  hasShortfall,
  shortfallAmount,
}) {
  const [bp, setBp] = useState(
    initialBusinessProfile && typeof initialBusinessProfile === "object"
      ? initialBusinessProfile
      : {}
  );

  // Listen for live profile updates from BusinessProfileStory so the banner flips immediately
  useEffect(() => {
    const onUpdated = (e) => {
      if (e?.detail && typeof e.detail === "object") {
        setBp(e.detail);
      }
    };
    window.addEventListener("twelve:ai-profile-updated", onUpdated);
    return () =>
      window.removeEventListener("twelve:ai-profile-updated", onUpdated);
  }, []);

  const savedStep = Number(bp.setupStep) || 0;
  const isCompleted = Boolean(
    bp.setupCompleted ||
      (savedStep === 0 && (bp.whatYouSell || bp.pricingModel || bp.growthGoal))
  );
  const progressPct =
    !isCompleted && savedStep > 0
      ? Math.min(95, Math.max(12, Math.round((savedStep / 8) * 100)))
      : 0;

  function handleClick() {
    window.dispatchEvent(
      new CustomEvent("twelve:open-ai", {
        detail: { mode: isCompleted ? "chat" : "story" },
      })
    );
  }

  return (
    <section
      data-tour="dashboard-ai-banner"
      className={`relative overflow-hidden rounded-[26px] p-5 sm:p-6 text-white shadow-[0_10px_30px_rgba(32,56,226,0.14)] transition-all duration-500 ${
        isCompleted
          ? "bg-gradient-to-r from-[#2038E2] via-[#1B4CEB] to-[#007BFF]"
          : "bg-gradient-to-r from-[#FF5A00] via-[#F04E00] to-[#D93E00]"
      }`}
    >
      {/* Subtle Decorative Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/3 -bottom-16 h-40 w-40 rounded-full bg-black/10 blur-2xl"
      />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/18 backdrop-blur-xs px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            {isCompleted ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Twelve AI Coach · Ready
              </>
            ) : progressPct > 0 ? (
              <>
                <Zap className="h-3.5 w-3.5" />
                Twelve AI Setup · {progressPct}% Done
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                New · Meet Twelve AI
              </>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
            {isCompleted
              ? hasShortfall && shortfallAmount > 0
                ? `Close your ${formatMoney(shortfallAmount, currency)}/mo gap with Twelve AI`
                : `Twelve AI is ready to coach your ${planYear} goals`
              : progressPct > 0
                ? `Finish setting up Twelve AI (${progressPct}% complete)`
                : "Set up Twelve AI: your personal Growth & Money Coach"}
          </h2>

          <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
            {isCompleted
              ? "Ask for custom income-growth plans, pricing ideas, or 1-click Goal & Task Blueprints grounded in your live numbers."
              : "Take 60 seconds to teach Twelve how you earn so it can turn ambitious goals into real pricing math, income ideas, and weekly tasks."}
          </p>
        </div>

        <div className="shrink-0 flex items-center">
          <button
            type="button"
            onClick={handleClick}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#FFE6D0] text-[#1A1A1A] px-6 py-3 text-xs sm:text-sm font-bold shadow-lg transition active:scale-95"
          >
            {isCompleted ? (
              <>
                <TrendingUp className="h-4 w-4 text-[#2038E2]" />
                Open Twelve AI
              </>
            ) : progressPct > 0 ? (
              <>Continue Setup</>
            ) : (
              <>Set up Twelve AI (60 sec)</>
            )}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
