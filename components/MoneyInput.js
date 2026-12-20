"use client";

import { useState } from "react";

/**
 * Formats a raw numeric string with live thousands separators (e.g. "300000" -> "300,000").
 * Preserves a single decimal point and up to 2 decimal places when typing.
 */
export function formatWithCommas(val) {
  if (val === null || val === undefined || val === "") return "";
  const cleaned = String(val).replace(/,/g, "").replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIdx = cleaned.indexOf(".");
  if (dotIdx !== -1) {
    const intPart = cleaned.slice(0, dotIdx).replace(/^0+(?=\d)/, "");
    const decPart = cleaned
      .slice(dotIdx + 1)
      .replace(/\./g, "")
      .slice(0, 2);
    const formattedInt = intPart
      ? Number(intPart).toLocaleString("en-US")
      : "0";
    return `${formattedInt}.${decPart}`;
  }

  const intPart = cleaned.replace(/^0+(?=\d)/, "");
  return intPart ? Number(intPart).toLocaleString("en-US") : "0";
}

export function stripCommas(val) {
  if (val === null || val === undefined) return "";
  return String(val).replace(/,/g, "").replace(/[^\d.]/g, "");
}

/**
 * Drop-in formatted money input that adds thousands commas as you type,
 * while submitting a clean raw numeric string via a hidden input for Server Actions.
 */
export default function MoneyInput({
  name,
  defaultValue = "",
  required = false,
  placeholder = "",
  autoFocus = false,
  className = "",
  onValueChange,
}) {
  const [displayValue, setDisplayValue] = useState(() =>
    defaultValue !== "" && defaultValue !== null && defaultValue !== undefined
      ? formatWithCommas(defaultValue)
      : ""
  );

  const rawValue = stripCommas(displayValue);

  function handleChange(e) {
    const formatted = formatWithCommas(e.target.value);
    setDisplayValue(formatted);
    if (onValueChange) {
      const num = Number(stripCommas(formatted));
      onValueChange(Number.isNaN(num) ? 0 : num);
    }
  }

  return (
    <>
      {name && <input type="hidden" name={name} value={rawValue} />}
      <input
        type="text"
        inputMode="decimal"
        required={required}
        autoFocus={autoFocus}
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        className={className}
      />
    </>
  );
}
