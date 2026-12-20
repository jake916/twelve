"use client";

import { useEffect, useRef, useState } from "react";
import { HelpCircle, X } from "lucide-react";

/**
 * Plain-language "?" help tip popover for Twelve.
 * Explains concepts in everyday terms without cluttering the UI.
 */
export default function HelpTip({
  title,
  text,
  align = "left", // "left" | "right" | "center"
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const posClass =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Help: ${title}`}
        aria-expanded={open}
        className={`inline-flex h-4 w-4 items-center justify-center rounded-full transition ${
          open
            ? "bg-[#2038E2] text-white"
            : "text-slate-400 hover:text-[#2038E2] hover:bg-[#EBF4FF]"
        }`}
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          className={`absolute top-full mt-2 z-40 w-64 sm:w-72 rounded-2xl bg-white border border-slate-200/90 shadow-[0_12px_32px_rgba(26,26,26,0.12)] p-3.5 text-left ${posClass}`}
        >
          <span className="flex items-start justify-between gap-2 mb-1">
            <span className="text-xs font-bold text-[#1A1A1A] leading-snug">
              {title}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help tip"
              className="text-slate-400 hover:text-slate-700 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
          <span className="block text-[11px] font-normal text-slate-600 leading-relaxed">
            {text}
          </span>
        </span>
      )}
    </span>
  );
}
