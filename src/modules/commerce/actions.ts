"use server";

// Server actions for checkout and the admin coupons, offer bar, institution offers and phone lists (D107) pages. Thin: zod-validate, require a login, rate-limit, call the
// service, return a typed `{ ok, code }`. Expected failures never throw. The buyer is always the logged-in user (never an
// id from the browser), and the price is never taken from the browser: only a kind, a slug and a coupon code.
import { headers } from "next/headers";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { guardAction } from "@/lib/guard-action";
import { createLimiter } from "@/lib/limiter";
import { getSession, requireAdmin, requireUser, updateBuyerContact } from "@/modules/auth/service";
import { courseExists } from "@/modules/catalog/service";
import { validateName } from "@/modules/chat/service";
import { istDayEnd, istDayStart } from "./offers";
import * as commerce from "./service";
import type { CommerceResult } from "./types";

// Per learner, per hour (docs/specs/payments.md). The verified OTP login stands in for a bot check, as in leads (D73).
const HOUR = 60 * 60 * 1000;
const startLimiter = createLimiter(10, HOUR);
const couponLimiter = createLimiter(20, HOUR); // previews WITH a code: stops code guessing (per learner, or per IP)
const checkLimiter = createLimiter(60, HOUR); // logged-out name/email checks before the OTP (D102), per IP
const confirmLimiter = createLimiter(60, HOUR);
const statusLimiter = createLimiter(60, HOUR);
const detailsLimiter = createLimiter(20, HOUR);
// Admin phone lists (D107), per admin: the check (dry run) and the import share one limit; the search by number has its
// own. Each list call hashes up to 2,000 numbers, and a search by number is a lookup of a student, so both are capped.
const phoneListLimiter = createLimiter(30, HOUR);
const phoneSearchLimiter = createLimiter(60, HOUR);

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const productSchema = z.object({
  kind: z.enum(commerce.PRODUCT_KINDS),
  slug,
  couponCode: z.string().max(20).nullish(),
});
const orderId = z.uuid();
const confirmSchema = z.object({
  orderId,
  providerRef: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
  paymentRef: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});
const statusSchema = z.object({ orderId });
// Loose bounds here; the real checks (validateName, z.email) run on the trimmed values below.
const detailsSchema = z.object({ name: z.string().max(200), email: z.string().max(320) });
const MAX_EMAIL_LENGTH = 254;

const invalid: Extract<CommerceResult, { ok: false }> = { ok: false, code: "invalid_input" };
// Nobody logged in: the checkout asks for the mobile and the OTP itself instead of leaving the page (D101, D102).
const loginRequired: Extract<CommerceResult, { ok: false }> = { ok: false, code: "login_required" };
const limited = (retryAfterSec: number): Extract<CommerceResult, { ok: false }> => ({
  ok: false,
  code: "rate_limited",
  retryAfterSec,
});

/**
 * The caller's IP, for limits on logged-out calls (D102): the `x-forwarded-for` entry added by the outermost of our
 * TRUSTED_PROXY_HOPS proxies (2 behind CloudFront + ALB), never one the client sent. Local dev has no header, so
 * everyone shares one key there.
 */
async function ipKey(): Promise<string> {
  return `ip:${clientIp((await headers()).get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS) ?? "local"}`;
}

type DetailsCheck = { ok: true; name: string; email: string } | Extract<CommerceResult, { ok: false }>;

/** The checkout's name (chat's own check, D101) and receipt email checks, shared by the check and the save. */
function checkDetails(input: { name: string; email: string }): DetailsCheck {
  const name = validateName(input.name);
  if (!name.ok) return { ok: false, code: name.reason === "blocked" ? "name_blocked" : "name_invalid" };
  const email = input.email.trim().toLowerCase();
  if (email.length > MAX_EMAIL_LENGTH || !z.email().safeParse(email).success)
    return { ok: false, code: "email_invalid" };
  return { ok: true, name: name.value, email };
}

const guarded = <T extends object>(run: () => Promise<CommerceResult<T>>): Promise<CommerceResult<T>> =>
  guardAction("commerce", run);

export async function previewCheckoutAction(input: unknown) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    // Logged out is fine here (D102): the popup shows the price before the OTP. Nothing is owned and there is no buyer.
    const session = await getSession();
    if (parsed.data.couponCode?.trim()) {
      const limit = couponLimiter.hit(session?.userId ?? (await ipKey()), performance.now());
      if (!limit.ok) return limited(limit.retryAfterSec);
    }
    // The suggested code is the offer bar's, read on the server (D108), never sent by the browser.
    return commerce.previewCheckout(session?.userId ?? null, parsed.data);
  });
}

export async function startCheckoutAction(input: unknown) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await getSession();
    if (!session) return loginRequired;
    const limit = startLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.startCheckout(session.userId, parsed.data);
  });
}

/**
 * A free enrolment with an institution code (D105): the total is ₹0, so the payment gateway never opens. Same login,
 * limit and buyer-details rules as starting a payment; the server checks the code again before enrolling.
 */
export async function enrolFreeAction(input: unknown) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await getSession();
    if (!session) return loginRequired;
    const limit = startLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.enrolFree(session.userId, parsed.data);
  });
}

/**
 * Checks the name and email a logged-out buyer typed, before the OTP is sent (D102), so a bad name is caught before an
 * SMS goes out. Saves nothing and needs no login; the save after the OTP checks again. The values are never logged.
 */
export async function checkBuyerDetailsAction(input: unknown): Promise<CommerceResult> {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const limit = checkLimiter.hit(await ipKey(), performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    const checked = checkDetails(parsed.data);
    return checked.ok ? { ok: true } : checked;
  });
}

/**
 * The checkout's buyer details (D101): the name (chat's own check) and the receipt email, saved on the learner's
 * profile. The values are never logged.
 */
export async function saveBuyerDetailsAction(input: unknown): Promise<CommerceResult> {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await getSession();
    if (!session) return loginRequired;
    const limit = detailsLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);

    const checked = checkDetails(parsed.data);
    if (!checked.ok) return checked;
    const saved = await updateBuyerContact(session.userId, { name: checked.name, email: checked.email });
    return saved.ok ? { ok: true } : { ok: false, code: "unknown" };
  });
}

export async function confirmCheckoutAction(input: unknown) {
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireUser("/my-self");
    const limit = confirmLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.confirmCheckout(session.userId, parsed.data);
  });
}

export async function orderStatusAction(input: unknown) {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireUser("/my-self");
    const limit = statusLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.getOrderStatus(session.userId, parsed.data.orderId);
  });
}

/** The hosted checkout was closed without paying. Returns the order's status (it may have been paid by UPI anyway). */
export async function cancelCheckoutAction(input: unknown) {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireUser("/my-self");
    const limit = statusLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.cancelCheckout(session.userId, parsed.data.orderId);
  });
}

// ---- Admin: coupons (requireAdmin first on every one; the service checks the role again) --------------------------
// The list is read by the server-rendered page (app/(admin)/admin/coupons), not through an action.

const createCouponSchema = z.object({
  code: z.string().max(40),
  kind: z.enum(commerce.COUPON_KINDS),
  /** Percent for a percent coupon; whole rupees for a fixed one (turned into paise here). */
  value: z.number().int().min(0).max(10_000_000),
  /** "" for any product, else "course:<slug>" or "bundle:<slug>". */
  product: z.union([z.literal(""), z.string().regex(/^(course|bundle):[a-z0-9-]{1,80}$/)]),
  /** The last day the coupon works (India time), as YYYY-MM-DD. */
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxUses: z.number().int().min(0).max(1_000_000).nullable(),
  /** D106: each learner may use it once. */
  oncePerLearner: z.boolean().default(false),
});

const updateCouponSchema = createCouponSchema.omit({ code: true }).extend({ couponId: z.uuid() });

/** End of the given day in India time (UTC+5:30): the coupon expires at midnight after its last day. */
const endOfIstDay = istDayEnd;

export async function createCouponAction(input: unknown) {
  const parsed = createCouponSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin("/admin/coupons");
    const { code, kind, value, product, endsOn, maxUses, oncePerLearner } = parsed.data;
    const [productKind, productSlug] = product ? (product.split(":") as [commerce.ProductKind, string]) : [];
    return commerce.createCoupon(session, {
      code,
      kind,
      value: kind === "fixed" ? value * 100 : value,
      product: productKind && productSlug ? { kind: productKind, slug: productSlug } : null,
      endsAt: endOfIstDay(endsOn),
      maxUses,
      oncePerLearner,
    });
  });
}

export async function updateCouponAction(input: unknown) {
  const parsed = updateCouponSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin("/admin/coupons");
    const { couponId, kind, value, product, endsOn, maxUses, oncePerLearner } = parsed.data;
    const [productKind, productSlug] = product ? (product.split(":") as [commerce.ProductKind, string]) : [];
    return commerce.updateCoupon(session, couponId, {
      kind,
      value: kind === "fixed" ? value * 100 : value,
      product: productKind && productSlug ? { kind: productKind, slug: productSlug } : null,
      endsAt: endOfIstDay(endsOn),
      maxUses,
      oncePerLearner,
    });
  });
}

// ---- Admin: institution offers (D105). requireAdmin first on every one; the service checks the role again ---------
// Pages read lists and details on the server; these are the changes and the CSV download.

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const productRefSchema = z.string().regex(/^(course|bundle):[a-z0-9-]{1,80}$/);
const OFFERS_PATH = "/admin/coupons/offers";

const createOfferSchema = z.object({
  institutionName: z.string().max(200),
  discountKind: z.enum(commerce.OFFER_DISCOUNT_KINDS),
  /** Percent for a percent offer; whole rupees for a fixed one (turned into paise here); ignored for Free. */
  value: z.number().int().min(0).max(10_000_000),
  /** Null = every course and bundle. */
  products: z.array(productRefSchema).max(200).nullable(),
  /** First and last day the codes work (India time), as YYYY-MM-DD. */
  startsOn: isoDay,
  endsOn: isoDay,
  count: z.number().int().min(0).max(1_000_000),
  codePrefix: z.string().max(20),
});

export async function createOfferAction(input: unknown) {
  const parsed = createOfferSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(`${OFFERS_PATH}/new`);
    const { institutionName, discountKind, value, products, startsOn, endsOn, count, codePrefix } = parsed.data;
    return commerce.createOffer(session, {
      institutionName,
      discount: {
        kind: discountKind,
        value: discountKind === "fixed" ? value * 100 : discountKind === "free" ? 0 : value,
      },
      products: products
        ? products.map((ref) => {
            const [kind, slug] = ref.split(":") as [commerce.ProductKind, string];
            return { kind, slug };
          })
        : null,
      startsAt: istDayStart(startsOn),
      endsAt: istDayEnd(endsOn),
      count,
      codePrefix,
    });
  });
}

const offerIdSchema = z.object({ offerId: z.uuid() });

export async function setOfferPausedAction(input: unknown) {
  const parsed = offerIdSchema.extend({ paused: z.boolean() }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.setOfferPaused(session, parsed.data.offerId, parsed.data.paused);
  });
}

export async function changeOfferEndDateAction(input: unknown) {
  const parsed = offerIdSchema.extend({ endsOn: isoDay }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.changeOfferEndDate(session, parsed.data.offerId, istDayEnd(parsed.data.endsOn));
  });
}

export async function generateMoreCodesAction(input: unknown) {
  const parsed = offerIdSchema.extend({ count: z.number().int().min(0).max(1_000_000) }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.generateMoreCodes(session, parsed.data.offerId, parsed.data.count);
  });
}

export async function cancelOfferCodeAction(input: unknown) {
  const parsed = offerIdSchema.extend({ codeId: z.uuid() }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.cancelOfferCode(session, parsed.data.offerId, parsed.data.codeId);
  });
}

// ---- Admin: phone lists (D107). requireAdmin first, then the limit; the service checks the role again --------------
// The browser reads the file and sends only the numbers it found valid (as +91…, max 2,000); the service checks every
// one again. Numbers are never logged; the results come back by position, never with a number.

const phoneListSchema = offerIdSchema.extend({
  numbers: z.array(z.string().max(40)).max(commerce.MAX_CODES_PER_BATCH),
});

async function phoneList(input: unknown, dryRun: boolean) {
  const parsed = phoneListSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    const limit = phoneListLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.importPhoneList(session, parsed.data.offerId, { numbers: parsed.data.numbers, dryRun });
  });
}

/** The preview: what an import would do with these numbers. Makes nothing. */
export async function checkPhoneListAction(input: unknown) {
  return phoneList(input, true);
}

/** Makes one code per new number, locked to it, as a new batch. */
export async function importPhoneListAction(input: unknown) {
  return phoneList(input, false);
}

export async function cancelUnusedInBatchAction(input: unknown) {
  const parsed = offerIdSchema.extend({ batch: z.number().int().min(1).max(1000) }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.cancelUnusedInBatch(session, parsed.data.offerId, parsed.data.batch);
  });
}

/** A student's codes by their mobile number: a POST, so the number never sits in a URL, the history or a request log. */
export async function findOfferCodesByPhoneAction(input: unknown) {
  const parsed = z.object({ phone: z.string().max(40) }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    const limit = phoneSearchLimiter.hit(session.userId, performance.now());
    if (!limit.ok) return limited(limit.retryAfterSec);
    return commerce.findOfferCodesByPhone(session, parsed.data.phone);
  });
}

/** Returns the CSV text; the page turns it into a file download (same as the callbacks CSV). */
export async function offerCodesCsvAction(input: unknown) {
  const parsed = offerIdSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin(OFFERS_PATH);
    return commerce.offerCodesCsv(session, parsed.data.offerId);
  });
}

// ---- Admin: offer bar (D108). requireAdmin first; the service checks the role again --------------------------------

// Loose bounds here; the real text rule (2–40 plain characters on one line) is the service's, in offer-bar.ts.
const offerBarSchema = z.object({
  enabled: z.boolean(),
  couponId: z.uuid().nullable(),
  leadText: z.string().max(100),
  highlight: z.string().max(100),
});

export async function saveOfferBarAction(input: unknown) {
  const parsed = offerBarSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin("/admin/coupons/bar");
    return commerce.saveOfferBar(session, parsed.data);
  });
}

const setActiveSchema = z.object({ couponId: z.uuid(), active: z.boolean() });

export async function setCouponActiveAction(input: unknown) {
  const parsed = setActiveSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const session = await requireAdmin("/admin/coupons");
    return commerce.setCouponActive(session, parsed.data.couponId, parsed.data.active);
  });
}

// ---- Admin: give or take away course access by hand ----------------------------------------------------------------
// Commerce does not own the course list: the slug is checked against the courses (sample and real) through catalog.

const grantSchema = z.object({
  userId: z.string().min(1).max(64),
  courseSlug: z.string().min(1).max(100).refine(courseExists, "unknown course"), // async: parsed with safeParseAsync
});
// Revoking does not check the course list: access to a course removed from the list must still be revocable.
const revokeSchema = z.object({ userId: z.string().min(1).max(64), courseSlug: z.string().min(1).max(100) });

export async function grantCourseAccessAction(input: unknown): Promise<CommerceResult> {
  const parsed = await grantSchema.safeParseAsync(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    const admin = await requireAdmin();
    return commerce.grantAccess({ ...parsed.data, grantedBy: admin.userId });
  });
}

export async function revokeCourseAccessAction(input: unknown): Promise<CommerceResult> {
  const parsed = revokeSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded(async () => {
    await requireAdmin();
    return commerce.revokeAccess(parsed.data);
  });
}
