/**
 * Single source of truth for Twelve monetization:
 * - AI Credit Packs (Personal wallet everywhere)
 * - Group Space Seat Pricing (₦1,500 / member / month)
 */

export const STARTER_AI_CREDITS = 30;
export const GROUP_SEAT_PRICE_NGN = 1500;
export const BILLING_CYCLE_DAYS = 30;

export const AI_CREDIT_PACKS = [
  {
    id: "starter",
    name: "Starter Pack",
    credits: 100,
    priceNgn: 1000,
    badge: null,
    tagline: "100 AI coaching messages",
  },
  {
    id: "growth",
    name: "Growth Pack",
    credits: 200,
    priceNgn: 1800,
    badge: "Popular",
    tagline: "200 AI messages · Save 10%",
  },
  {
    id: "power",
    name: "Power Pack",
    credits: 300,
    priceNgn: 2500,
    badge: "Best Value",
    tagline: "300 AI messages · Save 17%",
  },
];

export function getCreditPackById(packId) {
  return AI_CREDIT_PACKS.find((p) => p.id === packId) || null;
}

export function formatNaira(amount) {
  return `₦${Number(amount || 0).toLocaleString("en-NG")}`;
}

export function addBillingDays(baseDate, days = BILLING_CYCLE_DAYS) {
  const start =
    baseDate && new Date(baseDate).getTime() > Date.now()
      ? new Date(baseDate)
      : new Date();
  return new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
}
