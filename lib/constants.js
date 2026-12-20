export const COUNTRY_CODES = [
  { code: "+234", country: "NG", label: "NG +234" },
  { code: "+1", country: "US", label: "US/CA +1" },
  { code: "+44", country: "GB", label: "UK +44" },
  { code: "+233", country: "GH", label: "GH +233" },
  { code: "+254", country: "KE", label: "KE +254" },
  { code: "+27", country: "ZA", label: "ZA +27" },
  { code: "+49", country: "DE", label: "DE +49" },
  { code: "+33", country: "FR", label: "FR +33" },
  { code: "+31", country: "NL", label: "NL +31" },
  { code: "+971", country: "AE", label: "AE +971" },
  { code: "+91", country: "IN", label: "IN +91" },
  { code: "+61", country: "AU", label: "AU +61" },
];

export const CURRENCIES = [
  { code: "NGN", symbol: "₦", label: "Nigerian Naira (₦)" },
  { code: "USD", symbol: "$", label: "US Dollar ($)" },
  { code: "GBP", symbol: "£", label: "British Pound (£)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CA$)" },
  { code: "GHS", symbol: "₵", label: "Ghanaian Cedi (₵)" },
  { code: "KES", symbol: "KSh", label: "Kenyan Shilling (KSh)" },
  { code: "ZAR", symbol: "R", label: "South African Rand (R)" },
];

export function getCurrencySymbol(code = "NGN") {
  const found = CURRENCIES.find((c) => c.code === code);
  return found ? found.symbol : `${code} `;
}

/**
 * Formats a numeric amount with thousands separators and the space currency symbol.
 */
export function formatMoney(amount, currency = "NGN", options = {}) {
  const num = Number(amount) || 0;
  const symbol = getCurrencySymbol(currency);
  const { decimals = 0 } = options;
  const formatted = Math.abs(num).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return num < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}
