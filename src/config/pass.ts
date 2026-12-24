import { brand } from "./brand";

// Phase 1B "TEMPLE Pass" (P1B boards on the V5 canvas; docs/open-questions.md "Subscription pivot"). DISPLAY ONLY:
// these numbers draw the Pass screens while there is no Pass backend. When the backend lands, plan prices come from the
// server (plans are set per plan in admin) and this file keeps only the wording helpers. Prices are whole rupees, GST
// included.

export const passName = `${brand.name} Pass`;

export type PassPlan = "yearly" | "monthly";

export const passPrices = {
  /** Regular yearly price today. Renewals use whatever the regular price is then, so copy says "₹999 today". */
  yearly: 999,
  /** A new learner's first year (applied automatically, does not stack with coupons). */
  yearlyNewLearner: 699,
  monthly: 99,
} as const;

/** GST rate inside the shown price (prices include GST). */
const GST_RATE = 0.18;

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** ₹1,188 or ₹1.92: whole numbers without decimals, others with up to two. */
export function rs(amount: number): string {
  return `₹${rupees.format(amount)}`;
}

/**
 * Where an Enroll button goes while there is no Pass backend: the Pass checkout, with the course so the checkout can
 * say "you're getting the Pass to enroll in …".
 */
export function passCheckoutHref(courseSlug?: string, plan?: PassPlan): string {
  const q = new URLSearchParams();
  if (courseSlug) q.set("course", courseSlug);
  if (plan) q.set("plan", plan);
  const s = q.toString();
  return s ? `/pass/checkout?${s}` : "/pass/checkout";
}

export function parsePlan(value: string | null | undefined): PassPlan {
  return value === "monthly" ? "monthly" : "yearly";
}

/** What the learner pays today for a plan. */
export function priceToday(plan: PassPlan, newLearner: boolean): number {
  if (plan === "monthly") return passPrices.monthly;
  return newLearner ? passPrices.yearlyNewLearner : passPrices.yearly;
}

/** The new-learner saving on the first year (₹300), zero for others and for monthly. */
export function newLearnerSaving(plan: PassPlan, newLearner: boolean): number {
  return plan === "yearly" && newLearner ? passPrices.yearly - passPrices.yearlyNewLearner : 0;
}

/** How much yearly saves against twelve monthly payments (₹489 for a new learner, ₹189 otherwise). */
export function yearlySaving(newLearner: boolean): number {
  return passPrices.monthly * 12 - priceToday("yearly", newLearner);
}

/** A yearly price spread over 12 months, rounded to the rupee (₹58, ₹83). */
export function perMonth(yearly: number): number {
  return Math.round(yearly / 12);
}

/** A yearly price per day, to the paisa (₹1.92, ₹2.74). */
export function perDay(yearly: number): number {
  return Math.round((yearly / 365) * 100) / 100;
}

/** The GST already inside a GST-inclusive price, to the paisa. */
export function gstInside(amount: number): number {
  return Math.round(((amount * GST_RATE) / (1 + GST_RATE)) * 100) / 100;
}
