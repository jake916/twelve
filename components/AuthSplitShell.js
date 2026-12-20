"use client";

import { TwelveMark } from "@/components/TwelveLogo";

/**
 * Full-width split-screen authentication layout for Twelve.
 * Brand Palette: Electric Blue (#2038E2), Bleu Ciel (#007BFF),
 * Portland Orange (#FF5A00), Beige (#FFE6D0), Charcoal (#1A1A1A).
 * - variant="user": Vibrant Crossroads Gradient wave artwork
 * - variant="admin": Deep Charcoal & Electric Blue silk-wave artwork
 */
export default function AuthSplitShell({
  children,
  badge = "twelve",
  variant = "user",
}) {
  const isAdmin = variant === "admin";

  return (
    <div className="min-h-screen w-full bg-white p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-stretch">
      {/* Left: Form Column */}
      <div className="flex flex-col justify-center px-6 sm:px-12 lg:px-20 py-10">
        {children}
      </div>

      {/* Right: Distinct Full-Height Artwork Panel */}
      <div
        className={`relative hidden md:block rounded-[28px] overflow-hidden min-h-[calc(100vh-2rem)] ${
          isAdmin ? "bg-[#1A1A1A]" : "bg-[#2038E2]"
        }`}
      >
        {isAdmin ? (
          /* Admin Artwork: Deep Charcoal, Electric Blue & subtle Portland Orange Silk Waves */
          <svg
            viewBox="0 0 600 800"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="adminBgGlow" cx="28%" cy="20%" r="88%">
                <stop offset="0%" stopColor="#2038E2" />
                <stop offset="48%" stopColor="#141E6B" />
                <stop offset="100%" stopColor="#1A1A1A" />
              </radialGradient>
              <linearGradient id="adminWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#007BFF" />
                <stop offset="42%" stopColor="#2038E2" />
                <stop offset="80%" stopColor="#1A1A1A" />
                <stop offset="100%" stopColor="#111111" />
              </linearGradient>
              <linearGradient id="adminWave2" x1="10%" y1="10%" x2="85%" y2="95%">
                <stop offset="0%" stopColor="#FFE6D0" stopOpacity="0.92" />
                <stop offset="35%" stopColor="#FF5A00" stopOpacity="0.88" />
                <stop offset="72%" stopColor="#2038E2" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#1A1A1A" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="adminWave3" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#007BFF" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#2038E2" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#1A1A1A" stopOpacity="1" />
              </linearGradient>
              <filter id="adminBlur" x="-15%" y="-15%" width="130%" height="130%">
                <feGaussianBlur stdDeviation="22" />
              </filter>
            </defs>

            <rect width="600" height="800" fill="url(#adminBgGlow)" />
            <path
              d="M 220,-40 C 310,120 430,220 620,250 L 620,560 C 460,540 360,420 260,310 C 170,210 110,120 120,-40 Z"
              fill="url(#adminWave1)"
              filter="url(#adminBlur)"
              opacity="0.92"
            />
            <path
              d="M -60,-30 L 240,-30 C 260,160 220,340 120,470 C 40,570 -10,650 -60,720 Z"
              fill="url(#adminWave3)"
            />
            <path
              d="M -40,620 C 110,430 280,350 430,450 C 530,520 570,630 640,690 L 640,840 L -40,840 Z"
              fill="url(#adminWave2)"
              filter="url(#adminBlur)"
            />
          </svg>
        ) : (
          /* User Artwork: Crossroads Gradient — Bleu Ciel, Beige, Portland Orange, Electric Blue & Charcoal */
          <svg
            viewBox="0 0 600 800"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="crossroadsBase" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#007BFF" />
                <stop offset="28%" stopColor="#FFE6D0" />
                <stop offset="52%" stopColor="#FF5A00" />
                <stop offset="78%" stopColor="#2038E2" />
                <stop offset="100%" stopColor="#1A1A1A" />
              </linearGradient>
              <linearGradient id="userWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#007BFF" />
                <stop offset="48%" stopColor="#FFE6D0" />
                <stop offset="100%" stopColor="#FF5A00" />
              </linearGradient>
              <linearGradient id="userWave2" x1="15%" y1="5%" x2="85%" y2="95%">
                <stop offset="0%" stopColor="#FF5A00" />
                <stop offset="50%" stopColor="#2038E2" />
                <stop offset="100%" stopColor="#1A1A1A" />
              </linearGradient>
              <filter id="userBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="28" />
              </filter>
            </defs>

            <rect width="600" height="800" fill="url(#crossroadsBase)" />
            <circle
              cx="140"
              cy="170"
              r="220"
              fill="#007BFF"
              opacity="0.72"
              filter="url(#userBlur)"
            />
            <circle
              cx="320"
              cy="280"
              r="210"
              fill="#FFE6D0"
              opacity="0.82"
              filter="url(#userBlur)"
            />
            <path
              d="M 180,-40 C 310,140 430,220 620,260 L 620,620 C 440,560 330,430 230,320 C 140,220 90,120 100,-40 Z"
              fill="url(#userWave1)"
              filter="url(#userBlur)"
              opacity="0.75"
            />
            <path
              d="M -40,580 C 120,400 290,340 445,455 C 540,525 580,635 640,695 L 640,840 L -40,840 Z"
              fill="url(#userWave2)"
              filter="url(#userBlur)"
              opacity="0.92"
            />
          </svg>
        )}

        {/* Subtle bottom-left brand mark */}
        <div className="absolute bottom-5 left-6 z-10 flex items-center gap-2.5 text-white/95">
          <TwelveMark size={32} className="shadow-sm ring-1 ring-white/25 rounded-[9px]" />
          <span className="text-sm font-semibold tracking-tight">{badge}</span>
        </div>
      </div>
    </div>
  );
}
