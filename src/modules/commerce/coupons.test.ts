import { describe, expect, it } from "vitest";
import {
  checkCoupon,
  normalizeCode,
  validateCouponEdit,
  validateNewCoupon,
  type CouponRule,
  type NewCouponInput,
} from "./coupons";

const NOW = new Date("2026-12-01T10:00:00Z");
const LATER = new Date("2027-01-01T00:00:00Z");
const course = { kind: "course", slug: "python" } as const;
const bundle = { kind: "bundle", slug: "data-career-starter" } as const;
const rule = (over: Partial<CouponRule> = {}): CouponRule => ({
  kind: "percent",
  value: 10,
  productKind: null,
  productSlug: null,
  endsAt: LATER,
  maxUses: null,
  usedCount: 0,
  active: true,
  ...over,
});

describe("normalizeCode", () => {
  it("trims and uppercases", () => {
    expect(normalizeCode("  diwali25 ")).toBe("DIWALI25");
  });
  it("refuses codes that are too short, too long or have other characters", () => {
    expect(normalizeCode("abc")).toBeNull();
    expect(normalizeCode("A".repeat(21))).toBeNull();
    expect(normalizeCode("A".repeat(20))).toBe("A".repeat(20));
    expect(normalizeCode("SAVE-10")).toBeNull();
    expect(normalizeCode("SAVE 10")).toBeNull();
    expect(normalizeCode("")).toBeNull();
  });
});

describe("checkCoupon", () => {
  it("accepts a live coupon", () => {
    expect(checkCoupon(rule(), course, NOW)).toEqual({ ok: true });
  });
  it("treats a switched-off coupon as invalid", () => {
    expect(checkCoupon(rule({ active: false }), course, NOW)).toEqual({ ok: false, code: "coupon_invalid" });
  });
  it("expires at the end date itself, not a moment later", () => {
    expect(checkCoupon(rule({ endsAt: new Date(NOW.getTime() + 1) }), course, NOW).ok).toBe(true);
    expect(checkCoupon(rule({ endsAt: NOW }), course, NOW)).toEqual({ ok: false, code: "coupon_expired" });
  });
  it("is used up when used_count reaches max_uses", () => {
    expect(checkCoupon(rule({ maxUses: 5, usedCount: 4 }), course, NOW).ok).toBe(true);
    expect(checkCoupon(rule({ maxUses: 5, usedCount: 5 }), course, NOW)).toEqual({ ok: false, code: "coupon_used_up" });
  });
  it("limits to one course or one bundle, never the other kind", () => {
    const forCourse = rule({ productKind: "course", productSlug: "python" });
    expect(checkCoupon(forCourse, course, NOW).ok).toBe(true);
    expect(checkCoupon(forCourse, { kind: "course", slug: "other" }, NOW)).toEqual({
      ok: false,
      code: "coupon_not_for_this",
    });
    expect(checkCoupon(forCourse, { kind: "bundle", slug: "python" }, NOW).ok).toBe(false);
    const forBundle = rule({ productKind: "bundle", productSlug: bundle.slug });
    expect(checkCoupon(forBundle, bundle, NOW).ok).toBe(true);
    expect(checkCoupon(forBundle, course, NOW)).toEqual({ ok: false, code: "coupon_not_for_this" });
  });
});

describe("once per person (D106)", () => {
  it("refuses a learner who already used a once-per-person coupon, after the other checks", () => {
    const once = rule({ oncePerLearner: true });
    expect(checkCoupon(once, course, NOW, false)).toEqual({ ok: true });
    expect(checkCoupon(once, course, NOW, true)).toEqual({ ok: false, code: "coupon_already_used" });
    expect(checkCoupon(rule({ oncePerLearner: true, endsAt: NOW }), course, NOW, true)).toEqual({
      ok: false,
      code: "coupon_expired",
    });
  });
  it("ignores the learner's history for an ordinary coupon", () => {
    expect(checkCoupon(rule(), course, NOW, true)).toEqual({ ok: true });
  });
});

describe("validateNewCoupon", () => {
  const prices = (p: { kind: string; slug: string }) => (p.slug === "python" ? 199900 : null);
  const input = (over: Partial<NewCouponInput> = {}): NewCouponInput => ({
    code: "save10",
    kind: "percent",
    value: 10,
    product: null,
    endsAt: LATER,
    maxUses: null,
    ...over,
  });

  it("accepts a valid coupon and uppercases its code", () => {
    const result = validateNewCoupon(input(), NOW, prices);
    expect(result).toMatchObject({ ok: true, coupon: { code: "SAVE10" } });
  });
  it("refuses a percent outside 1–90", () => {
    expect(validateNewCoupon(input({ value: 0 }), NOW, prices)).toEqual({ ok: false, reason: "bad_percent" });
    expect(validateNewCoupon(input({ value: 91 }), NOW, prices)).toEqual({ ok: false, reason: "bad_percent" });
    expect(validateNewCoupon(input({ value: 90 }), NOW, prices).ok).toBe(true);
    expect(validateNewCoupon(input({ value: 1 }), NOW, prices).ok).toBe(true);
  });
  it("refuses a fixed value that would leave less than ₹1 on the product it is limited to", () => {
    const fixed = (value: number) => input({ kind: "fixed", value, product: course });
    expect(validateNewCoupon(fixed(199800), NOW, prices).ok).toBe(true);
    expect(validateNewCoupon(fixed(199801), NOW, prices)).toEqual({ ok: false, reason: "fixed_too_high" });
    expect(validateNewCoupon(input({ kind: "fixed", value: 99 }), NOW, prices)).toEqual({
      ok: false,
      reason: "bad_fixed",
    });
  });
  it("refuses an end date in the past or now, an unknown product, a bad code and zero max uses", () => {
    expect(validateNewCoupon(input({ endsAt: NOW }), NOW, prices)).toEqual({ ok: false, reason: "ends_in_past" });
    expect(validateNewCoupon(input({ product: { kind: "course", slug: "nope" } }), NOW, prices)).toEqual({
      ok: false,
      reason: "unknown_product",
    });
    expect(validateNewCoupon(input({ code: "x" }), NOW, prices)).toEqual({ ok: false, reason: "bad_code" });
    expect(validateNewCoupon(input({ maxUses: 0 }), NOW, prices)).toEqual({ ok: false, reason: "bad_max_uses" });
  });
});

describe("validateCouponEdit", () => {
  const prices = (p: { kind: string; slug: string }) => (p.slug === "python" ? 199900 : null);
  const current = { code: "DIWALI25", usedCount: 4 };
  const edit = (over: Partial<Omit<NewCouponInput, "code">> = {}) => ({
    kind: "percent" as const,
    value: 20,
    product: null,
    endsAt: LATER,
    maxUses: null,
    ...over,
  });

  it("keeps the saved code and takes the new fields", () => {
    expect(validateCouponEdit(edit(), current, NOW, prices)).toMatchObject({
      ok: true,
      coupon: { code: "DIWALI25", value: 20, endsAt: LATER },
    });
  });
  it("extends an expired coupon by giving a day in the future, and refuses a day in the past", () => {
    expect(validateCouponEdit(edit({ endsAt: LATER }), current, NOW, prices).ok).toBe(true);
    expect(validateCouponEdit(edit({ endsAt: new Date("2026-11-01T00:00:00Z") }), current, NOW, prices)).toEqual({
      ok: false,
      reason: "ends_in_past",
    });
  });
  it("does not let max uses fall below the uses already counted", () => {
    expect(validateCouponEdit(edit({ maxUses: 3 }), current, NOW, prices)).toEqual({
      ok: false,
      reason: "max_uses_below_used",
    });
    expect(validateCouponEdit(edit({ maxUses: 4 }), current, NOW, prices).ok).toBe(true);
    expect(validateCouponEdit(edit({ maxUses: null }), current, NOW, prices).ok).toBe(true);
  });
  it("applies the create rules to the discount and the product", () => {
    expect(validateCouponEdit(edit({ value: 95 }), current, NOW, prices)).toEqual({ ok: false, reason: "bad_percent" });
    expect(validateCouponEdit(edit({ product: { kind: "course", slug: "nope" } }), current, NOW, prices)).toEqual({
      ok: false,
      reason: "unknown_product",
    });
  });
});
