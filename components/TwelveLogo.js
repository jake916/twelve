/**
 * Twelve Brand Logo — Geometric Bauhaus "XII" Mark
 * Uses the Twelve palette: Electric Blue (#2038E2), Bleu Ciel (#007BFF),
 * Portland Orange (#FF5A00), Beige (#FFE6D0), and Charcoal (#1A1A1A).
 */

export function TwelveMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Crisp Charcoal rounded-square tile */}
      <rect width="48" height="48" rx="12" fill="#1A1A1A" />

      {/* X — Two bold Bauhaus diagonal ribbons */}
      {/* Back-right to bottom-left diagonal in Electric Blue */}
      <polygon points="18.5,10 25,10 13.5,38 7,38" fill="#2038E2" />
      {/* Top-left to bottom-right diagonal in Portland Orange */}
      <polygon points="7,10 13.5,10 25,38 18.5,38" fill="#FF5A00" />
      {/* Center geometric intersection dot in Beige */}
      <circle cx="16" cy="24" r="2.75" fill="#FFE6D0" />

      {/* First I — Bold Bleu Ciel vertical bar */}
      <rect x="28" y="10" width="5.5" height="28" rx="1.75" fill="#007BFF" />

      {/* Second I — Modular stacked Bauhaus pillar (Beige cap + Electric Blue stem) */}
      <rect x="36" y="10" width="5.5" height="7" rx="1.75" fill="#FFE6D0" />
      <rect x="36" y="19.5" width="5.5" height="18.5" rx="1.75" fill="#2038E2" />
    </svg>
  );
}

export default function TwelveLogo({
  size = 36,
  showWordmark = true,
  hideWordmarkOnMobile = false,
  stacked = false,
  badge = null,
  lightText = false,
  className = "",
}) {
  return (
    <span
      className={`inline-flex items-center ${
        stacked ? "flex-col gap-2" : "gap-2.5"
      } ${className}`}
    >
      <TwelveMark size={size} className="shrink-0 shadow-xs" />
      {showWordmark && (
        <span
          className={`${
            hideWordmarkOnMobile ? "hidden sm:inline-flex" : "inline-flex"
          } items-center gap-2 ${stacked ? "justify-center" : ""}`}
        >
          <span
            className={`font-bold tracking-tight leading-none ${
              size >= 48 ? "text-2xl" : "text-xl"
            } ${lightText ? "text-white" : "text-[#1A1A1A]"}`}
          >
            twelve
          </span>
          {badge && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFE6D0] text-[#FF5A00]">
              {badge}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
