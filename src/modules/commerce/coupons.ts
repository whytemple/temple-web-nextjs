// Coupon rules (D84, D99). Pure functions: no database, no clock (the caller passes `now`).
// A typed code at checkout, checked on the server. Percent or fixed, an end date, optional max uses, optional limit to
// one course or bundle. No stacking, no auto-applied offer.
import { MAX_PERCENT, MIN_AMOUNT_PAISE, type CouponKind, type CouponRuleError, type ProductKind } from "./types";

const CODE = /^[A-Z0-9]{4,20}$/;

/** Trims and uppercases a typed code. Null when it cannot be a code (so it is never looked up). */
export function normalizeCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

/** The fields of a coupon the rules read. */
export type CouponRule = {
  kind: CouponKind;
  value: number;
  productKind: ProductKind | null;
  productSlug: string | null;
  endsAt: Date;
  maxUses: number | null;
  usedCount: number;
  active: boolean;
  /** D106: each learner may use it once. Missing = false (the D84 behaviour). */
  oncePerLearner?: boolean;
};

export type ProductRef = { kind: ProductKind; slug: string };

export type CouponCheck =
  | { ok: true }
  | {
      ok: false;
      code: "coupon_invalid" | "coupon_expired" | "coupon_used_up" | "coupon_not_for_this" | "coupon_already_used";
    };

/**
 * Can this coupon be used on this product now? A switched-off coupon looks the same as an unknown one. The end date is
 * exclusive: at `endsAt` the coupon has expired. `learnerUsedIt` (D106, D110): this learner has a paid or refunded order
 * with it (a failed or unpaid one does not count); it only matters for a once-per-person coupon, and is false when nobody
 * is logged in yet.
 */
export function checkCoupon(coupon: CouponRule, product: ProductRef, now: Date, learnerUsedIt = false): CouponCheck {
  if (!coupon.active) return { ok: false, code: "coupon_invalid" };
  if (now.getTime() >= coupon.endsAt.getTime()) return { ok: false, code: "coupon_expired" };
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return { ok: false, code: "coupon_used_up" };
  if (coupon.productKind != null && (coupon.productKind !== product.kind || coupon.productSlug !== product.slug)) {
    return { ok: false, code: "coupon_not_for_this" };
  }
  if (coupon.oncePerLearner && learnerUsedIt) return { ok: false, code: "coupon_already_used" };
  return { ok: true };
}

export type NewCouponInput = {
  code: string;
  kind: CouponKind;
  value: number;
  product: ProductRef | null;
  endsAt: Date;
  maxUses: number | null;
  /** D106. Missing = false. */
  oncePerLearner?: boolean;
};

/**
 * The admin's create rules. `pricePaiseOf` gives the price of the product the coupon is limited to (null if there is no
 * such product). Returns the cleaned coupon, or why it is refused. The duplicate-code check is the database's.
 */
export function validateNewCoupon(
  input: NewCouponInput,
  now: Date,
  pricePaiseOf: (product: ProductRef) => number | null,
): { ok: true; coupon: NewCouponInput } | { ok: false; reason: CouponRuleError } {
  const code = normalizeCode(input.code);
  if (!code) return { ok: false, reason: "bad_code" };
  if (!Number.isInteger(input.value))
    return { ok: false, reason: input.kind === "percent" ? "bad_percent" : "bad_fixed" };
  if (input.kind === "percent" && (input.value < 1 || input.value > MAX_PERCENT))
    return { ok: false, reason: "bad_percent" };
  if (input.kind === "fixed" && input.value < MIN_AMOUNT_PAISE) return { ok: false, reason: "bad_fixed" };
  if (input.product) {
    const price = pricePaiseOf(input.product);
    if (price == null) return { ok: false, reason: "unknown_product" };
    if (input.kind === "fixed" && price - input.value < MIN_AMOUNT_PAISE)
      return { ok: false, reason: "fixed_too_high" };
  }
  if (Number.isNaN(input.endsAt.getTime()) || input.endsAt.getTime() <= now.getTime()) {
    return { ok: false, reason: "ends_in_past" };
  }
  if (input.maxUses != null && (!Number.isInteger(input.maxUses) || input.maxUses < 1)) {
    return { ok: false, reason: "bad_max_uses" };
  }
  return { ok: true, coupon: { ...input, code } };
}

/**
 * The admin's edit rules. The code never changes (it is printed, shared and unique); everything else may. The same rules
 * as a new coupon apply, so an EXPIRED coupon is extended by picking a last day that is today or later. Max uses may not
 * go below the uses already counted. Returns the cleaned fields, or why the edit is refused.
 */
export function validateCouponEdit(
  input: Omit<NewCouponInput, "code">,
  current: { code: string; usedCount: number },
  now: Date,
  pricePaiseOf: (product: ProductRef) => number | null,
): { ok: true; coupon: NewCouponInput } | { ok: false; reason: CouponRuleError } {
  const checked = validateNewCoupon({ ...input, code: current.code }, now, pricePaiseOf);
  if (!checked.ok) return checked;
  if (input.maxUses != null && input.maxUses < current.usedCount) return { ok: false, reason: "max_uses_below_used" };
  return checked;
}
