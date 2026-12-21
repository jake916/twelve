"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { sileo } from "sileo";
import { saveBusinessProfileAction } from "@/app/actions/ai";
import { STORY_GENRES, createStoryJukebox } from "@/lib/ai/storyMusic";
import { TwelveMark } from "@/components/TwelveLogo";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  Pencil,
  RotateCcw,
  Loader2,
  TrendingUp,
  Briefcase,
  Target,
  Clock,
  Users,
  Megaphone,
  Coins,
  Zap,
  Volume2,
  VolumeX,
  Music,
  SkipForward,
} from "lucide-react";

const TOTAL_STEPS = 8;

const INTRO_BEATS = [
  {
    text: "Hi, I'm Twelve.",
    showMark: true,
    durationMs: 3600,
  },
  {
    text: "Your personal Growth & Money Coach.",
    durationMs: 4000,
  },
  {
    text: "Come teach me how you make money.",
    durationMs: 4000,
  },
  {
    text: "So I can turn ambitious goals into realistic pricing, income math, and weekly actions.",
    smaller: true,
    durationMs: 5000,
  },
];

// Vibrant animated multi-stop gradients that shift per slide (Spotify Wrapped vibe)
const SLIDE_GRADIENTS = {
  "-1": "linear-gradient(135deg, #1A1A1A 0%, #2038E2 46%, #007BFF 82%, #FF5A00 100%)",
  0: "linear-gradient(135deg, #1A1A1A 0%, #2038E2 42%, #FF5A00 82%, #1A1A1A 100%)",
  1: "linear-gradient(135deg, #2038E2 0%, #007BFF 45%, #6D28D9 100%)",
  2: "linear-gradient(135deg, #1A1A1A 0%, #7C2D12 45%, #FF5A00 100%)",
  3: "linear-gradient(135deg, #FF5A00 0%, #E11D48 50%, #2038E2 100%)",
  4: "linear-gradient(135deg, #007BFF 0%, #2038E2 50%, #0F172A 100%)",
  5: "linear-gradient(135deg, #312E81 0%, #2038E2 48%, #FF5A00 100%)",
  6: "linear-gradient(135deg, #0284C7 0%, #2038E2 52%, #7C3AED 100%)",
  7: "linear-gradient(135deg, #EA580C 0%, #FF5A00 40%, #1E1B4B 100%)",
  8: "linear-gradient(135deg, #1A1A1A 0%, #2038E2 52%, #007BFF 100%)",
  9: "linear-gradient(135deg, #007BFF 0%, #2038E2 38%, #FF5A00 76%, #1A1A1A 100%)",
};

const EARNER_CARDS = [
  {
    value: "Business Owner",
    tagline: "Running my own business or brand",
  },
  {
    value: "Salaried & Business Owner",
    tagline: "Full-time job + running a business",
  },
  {
    value: "Freelancer / Agency",
    tagline: "Client projects, retainers, or consulting",
  },
  {
    value: "Salaried + Side Hustle",
    tagline: "9–5 paycheck + growing a side income",
  },
  {
    value: "Creator",
    tagline: "Content, digital products, or community",
  },
  {
    value: "Salaried",
    tagline: "Fixed monthly salary & career growth",
  },
  {
    value: "Student",
    tagline: "In school, building skills or early income",
  },
];

const PRICING_CHIPS = [
  "Per order / product",
  "Per project",
  "Monthly retainers",
  "Hourly / session rate",
  "Fixed monthly salary",
  "Commission / allowance",
];

const CUSTOMER_CHIPS = [
  "Everyday consumers",
  "Small businesses",
  "Busy professionals",
  "Corporate / B2B",
  "Students & youth",
  "Online shoppers",
];

const CHANNEL_CHIPS = [
  "Instagram",
  "WhatsApp",
  "Word of mouth / Referrals",
  "LinkedIn",
  "TikTok / YouTube",
  "Walk-ins / Physical store",
  "Website / Google",
];

const HOURS_CHIPS = [
  "2–4 hours/week",
  "5–10 hours/week",
  "10–20 hours/week",
  "Full-time focus",
];

const GROWTH_GOAL_CHIPS = [
  "More consistent leads & sales",
  "Higher-paying clients or pricing",
  "Predictable recurring income",
  "Launch a new product or offer",
  "Grow a profitable side income",
];

function getAdaptiveCopy(earnerType) {
  if (earnerType === "Student") {
    return {
      step2Title: "What are you studying, building, or exploring?",
      step2Sub: "Your course, skill, or early side project.",
      step2Placeholder: "e.g. Computer Science student doing freelance design",
      step3Title: "What skills, services, or products can you offer?",
      step3Placeholder: "e.g. Tutoring, graphic design, video editing, reselling accessories",
      step4Title: "How do you currently earn or charge?",
      step4Placeholder: "e.g. Allowance + 25,000 per freelance gig (~3 gigs/month)",
      step5Title: "Who usually pays you or buys from you?",
      step6Title: "How do people find out about what you do?",
    };
  }
  if (earnerType === "Salaried") {
    return {
      step2Title: "What's your role or profession?",
      step2Sub: "Helps Twelve AI tailor career & extra-income ideas.",
      step2Placeholder: "e.g. Product Manager, Nurse, Software Engineer, Accountant",
      step3Title: "What valuable skills do you bring to the table?",
      step3Placeholder: "e.g. Financial modeling, UI design, operations, project management",
      step4Title: "How does your pay structure work?",
      step4Placeholder: "e.g. Fixed monthly salary + occasional performance bonus",
      step5Title: "If you added extra income, who would you serve?",
      step6Title: "Where do you already have a network or visibility?",
    };
  }
  return {
    step2Title: "What's your business, craft, or profession?",
    step2Sub: "Keep it simple. One line is plenty.",
    step2Placeholder: "e.g. Fashion boutique, Design studio, Logistics company, Bakery",
    step3Title: "What products or services do you sell?",
    step3Placeholder: "e.g. Custom outfits, brand identity packages, catering, retail goods",
    step4Title: "How do you price, and roughly what's your monthly volume?",
    step4Placeholder: "e.g. 50,000 per order (~20 orders/mo) or 250,000/mo retainers",
    step5Title: "Who buys from you today?",
    step6Title: "How do customers usually find you?",
  };
}

function getAiInterstitial(nextStep, draft) {
  const e = draft.earnerType || "your path";
  switch (nextStep) {
    case 2:
      if (e === "Salaried & Business Owner") {
        return {
          kicker: "1 down · 7 to go",
          headline: "Love that! Having both a salary and a business gives you two strong levers.",
        };
      }
      if (e === "Student") {
        return {
          kicker: "1 down · 7 to go",
          headline: "Starting early is a massive unfair advantage. Let's build around you.",
        };
      }
      return {
        kicker: "1 down · 7 to go",
        headline: `Awesome! ${e} gives us a clear lens for your numbers.`,
      };
    case 3:
      return {
        kicker: "2 down · 6 to go",
        headline: draft.businessName
          ? `Got it! "${draft.businessName}". Now let's map out what brings the money in.`
          : "Nice pace! Next up: what you offer or deliver.",
      };
    case 4:
      return {
        kicker: "3 down · 5 to go",
        headline: "Knowing how you price lets me do real revenue math instead of guesswork.",
      };
    case 5:
      return {
        kicker: "Halfway there!",
        headline: "You're flying through this. Now tell me who buys from you.",
      };
    case 6:
      return {
        kicker: "5 down · 3 to go",
        headline: "Sharp. Let's see where your customers and opportunities come from.",
      };
    case 7:
      return {
        kicker: "Almost there · 2 left",
        headline: "Knowing your time and margin keeps every growth plan realistic.",
      };
    case 8:
      return {
        kicker: "Final question!",
        headline: "One last step to unlock your personalized Twelve AI Growth Card.",
      };
    default:
      return null;
  }
}

function appendChipValue(current, chip) {
  const parts = String(current || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const exists = parts.some((p) => p.toLowerCase() === chip.toLowerCase());
  if (exists) {
    return parts.filter((p) => p.toLowerCase() !== chip.toLowerCase()).join(", ");
  }
  return [...parts, chip].join(", ");
}

function hasChip(current, chip) {
  return String(current || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .includes(chip.toLowerCase());
}

/**
 * Full-screen Spotify Wrapped × Typeform Business & Income Profile Story.
 * Features animated shifting colorful gradients, kinetic intro beats, staggered
 * text & input reveals, ambient soundtrack with mute toggle, and partial auto-save.
 */
export function BusinessProfileStory({
  spaceId,
  initialProfile,
  forceStartFresh = false,
  onProfileChange,
  onFinishToChat,
  onClose,
}) {
  const existing = initialProfile && typeof initialProfile === "object" ? initialProfile : {};
  const savedStep = Number(existing.setupStep) || 0;
  const isReturningPartial =
    !forceStartFresh && !existing.setupCompleted && savedStep > 0 && savedStep <= TOTAL_STEPS;

  const [slide, setSlide] = useState(-1); // -1 = pick vibe, 0 = kinetic intro or welcome back, 1..8 = questions, 9 = finale card
  const [introBeat, setIntroBeat] = useState(isReturningPartial ? INTRO_BEATS.length : 0);
  const [interstitial, setInterstitial] = useState(null); // { kicker, headline, targetSlide }
  const [soundOn, setSoundOn] = useState(true);
  const [nowPlaying, setNowPlaying] = useState(null); // { genreId, genreLabel, title }
  const [saving, setSaving] = useState(false);

  const audioRef = useRef(null);

  const [draft, setDraft] = useState({
    earnerType: existing.earnerType || "",
    businessName: existing.businessName || "",
    whatYouSell: existing.whatYouSell || "",
    pricingModel: existing.pricingModel || "",
    targetCustomers: existing.targetCustomers || "",
    acquisitionChannels: existing.acquisitionChannels || "",
    profitMargin: existing.profitMargin || "",
    weeklyGrowthHours: existing.weeklyGrowthHours || "",
    growthGoal: existing.growthGoal || "",
  });

  const adaptive = getAdaptiveCopy(draft.earnerType);
  const pctSaved = Math.min(95, Math.max(12, Math.round((savedStep / TOTAL_STEPS) * 100)));

  // Curated genre jukebox lifecycle
  useEffect(() => {
    const jukebox = createStoryJukebox();
    jukebox.onTrackChange((info) => setNowPlaying(info));
    audioRef.current = jukebox;
    return () => {
      jukebox.stop();
      audioRef.current = null;
    };
  }, []);

  // Kinetic intro auto-advance with comfortable reading durations
  useEffect(() => {
    if (slide !== 0 || isReturningPartial || introBeat >= INTRO_BEATS.length) {
      return;
    }
    const ms = INTRO_BEATS[introBeat]?.durationMs || 4000;
    const timer = window.setTimeout(() => {
      setIntroBeat((b) => b + 1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [slide, isReturningPartial, introBeat]);

  // Full-screen motivation interstitial auto-advance between questions
  useEffect(() => {
    if (!interstitial) return;
    const timer = window.setTimeout(() => {
      const target = interstitial.targetSlide;
      setInterstitial(null);
      setSlide(target);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [interstitial]);

  function handlePickGenre(genreId) {
    audioRef.current?.playGenre(genreId);
    setSoundOn(genreId !== "silent");
    setSlide(0);
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    audioRef.current?.setMuted(!next);
  }

  function playTap() {
    audioRef.current?.playChime("tap");
  }

  async function persistProgress(nextDraft, nextStep, completed) {
    const payload = {
      ...nextDraft,
      setupStep: nextStep,
      setupCompleted: completed,
    };
    const res = await saveBusinessProfileAction(spaceId, payload);
    if (res?.ok && res.businessProfile) {
      onProfileChange?.(res.businessProfile);
    }
    return res;
  }

  async function handleNext() {
    if (slide === 0) {
      audioRef.current?.playChime("next");
      setSlide(isReturningPartial ? savedStep : 1);
      return;
    }

    if (slide === 1 && !draft.earnerType) {
      sileo.info({ title: "Pick the option that fits you best to continue" });
      return;
    }

    if (slide < TOTAL_STEPS) {
      const nextStep = slide + 1;
      audioRef.current?.playChime("next");
      persistProgress(draft, nextStep, Boolean(existing.setupCompleted));
      const beat = getAiInterstitial(nextStep, draft);
      if (beat) {
        setInterstitial({ ...beat, targetSlide: nextStep });
      } else {
        setSlide(nextStep);
      }
      return;
    }

    setSaving(true);
    try {
      const res = await persistProgress(draft, TOTAL_STEPS, true);
      if (res?.error) {
        sileo.error({ title: res.error });
        return;
      }
      audioRef.current?.playChime("finale");
      setSlide(9);
      sileo.success({
        title: "Your Business & Income Profile is ready!",
        description: "Twelve AI will now tailor revenue math and plans directly to you.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndExit() {
    if (slide >= 1 && slide <= TOTAL_STEPS) {
      persistProgress(draft, slide, Boolean(existing.setupCompleted));
    }
    onClose?.();
  }

  function handleBack() {
    playTap();
    if (slide > 1 && slide <= TOTAL_STEPS) {
      setSlide(slide - 1);
    } else if (slide === 9) {
      setSlide(TOTAL_STEPS);
    } else if (slide === 1) {
      setIntroBeat(INTRO_BEATS.length);
      setSlide(0);
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (slide >= 1 && slide <= TOTAL_STEPS) {
          saveBusinessProfileAction(spaceId, {
            ...draft,
            setupStep: slide,
            setupCompleted: Boolean(existing.setupCompleted),
          }).then((res) => {
            if (res?.ok && res.businessProfile) {
              onProfileChange?.(res.businessProfile);
            }
          });
        }
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slide, draft, spaceId, existing.setupCompleted, onProfileChange, onClose]);

  const activeIntro = INTRO_BEATS[introBeat];

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col text-white overflow-hidden wrapped-bg-animated transition-all duration-700"
      style={{
        backgroundImage:
          SLIDE_GRADIENTS[interstitial ? interstitial.targetSlide : slide] ||
          SLIDE_GRADIENTS[0],
      }}
    >
      {/* Floating Glowing Aurora Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#FFE6D0]/25 blur-3xl wrapped-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-[#FF5A00]/30 blur-3xl wrapped-orb"
        style={{ animationDelay: "2.5s" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full bg-[#007BFF]/20 blur-3xl wrapped-orb"
        style={{ animationDelay: "5s" }}
      />

      {/* Subtle dark vignette for crisp text readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/20"
      />

      {/* Top Story Progress Bars + Sound & Exit Controls */}
      <div className="relative z-10 px-4 sm:px-8 pt-4 pb-2 shrink-0 space-y-3">
        <div className="max-w-3xl mx-auto flex items-center gap-1.5">
          {Array.from({ length: TOTAL_STEPS }, (_, idx) => {
            const stepNum = idx + 1;
            const filled = slide === 9 || slide > stepNum;
            const active = slide === stepNum;
            return (
              <div
                key={stepNum}
                className="h-1.5 flex-1 rounded-full overflow-hidden bg-white/25"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${filled
                    ? "w-full bg-white"
                    : active
                      ? "w-1/2 bg-[#FFE6D0]"
                      : "w-0"
                    }`}
                />
              </div>
            );
          })}
        </div>

        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <TwelveMark size={28} />
            <span className="text-xs font-bold tracking-tight text-white">
              Twelve AI
            </span>
            {slide >= 1 && slide <= TOTAL_STEPS && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-white">
                Step {slide} of {TOTAL_STEPS}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {nowPlaying && (
              <div className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-white/15 backdrop-blur-md text-white">
                <Music className="h-3.5 w-3.5 text-[#FFE6D0] shrink-0" />
                <span className="hidden sm:inline max-w-[140px] truncate">
                  {nowPlaying.genreLabel}: {nowPlaying.title}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioRef.current?.nextTrack();
                  }}
                  title="Next track"
                  aria-label="Next track"
                  className="h-6 w-6 rounded-full hover:bg-white/20 flex items-center justify-center transition"
                >
                  <SkipForward className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSound();
                  }}
                  aria-label={soundOn ? "Mute soundtrack" : "Unmute soundtrack"}
                  title={soundOn ? "Turn sound off" : "Turn sound on"}
                  className="h-6 w-6 rounded-full hover:bg-white/20 flex items-center justify-center transition"
                >
                  {soundOn ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-white/70" />
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSaveAndExit();
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition"
            >
              <span>{slide >= 1 && slide <= TOTAL_STEPS ? "Save & exit" : "Close"}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Story Stage */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 flex items-center justify-center">
        <div className="w-full max-w-2xl mx-auto">
          {/* SLIDE -1: PICK YOUR MUSIC VIBE */}
          {slide === -1 && (
            <div key="pick-vibe" className="space-y-7 text-center">
              <div className="space-y-3">
                <div className="wrapped-text-in inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-4 py-1.5 text-xs font-semibold text-[#FFE6D0]">
                  <Music className="h-3.5 w-3.5 text-[#FF5A00]" />
                  Set the soundtrack
                </div>
                <h1
                  className="wrapped-text-in text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
                  style={{ animationDelay: "80ms" }}
                >
                  Pick your vibe before we start.
                </h1>
                <p
                  className="wrapped-text-in text-sm sm:text-base text-white/80"
                  style={{ animationDelay: "140ms" }}
                >
                  Choose a sound to play while you build your profile. You can mute or skip anytime.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left max-w-xl mx-auto">
                {STORY_GENRES.map((genre, i) => (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => handlePickGenre(genre.id)}
                    style={{ animationDelay: `${180 + i * 45}ms` }}
                    className="wrapped-card-in group rounded-2xl p-4 bg-white/12 hover:bg-white text-white hover:text-[#1A1A1A] border border-white/20 hover:border-white backdrop-blur-md transition-all active:scale-95 flex flex-col justify-between gap-2 shadow-lg"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{genre.label}</span>
                      {genre.id === "silent" ? (
                        <VolumeX className="h-4 w-4 text-white/70 group-hover:text-slate-500" />
                      ) : (
                        <Music className="h-4 w-4 text-[#FFE6D0] group-hover:text-[#2038E2]" />
                      )}
                    </div>
                    <span className="text-xs text-white/75 group-hover:text-slate-500">
                      {genre.tagline}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 0: KINETIC SPOTIFY WRAPPED INTRO OR WELCOME BACK */}
          {slide === 0 && (
            <div className="min-h-[340px] flex flex-col items-center justify-center text-center">
              {isReturningPartial ? (
                <div key="welcome-back" className="space-y-6 max-w-xl mx-auto">
                  <div className="wrapped-text-in inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-4 py-1.5 text-xs font-semibold text-[#FFE6D0]">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF5A00]" />
                    Welcome back · {pctSaved}% complete
                  </div>
                  <h1
                    className="wrapped-text-in text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
                    style={{ animationDelay: "90ms" }}
                  >
                    Let&apos;s pick up right where you left off.
                  </h1>
                  <p
                    className="wrapped-text-in text-sm sm:text-base text-white/80 leading-relaxed"
                    style={{ animationDelay: "160ms" }}
                  >
                    Your answers so far are saved. Ready for{" "}
                    <strong className="text-white">
                      Step {savedStep} of {TOTAL_STEPS}
                    </strong>
                    ?
                  </p>
                  <div
                    className="wrapped-card-in flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"
                    style={{ animationDelay: "230ms" }}
                  >
                    <button
                      type="button"
                      onClick={handleNext}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#FFE6D0] text-[#1A1A1A] px-7 py-3.5 text-sm font-bold shadow-xl transition active:scale-95"
                    >
                      Continue from Step {savedStep}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setSlide(1);
                      }}
                      className="rounded-full px-5 py-3 text-xs font-semibold text-white/80 hover:text-white hover:bg-white/15 transition"
                    >
                      Start from Step 1
                    </button>
                  </div>
                </div>
              ) : introBeat < INTRO_BEATS.length ? (
                <div
                  key={`beat-${introBeat}`}
                  onClick={() => {
                    playTap();
                    setIntroBeat((b) => b + 1);
                  }}
                  className="cursor-pointer select-none space-y-6 max-w-xl mx-auto py-8"
                >
                  <div
                    className="wrapped-beat space-y-5"
                    style={{ animationDuration: `${activeIntro.durationMs}ms` }}
                  >
                    {activeIntro.showMark && (
                      <div className="flex justify-center">
                        <div className="p-3 rounded-3xl bg-white/15 backdrop-blur-md shadow-2xl">
                          <TwelveMark size={52} />
                        </div>
                      </div>
                    )}
                    <h1
                      className={`font-bold tracking-tight leading-[1.1] drop-shadow-sm ${activeIntro.smaller
                        ? "text-2xl sm:text-4xl"
                        : "text-4xl sm:text-6xl"
                        }`}
                    >
                      {activeIntro.text}
                    </h1>
                  </div>
                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playTap();
                        setIntroBeat(INTRO_BEATS.length);
                      }}
                      className="text-[11px] font-semibold uppercase tracking-widest text-white/60 hover:text-white transition"
                    >
                      Tap to skip intro →
                    </button>
                  </div>
                </div>
              ) : (
                <div key="intro-cta" className="space-y-7 max-w-lg mx-auto">
                  <div className="wrapped-card-in flex justify-center">
                    <div className="p-3.5 rounded-3xl bg-white/15 backdrop-blur-md border border-white/25 shadow-2xl">
                      <TwelveMark size={56} />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <h1
                      className="wrapped-text-in text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]"
                      style={{ animationDelay: "80ms" }}
                    >
                      Ready? Takes 60 seconds.
                    </h1>
                    <p
                      className="wrapped-text-in text-sm sm:text-base text-white/80"
                      style={{ animationDelay: "150ms" }}
                    >
                      8 quick story questions, auto-saved as you go.
                    </p>
                  </div>
                  <div
                    className="wrapped-card-in flex flex-col items-center gap-3 pt-1"
                    style={{ animationDelay: "220ms" }}
                  >
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#FFE6D0] text-[#1A1A1A] px-8 py-4 text-sm sm:text-base font-bold shadow-2xl transition active:scale-95"
                    >
                      Build my profile
                      <ArrowRight className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setIntroBeat(0);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white transition"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Replay intro
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* INTERSTITIAL MOTIVATION SLIDE BETWEEN QUESTIONS */}
          {interstitial && (
            <div
              key={`interstitial-${interstitial.targetSlide}`}
              onClick={() => {
                playTap();
                const target = interstitial.targetSlide;
                setInterstitial(null);
                setSlide(target);
              }}
              className="min-h-[340px] flex flex-col items-center justify-center text-center cursor-pointer select-none py-8"
            >
              <div
                className="wrapped-beat space-y-5 max-w-xl mx-auto"
                style={{ animationDuration: "3200ms" }}
              >
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#FFE6D0]">
                  <Sparkles className="h-3.5 w-3.5 text-[#FF5A00]" />
                  {interstitial.kicker}
                </div>
                <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12] drop-shadow-sm">
                  {interstitial.headline}
                </h2>
              </div>
              <div className="pt-6">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                  Tap to continue →
                </span>
              </div>
            </div>
          )}

          {/* SLIDES 1–8: STAGGERED ONE-QUESTION-AT-A-TIME STORY */}
          {!interstitial && slide >= 1 && slide <= TOTAL_STEPS && (
            <div key={`slide-${slide}`} className="space-y-6">

              {/* STEP 1: HOW DO YOU EARN? */}
              {slide === 1 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "60ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      First up, how do you earn right now?
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      Tap the one that matches your current reality best.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {EARNER_CARDS.map((card, i) => {
                      const selected = draft.earnerType === card.value;
                      return (
                        <button
                          key={card.value}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({ ...d, earnerType: card.value }));
                          }}
                          style={{ animationDelay: `${110 + i * 45}ms` }}
                          className={`wrapped-card-in text-left rounded-2xl p-4 border backdrop-blur-md transition-all flex items-start justify-between gap-3 active:scale-[0.98] ${selected
                            ? "bg-white text-[#1A1A1A] border-white shadow-xl scale-[1.02]"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/20"
                            }`}
                        >
                          <div>
                            <div className="text-sm font-bold">{card.value}</div>
                            <div
                              className={`text-xs mt-0.5 ${selected ? "text-slate-500" : "text-white/75"
                                }`}
                            >
                              {card.tagline}
                            </div>
                          </div>
                          {selected && (
                            <span className="h-5 w-5 rounded-full bg-[#2038E2] text-white flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: BUSINESS / PROFESSION / FOCUS */}
              {slide === 2 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {adaptive.step2Title}
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      {adaptive.step2Sub}
                    </p>
                  </div>
                  <input
                    type="text"
                    autoFocus
                    value={draft.businessName}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, businessName: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleNext();
                      }
                    }}
                    placeholder={adaptive.step2Placeholder}
                    style={{ animationDelay: "180ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white focus:bg-white/20 px-5 py-4 text-base sm:text-lg text-white placeholder:text-white/50 focus:outline-none transition"
                  />
                </div>
              )}

              {/* STEP 3: WHAT YOU SELL / DELIVER */}
              {slide === 3 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {adaptive.step3Title}
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      List your main products, services, or skills in plain words.
                    </p>
                  </div>
                  <textarea
                    rows={3}
                    autoFocus
                    value={draft.whatYouSell}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, whatYouSell: e.target.value }))
                    }
                    placeholder={adaptive.step3Placeholder}
                    style={{ animationDelay: "180ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white focus:bg-white/20 px-5 py-4 text-base text-white placeholder:text-white/55 focus:outline-none resize-none transition"
                  />
                </div>
              )}

              {/* STEP 4: PRICING & MONTHLY VOLUME */}
              {slide === 4 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {adaptive.step4Title}
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      Tap a quick style or type your rough prices and monthly volume.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRICING_CHIPS.map((chip, i) => {
                      const active = hasChip(draft.pricingModel, chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({
                              ...d,
                              pricingModel: appendChipValue(d.pricingModel, chip),
                            }));
                          }}
                          style={{ animationDelay: `${130 + i * 35}ms` }}
                          className={`wrapped-card-in rounded-full px-3.5 py-2 text-xs font-semibold border backdrop-blur-md transition active:scale-95 ${active
                            ? "bg-white text-[#2038E2] border-white shadow-md"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/25"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={draft.pricingModel}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, pricingModel: e.target.value }))
                    }
                    placeholder={adaptive.step4Placeholder}
                    style={{ animationDelay: "260ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white px-5 py-4 text-base text-white placeholder:text-white/50 focus:outline-none resize-none transition"
                  />
                </div>
              )}

              {/* STEP 5: TARGET CUSTOMERS */}
              {slide === 5 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {adaptive.step5Title}
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      Tap all that apply, or type your exact audience.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOMER_CHIPS.map((chip, i) => {
                      const active = hasChip(draft.targetCustomers, chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({
                              ...d,
                              targetCustomers: appendChipValue(
                                d.targetCustomers,
                                chip
                              ),
                            }));
                          }}
                          style={{ animationDelay: `${130 + i * 35}ms` }}
                          className={`wrapped-card-in rounded-full px-4 py-2 text-xs font-semibold border backdrop-blur-md transition active:scale-95 ${active
                            ? "bg-white text-[#1A1A1A] border-white shadow-md"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/25"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={draft.targetCustomers}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        targetCustomers: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleNext();
                      }
                    }}
                    placeholder="e.g. Young professionals, local SMEs, wedding clients..."
                    style={{ animationDelay: "260ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white px-5 py-4 text-base text-white placeholder:text-white/50 focus:outline-none transition"
                  />
                </div>
              )}

              {/* STEP 6: ACQUISITION CHANNELS */}
              {slide === 6 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {adaptive.step6Title}
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      Pick your main channels so I focus on what already works for you.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {CHANNEL_CHIPS.map((chip, i) => {
                      const active = hasChip(draft.acquisitionChannels, chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({
                              ...d,
                              acquisitionChannels: appendChipValue(
                                d.acquisitionChannels,
                                chip
                              ),
                            }));
                          }}
                          style={{ animationDelay: `${130 + i * 35}ms` }}
                          className={`wrapped-card-in rounded-full px-4 py-2 text-xs font-semibold border backdrop-blur-md transition active:scale-95 ${active
                            ? "bg-white text-[#2038E2] border-white shadow-md"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/25"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={draft.acquisitionChannels}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        acquisitionChannels: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleNext();
                      }
                    }}
                    placeholder="Add any other channels..."
                    style={{ animationDelay: "280ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white px-5 py-4 text-base text-white placeholder:text-white/50 focus:outline-none transition"
                  />
                </div>
              )}

              {/* STEP 7: GROWTH HOURS + ROUGH MARGIN */}
              {slide === 7 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      How much time can you put into growing your income?
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      Plus an optional rough guess of your business costs / profit margin.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {HOURS_CHIPS.map((chip, i) => {
                      const active = draft.weeklyGrowthHours === chip;
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({ ...d, weeklyGrowthHours: chip }));
                          }}
                          style={{ animationDelay: `${130 + i * 45}ms` }}
                          className={`wrapped-card-in rounded-full px-4 py-2.5 text-xs font-bold border backdrop-blur-md transition active:scale-95 ${active
                            ? "bg-white text-[#1A1A1A] border-white shadow-md"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/25"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <div className="wrapped-card-in" style={{ animationDelay: "260ms" }}>
                    <label className="block text-xs font-bold text-white/85 mb-1.5">
                      Rough business costs / profit margin (optional)
                    </label>
                    <input
                      type="text"
                      value={draft.profitMargin}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, profitMargin: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleNext();
                        }
                      }}
                      placeholder="e.g. ~30% goes to materials/delivery, or ~70% profit margin"
                      className="w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white px-5 py-3.5 text-sm text-white placeholder:text-white/50 focus:outline-none transition"
                    />
                  </div>
                </div>
              )}

              {/* STEP 8: BIGGEST GROWTH GOAL / BOTTLENECK */}
              {slide === 8 && (
                <div className="space-y-5">
                  <div className="wrapped-text-in" style={{ animationDelay: "80ms" }}>
                    <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                      Last one: what&apos;s your #1 growth goal or bottleneck?
                    </h2>
                    <p className="text-sm text-white/80 mt-2">
                      What would move the needle most for your income this year?
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {GROWTH_GOAL_CHIPS.map((chip, i) => {
                      const active = hasChip(draft.growthGoal, chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playTap();
                            setDraft((d) => ({
                              ...d,
                              growthGoal: appendChipValue(d.growthGoal, chip),
                            }));
                          }}
                          style={{ animationDelay: `${130 + i * 40}ms` }}
                          className={`wrapped-card-in rounded-full px-4 py-2 text-xs font-semibold border backdrop-blur-md transition active:scale-95 ${active
                            ? "bg-white text-[#2038E2] border-white shadow-md"
                            : "bg-white/12 hover:bg-white/22 text-white border-white/25"
                            }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={draft.growthGoal}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, growthGoal: e.target.value }))
                    }
                    placeholder="Or describe your biggest income challenge in your own words..."
                    style={{ animationDelay: "280ms" }}
                    className="wrapped-card-in w-full rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 focus:border-white px-5 py-4 text-base text-white placeholder:text-white/50 focus:outline-none resize-none transition"
                  />
                </div>
              )}

              {/* Bottom Navigation Row */}
              <div
                className="wrapped-card-in flex items-center justify-between gap-3 pt-4"
                style={{ animationDelay: "300ms" }}
              >
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>

                <div className="flex items-center gap-2">
                  {slide > 1 && slide < TOTAL_STEPS && (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="rounded-full px-4 py-2.5 text-xs font-semibold text-white/75 hover:text-white transition"
                    >
                      Skip for now
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#FFE6D0] text-[#1A1A1A] px-6 py-3 text-xs sm:text-sm font-bold shadow-xl transition active:scale-95 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {slide === TOTAL_STEPS ? "Finish & Unlock Card" : "Next"}
                    {!saving && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 9: WRAPPED FINALE SUMMARY CARD */}
          {slide === 9 && (
            <div key="finale" className="space-y-6 text-center">
              <div className="wrapped-text-in inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md text-white px-4 py-1.5 text-xs font-bold">
                <Check className="h-3.5 w-3.5" />
                Profile Unlocked
              </div>

              <h2
                className="wrapped-text-in text-3xl sm:text-5xl font-bold tracking-tight"
                style={{ animationDelay: "80ms" }}
              >
                Your Twelve AI Growth Card
              </h2>

              <div
                className="wrapped-card-in rounded-[28px] p-[2px] bg-white/30 text-left shadow-2xl"
                style={{ animationDelay: "160ms" }}
              >
                <div className="rounded-[26px] bg-[#1A1A1A]/90 backdrop-blur-xl p-6 sm:p-7 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-[#FF5A00]/25 text-[#FFE6D0] px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                        {draft.earnerType || "Builder"}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-bold text-white mt-2">
                        {draft.businessName || "Your Income Engine"}
                      </h3>
                    </div>
                    <TwelveMark size={38} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {draft.whatYouSell && (
                      <div className="rounded-2xl bg-white/8 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          What You Offer
                        </div>
                        <div className="text-white/95 mt-1 leading-relaxed">
                          {draft.whatYouSell}
                        </div>
                      </div>
                    )}
                    {draft.pricingModel && (
                      <div className="rounded-2xl bg-white/8 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          Pricing &amp; Volume
                        </div>
                        <div className="text-white/95 mt-1 leading-relaxed">
                          {draft.pricingModel}
                        </div>
                      </div>
                    )}
                    {draft.weeklyGrowthHours && (
                      <div className="rounded-2xl bg-white/8 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          Growth Capacity
                        </div>
                        <div className="text-white/95 mt-1 font-semibold">
                          {draft.weeklyGrowthHours}
                        </div>
                      </div>
                    )}
                    {draft.growthGoal && (
                      <div className="rounded-2xl bg-white/8 p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          #1 Growth Focus
                        </div>
                        <div className="text-white/95 mt-1 leading-relaxed">
                          {draft.growthGoal}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div
                className="wrapped-card-in flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"
                style={{ animationDelay: "260ms" }}
              >
                <button
                  type="button"
                  onClick={onFinishToChat}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-[#FFE6D0] text-[#1A1A1A] px-7 py-3.5 text-sm font-bold shadow-xl transition active:scale-95"
                >
                  Start Coaching with My Profile
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSlide(1);
                  }}
                  className="rounded-full px-5 py-3 text-xs font-semibold text-white/80 hover:text-white hover:bg-white/15 transition"
                >
                  Review answers
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const SUMMARY_FIELDS = [
  {
    key: "earnerType",
    label: "How You Earn",
    icon: Briefcase,
    type: "select",
    options: EARNER_CARDS.map((c) => c.value),
  },
  {
    key: "businessName",
    label: "Business, Profession, or Focus",
    icon: Sparkles,
    type: "text",
    placeholder: "e.g. Fashion boutique, Design agency, or Product Manager",
  },
  {
    key: "whatYouSell",
    label: "Products, Services, or Skills",
    icon: Zap,
    type: "textarea",
    placeholder: "What you sell or deliver...",
  },
  {
    key: "pricingModel",
    label: "Pricing & Monthly Volume",
    icon: Coins,
    type: "textarea",
    placeholder: "e.g. 50,000 per order (~20 orders/mo)",
  },
  {
    key: "targetCustomers",
    label: "Target Customers",
    icon: Users,
    type: "text",
    placeholder: "Who buys from you...",
  },
  {
    key: "acquisitionChannels",
    label: "How Customers Find You",
    icon: Megaphone,
    type: "text",
    placeholder: "Instagram, referrals, WhatsApp...",
  },
  {
    key: "weeklyGrowthHours",
    label: "Weekly Growth Hours",
    icon: Clock,
    type: "text",
    placeholder: "e.g. 5–10 hours/week",
  },
  {
    key: "profitMargin",
    label: "Costs / Profit Margin",
    icon: TrendingUp,
    type: "text",
    placeholder: "e.g. ~30% goes to materials & delivery",
  },
  {
    key: "growthGoal",
    label: "#1 Growth Goal or Bottleneck",
    icon: Target,
    type: "textarea",
    placeholder: "Your biggest income focus this year...",
  },
];

/**
 * Sleek Profile Summary Card shown when the user already completed setup.
 * Supports 1-click inline editing of any single field + "Replay Guided Story".
 */
export function BusinessProfileSummary({
  spaceId,
  profile,
  onProfileChange,
  onReplayStory,
  onBackToChat,
}) {
  const [editingKey, setEditingKey] = useState(null);
  const [editingVal, setEditingVal] = useState("");
  const [isPending, startTransition] = useTransition();

  function startEdit(field) {
    setEditingKey(field.key);
    setEditingVal(profile?.[field.key] || "");
  }

  function saveField(key) {
    startTransition(async () => {
      const updated = {
        ...profile,
        [key]: editingVal.trim(),
        setupStep: TOTAL_STEPS,
        setupCompleted: true,
      };
      const res = await saveBusinessProfileAction(spaceId, updated);
      if (res?.error) {
        sileo.error({ title: res.error });
      } else {
        onProfileChange?.(res.businessProfile);
        setEditingKey(null);
        sileo.success({ title: "Profile updated!" });
      }
    });
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Wrapped Hero Banner */}
        <div className="rounded-[28px] p-[2px] bg-crossroads shadow-[0_8px_28px_rgba(32,56,226,0.12)]">
          <div className="rounded-[26px] bg-[#1A1A1A] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5A00]/20 text-[#FFE6D0] px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="h-3 w-3 text-[#FF5A00]" />
                {profile?.earnerType || "Growth Profile"}
              </span>
              <h3 className="text-2xl font-bold tracking-tight">
                {profile?.businessName || "Your Business & Income Profile"}
              </h3>
              <p className="text-xs text-white/65 max-w-md">
                Twelve AI uses these details in every chat to tailor pricing,
                revenue math, and growth blueprints. Click any card below to edit.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onReplayStory}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/12 hover:bg-white/20 text-white px-4 py-2 text-xs font-semibold transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay Guided Story
              </button>
              <button
                type="button"
                onClick={onBackToChat}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-4 py-2 text-xs font-semibold transition"
              >
                Back to Chat
              </button>
            </div>
          </div>
        </div>

        {/* 1-Click Editable Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {SUMMARY_FIELDS.map((field) => {
            const Icon = field.icon;
            const value = profile?.[field.key] || "";
            const isEditing = editingKey === field.key;
            const spanFull = field.key === "growthGoal";

            return (
              <div
                key={field.key}
                className={`rounded-2xl bg-white border transition p-4 ${spanFull ? "sm:col-span-2" : ""
                  } ${isEditing
                    ? "border-[#2038E2] ring-2 ring-[#2038E2]/15"
                    : "border-slate-200/80 hover:border-slate-300"
                  }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Icon className="h-3.5 w-3.5 text-[#2038E2]" />
                    {field.label}
                  </span>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(field)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-slate-400 hover:text-[#2038E2] hover:bg-[#EBF4FF] transition"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2.5 mt-2">
                    {field.type === "select" ? (
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setEditingVal(opt)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${editingVal === opt
                              ? "bg-[#2038E2] text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                              }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : field.type === "textarea" ? (
                      <textarea
                        rows={2}
                        autoFocus
                        value={editingVal}
                        onChange={(e) => setEditingVal(e.target.value)}
                        placeholder={field.placeholder}
                        className="w-full rounded-xl border border-slate-200 bg-[#F6F7FA] px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2038E2] resize-none"
                      />
                    ) : (
                      <input
                        type="text"
                        autoFocus
                        value={editingVal}
                        onChange={(e) => setEditingVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            saveField(field.key);
                          }
                        }}
                        placeholder={field.placeholder}
                        className="w-full rounded-xl border border-slate-200 bg-[#F6F7FA] px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2038E2]"
                      />
                    )}
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingKey(null)}
                        className="rounded-full px-3 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => saveField(field.key)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2038E2] hover:bg-[#192DC2] text-white px-3.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                      >
                        {isPending && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <p
                    onClick={() => startEdit(field)}
                    className={`text-sm leading-relaxed cursor-pointer ${value ? "text-[#1A1A1A] font-medium" : "text-slate-400 italic"
                      }`}
                  >
                    {value || "Not set yet. Click to add"}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
