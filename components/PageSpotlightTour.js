"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, ArrowRight, ArrowLeft, X } from "lucide-react";
import { completePageTourAction } from "@/app/actions/onboardingTours";

const LS_KEY = "twelve_completed_tours_v1";

const PAGE_TOURS = {
  dashboard: {
    label: "Dashboard Guide",
    steps: [
      {
        target: "dashboard-ai-banner",
        title: "Meet Twelve AI",
        body: "Your personal Growth & Money Coach lives right here. Spend 60 seconds setting up your profile so Twelve can build custom pricing, income math, and 1-click task blueprints.",
      },
      {
        target: "dashboard-tasks",
        title: "My Tasks at a Glance",
        body: "Your upcoming daily and weekly action items show up here so you always know what matters today.",
      },
      {
        target: "dashboard-goals",
        title: "Goals Overview",
        body: "Track your yearly goals progress here. Tap the arrow to add goals or open any goal to break it into Q1–Q4 milestones.",
      },
      {
        target: "dashboard-savings",
        title: "Live Savings Snapshot",
        body: "Always synced with your Money Planner and Funds Allocator so you can see your true monthly savings capacity in real time.",
      },
    ],
  },
  goals: {
    label: "Goals Guide",
    steps: [
      {
        target: "goals-add-btn",
        title: "Add a Yearly Goal",
        body: "Create your key goals for the year with a clear target date, category, and priority.",
      },
      {
        target: "goals-list",
        title: "View Details & Q1–Q4 Milestones",
        body: "Click View on any goal card to break it into Q1–Q4 milestones, view its dedicated calendar, and manage tasks linked to that goal.",
      },
    ],
  },
  tasks: {
    label: "Tasks Guide",
    steps: [
      {
        target: "tasks-add-btn",
        title: "Create Daily & Weekly Tasks",
        body: "Turn big goals into checkable steps with due dates. Twelve can even send you email reminders so nothing slips.",
      },
      {
        target: "tasks-filters",
        title: "Filter by Focus or Goal",
        body: "Quickly filter between Today, Upcoming, Completed, or tasks belonging to a specific goal.",
      },
    ],
  },
  plan: {
    label: "Year Plan Guide",
    steps: [
      {
        target: "plan-view-toggle",
        title: "Switch Yearly & Monthly Views",
        body: "Jump between your 12-month overview and a focused monthly calendar view.",
      },
      {
        target: "plan-calendar-body",
        title: "Every Goal on Your Timeline",
        body: "Every goal you create appears here on its target date so you can spot busy months and pace your year.",
      },
    ],
  },
  money: {
    label: "Money Planner Guide",
    steps: [
      {
        target: "money-tabs",
        title: "Money Goals & Funds Allocator",
        body: "Use Money Goals to list what you're saving for, and switch to Funds Allocator to enter your income, name your monthly expenses, and pick a Money Principle.",
      },
      {
        target: "money-summary",
        title: "Always in Sync",
        body: "Your Monthly Expenses and Available to Save stay automatically synced with your Funds Allocator — tap either card to adjust your split.",
      },
      {
        target: "money-add-goal",
        title: "Add a Money Goal",
        body: "Set a target amount and deadline. Twelve calculates your exact monthly savings needed and alerts you if there's a shortfall.",
      },
    ],
  },
  contributions: {
    label: "Contributions Guide",
    steps: [
      {
        target: "contributions-header",
        title: "Shared Group Contributions",
        body: "Every member in this group space can log contributions toward shared money goals so everyone stays transparent and accountable.",
      },
    ],
  },
  checkin: {
    label: "Monthly Check-in Guide",
    steps: [
      {
        target: "checkin-months",
        title: "Pick Any Month to Review",
        body: "Walk through each month's savings pulse and carry over unfinished goals in 1 click.",
      },
      {
        target: "checkin-reflections",
        title: "Quick Monthly Reflections",
        body: "Answer 3 short questions about wins, lessons, and next month's focus to keep momentum all year.",
      },
    ],
  },
  settings: {
    label: "Settings Guide",
    steps: [
      {
        target: "settings-body",
        title: "Space Preferences & Year Rollover",
        body: "Manage your space currency, email reminder preferences, or roll your unfinished goals into next year when you're ready.",
      },
    ],
  },
};

function getTourKeyFromPath(pathname) {
  if (!pathname) return null;
  const parts = pathname.split("/").filter(Boolean);
  // /spaces/[spaceId] -> dashboard
  if (parts[0] !== "spaces" || !parts[1]) return null;
  if (parts.length === 2) return "dashboard";
  if (parts.length === 3 && PAGE_TOURS[parts[2]]) return parts[2];
  return null;
}

function readLocalCompleted() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCompleted(keys) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage quota errors
  }
}

export default function PageSpotlightTour({ initialCompletedTours = [] }) {
  const pathname = usePathname();
  const tourKey = getTourKeyFromPath(pathname);

  const [completed, setCompleted] = useState(() =>
    Array.isArray(initialCompletedTours) ? initialCompletedTours : []
  );
  const [activeTourKey, setActiveTourKey] = useState(null);
  const [availableSteps, setAvailableSteps] = useState([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);

  // Launch tour automatically on first visit to a page
  useEffect(() => {
    if (!tourKey) return;

    const local = readLocalCompleted();
    const alreadyDone =
      completed.includes(tourKey) || local.includes(tourKey);
    if (alreadyDone) return;

    const config = PAGE_TOURS[tourKey];
    if (!config) return;

    const timer = window.setTimeout(() => {
      const found = config.steps.filter((s) =>
        Boolean(document.querySelector(`[data-tour="${s.target}"]`))
      );
      if (found.length > 0) {
        setAvailableSteps(found);
        setStepIdx(0);
        setActiveTourKey(tourKey);
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [tourKey, completed]);

  const measureCurrentStep = useCallback(() => {
    if (!activeTourKey || activeTourKey !== tourKey || !availableSteps[stepIdx]) {
      setRect(null);
      return;
    }
    const target = availableSteps[stepIdx].target;
    const el = document.querySelector(`[data-tour="${target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
      right: r.right,
    });
  }, [activeTourKey, tourKey, availableSteps, stepIdx]);

  // Scroll spotlighted element into view and track resize/scroll
  useEffect(() => {
    if (!activeTourKey || activeTourKey !== tourKey || !availableSteps[stepIdx]) {
      return;
    }
    const target = availableSteps[stepIdx].target;
    const el = document.querySelector(`[data-tour="${target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const raf = window.requestAnimationFrame(measureCurrentStep);
    const t = window.setTimeout(measureCurrentStep, 260);

    window.addEventListener("resize", measureCurrentStep);
    window.addEventListener("scroll", measureCurrentStep, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("resize", measureCurrentStep);
      window.removeEventListener("scroll", measureCurrentStep, true);
    };
  }, [activeTourKey, tourKey, availableSteps, stepIdx, measureCurrentStep]);

  async function finishTour() {
    const key = activeTourKey;
    setActiveTourKey(null);
    setRect(null);
    if (!key) return;

    const next = Array.from(new Set([...completed, ...readLocalCompleted(), key]));
    setCompleted(next);
    writeLocalCompleted(next);
    await completePageTourAction(key);
  }

  function handleNext() {
    if (stepIdx + 1 < availableSteps.length) {
      setStepIdx((i) => i + 1);
    } else {
      finishTour();
    }
  }

  function handleBack() {
    if (stepIdx > 0) setStepIdx((i) => i - 1);
  }

  if (
    !activeTourKey ||
    activeTourKey !== tourKey ||
    !availableSteps[stepIdx] ||
    !rect
  ) {
    return null;
  }

  const step = availableSteps[stepIdx];
  const tourLabel = PAGE_TOURS[activeTourKey]?.label || "Quick Guide";
  const isLast = stepIdx === availableSteps.length - 1;

  // Smart tooltip card placement (below spotlight if room, else above, clamped horizontally)
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const cardWidth = Math.min(340, vw - 24);
  const pad = 8;

  const spaceBelow = vh - (rect.bottom + pad);
  const placeBelow = spaceBelow >= 210 || rect.top < 200;

  const rawTop = placeBelow
    ? Math.min(vh - 210, rect.bottom + pad + 12)
    : Math.max(16, rect.top - pad - 205);
  const rawLeft = Math.max(
    12,
    Math.min(vw - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2)
  );

  return (
    <div className="fixed inset-0 z-[70]" aria-modal="true" role="dialog">
      {/* Click-blocker backdrop (visual dimming comes from spotlight box-shadow) */}
      <div
        className="fixed inset-0 bg-transparent"
        onClick={finishTour}
      />

      {/* Glowing Spotlight Cutout Ring around the real UI element */}
      <div
        aria-hidden="true"
        className="fixed pointer-events-none rounded-[22px] transition-all duration-300 ease-out"
        style={{
          top: Math.max(4, rect.top - pad),
          left: Math.max(4, rect.left - pad),
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
          boxShadow:
            "0 0 0 9999px rgba(15, 23, 42, 0.58), 0 0 0 3px #2038E2, 0 0 24px rgba(32, 56, 226, 0.45)",
        }}
      />

      {/* Floating Walkthrough Popover Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          top: rawTop,
          left: rawLeft,
          width: cardWidth,
        }}
        className="fixed z-[72] rounded-[24px] bg-white border border-slate-200/90 shadow-2xl p-5 space-y-3 transition-all duration-300 ease-out"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF4FF] text-[#2038E2] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="h-3 w-3" />
            {tourLabel} · {stepIdx + 1}/{availableSteps.length}
          </span>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip tour"
            className="h-6 w-6 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#1A1A1A]">{step.title}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">{step.body}</p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={finishTour}
            className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition"
          >
            Skip guide
          </button>

          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 text-xs font-semibold transition"
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-1.5 text-xs font-semibold shadow-2xs transition"
            >
              {isLast ? "Got it!" : "Next"}
              {!isLast && <ArrowRight className="h-3 w-3" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
