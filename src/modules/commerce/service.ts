// PUBLIC interface of modules/commerce. Pages, actions, the webhook route and the worker import only this file.
// Functions never throw for expected cases: they return `{ ok: true, ... }` or `{ ok: false, code }`.
// Rules (docs/specs/payments.md, D17, D84, D99):
// - Prices come only from the catalog (server) plus a coupon; the browser sends a kind, a slug and a code, never an amount.
// - Orders (what was bought) and entitlements (what may be opened) are separate. Access = an active entitlement.
// - A payment is granted by the browser confirm (signature checked) OR the webhook; both are idempotent, and the
//   guarded status update lets exactly one of them through.
// - Logs and analytics carry order ids and fixed reasons only: no names, phones, emails or coupon codes.
import { createHash } from "node:crypto";
import { analytics } from "@/integrations/analytics";
import { payments as defaultPayments, type PaymentEvent, type PaymentsProvider } from "@/integrations/payments";
import type { CheckoutParams } from "@/integrations/payments";
import { queue } from "@/integrations/queue";
import { env } from "@/lib/env";
import { formatPaise } from "@/lib/format";
import { logger } from "@/lib/logger";
import {
  getBuyerContact,
  getUserNames,
  isAdminUser,
  learnerPhoneKey,
  phoneKeys,
  type BuyerContact,
  type SessionView,
} from "@/modules/auth/service";
import {
  courseTitles,
  getProductForSale,
  isSampleProduct,
  listCourses,
  productTitles,
  type ProductForSale,
} from "@/modules/catalog/service";
import { ORDERS_PAGE_SIZE, orderPageCount, orderSearchTerms, type OrderFilters } from "./admin-orders";
import { normalizeCode, validateCouponEdit, validateNewCoupon, type CouponRule, type NewCouponInput } from "./coupons";
import { RECEIPT_JOB } from "./jobs";
import { barLastDay, couponLive, offerBarVisible, validateOfferBar, type OfferBarInput } from "./offer-bar";
import type { CodeListFilters, OfferListFilters } from "./admin-offers";
import {
  checkOfferCode,
  formatOfferCode,
  normalizeOfferCode,
  offerPrice,
  type NewOfferInput,
  type OfferRule,
} from "./offers";
import * as offersAdmin from "./offers-admin";
import * as offersRepo from "./offers-repo";
import { isPriced, priceOrder } from "./pricing";
import { samplesSellable } from "./sample-gate";
import * as repo from "./repo";
import type {
  AdminOrdersView,
  BuyerView,
  CommerceErrorCode,
  CommerceResult,
  CouponKind,
  CouponOption,
  CouponView,
  Offer,
  OfferBarSettings,
  OfferBarView,
  OfferDiscount,
  OrderStatus,
  PriceBreakdown,
  ProductKind,
  ProductView,
} from "./types";

export type { CouponOption, OfferBarRuleError, OfferBarSettings, OfferBarView } from "./types";
export { OFFER_BAR_RULE_ERRORS, OFFER_BAR_TEXT_MAX, OFFER_BAR_TEXT_MIN } from "./types";
export type {
  AdminOrderRow,
  AdminOrdersView,
  BuyerView,
  CommerceErrorCode,
  CommerceResult,
  CouponKind,
  CouponRuleError,
  CouponView,
  Offer,
  OrderStatus,
  PriceBreakdown,
  ProductKind,
  ProductView,
} from "./types";
export { COMMERCE_ERROR_CODES, COUPON_KINDS, COUPON_RULE_ERRORS, MAX_PERCENT, PRODUCT_KINDS } from "./types";
export { RECEIPT_JOB, receiptHandler } from "./jobs";
export type { OrderFilters, OrderStatusFilter } from "./admin-orders";
export { parseOrderFilters } from "./admin-orders";
export type { CodeListFilters, CodeStateFilter, OfferListFilters } from "./admin-offers";
export { parseBatch, parseCodeListFilters, parseOfferListFilters } from "./admin-offers";
export type {
  CodeState,
  OfferCodeLookup,
  OfferCodeView,
  OfferDetailsView,
  OfferDiscount,
  OfferDiscountKind,
  OfferRuleError,
  OffersListView,
  OfferSlip,
  OfferState,
  OfferView,
  OfferBatchView,
  PhoneImportResult,
  PhoneImportRow,
} from "./types";
export { MAX_CODES_PER_BATCH, MAX_OFFER_PERCENT, OFFER_DISCOUNT_KINDS, OFFER_RULE_ERRORS } from "./types";

/** What the service talks to. Defaults are the real integrations; tests hand in their own. */
export type CommerceDeps = {
  payments: PaymentsProvider;
  /** The provider name stored on orders and webhook events. */
  provider: string;
  /** The build environment (NODE_ENV). With `provider` it decides whether sample courses can be sold (T3a). */
  nodeEnv: string;
  enqueue: (job: string, payload: object, options?: { singletonKey?: string }) => Promise<void>;
  track: typeof analytics.track;
  now: () => Date;
  /** The buyer's name, contact email and phone (PII), read through auth's service (D101). */
  buyerContact: (userId: string) => Promise<BuyerContact>;
  /** The key of the learner's own mobile, to match codes locked to a number (D107). Null: no phone. From auth. */
  learnerPhoneKey: (userId: string) => Promise<string | null>;
};

const defaults = (): CommerceDeps => ({
  buyerContact: getBuyerContact,
  learnerPhoneKey,
  payments: defaultPayments,
  provider: env.PAYMENTS_PROVIDER,
  nodeEnv: env.NODE_ENV,
  enqueue: (job, payload, options) => queue.enqueue(job, payload, options),
  track: (sessionId, event, props) => analytics.track(sessionId, event, props),
  now: () => new Date(),
});
const withDefaults = (deps?: Partial<CommerceDeps>): CommerceDeps => ({ ...defaults(), ...deps });

/** Whether sample courses and bundles may be bought in this environment (T3a). Pages use it to hide their Buy buttons. */
export function samplesForSale(deps?: Partial<Pick<CommerceDeps, "nodeEnv" | "provider">>): boolean {
  const d = { nodeEnv: env.NODE_ENV, provider: env.PAYMENTS_PROVIDER, ...deps };
  return samplesSellable(d.nodeEnv, d.provider);
}

/** Pseudonymous analytics id for a user: a hash, never the raw id. */
const analyticsId = (userId: string) => createHash("sha256").update(`commerce:${userId}`).digest("hex").slice(0, 32);
const productId = (kind: ProductKind, slug: string) => `${kind}:${slug}`;

/** Analytics must never break a payment: failures are logged (no props) and dropped. */
function track(deps: CommerceDeps, ...args: Parameters<CommerceDeps["track"]>) {
  void Promise.resolve()
    .then(() => deps.track(...args))
    .catch(() => logger.warn("analytics event dropped", { event: args[1] }));
}

const toRule = (row: repo.CouponRow): CouponRule => ({
  kind: row.kind,
  value: row.value,
  productKind: row.productKind,
  productSlug: row.productSlug,
  endsAt: row.endsAt,
  maxUses: row.maxUses,
  usedCount: row.usedCount,
  active: row.active,
  oncePerLearner: row.oncePerLearner,
});

const toOfferRule = (row: offersRepo.OfferRow): OfferRule => ({
  paused: row.status === "paused",
  startsAt: row.startsAt,
  endsAt: row.endsAt,
  productRefs: row.productRefs,
});
const toOfferDiscount = (row: offersRepo.OfferRow): OfferDiscount => ({
  kind: row.discountKind,
  value: row.discountValue,
});

const toProductView = async (product: ProductForSale): Promise<ProductView> => {
  const titles = await courseTitles(product.courseSlugs);
  return {
    kind: product.kind,
    slug: product.slug,
    title: product.title,
    courses: product.courseSlugs.map((slug) => ({ slug, title: titles.get(slug) ?? slug })),
  };
};

export type CheckoutInput = { kind: ProductKind; slug: string; couponCode?: string | null };

/** How long an unpaid order holds a use of a limited coupon (a UPI approval can take a few minutes). */
const COUPON_HOLD_MS = 30 * 60 * 1000;

/** A typed code is a coupon (D84) or an institution code (D105). One namespace: both tables refuse the other's codes. */
type CodeDiscount =
  | { type: "coupon"; coupon: repo.CouponRow }
  | { type: "offer"; offer: offersRepo.OfferRow; code: offersRepo.OfferCodeRow };
/**
 * `learnerKey`: the logged-in learner's phone key (D107), read once when the code is locked to a number, so the checks at
 * Pay/Enrol reuse it inside the order's transaction. Null otherwise (no lock, logged out, or no phone).
 */
type Priced = {
  product: ProductForSale;
  price: PriceBreakdown;
  discount: CodeDiscount | null;
  learnerKey: string | null;
};

/** A coupon first (only a dash-free 4–20 code can be one), else an institution code in any case, dash or not. */
async function findCode(typed: string): Promise<CodeDiscount | null> {
  const couponCode = normalizeCode(typed);
  const coupon = couponCode ? await repo.findCouponByCode(couponCode) : undefined;
  if (coupon) return { type: "coupon", coupon };
  const offerCode = normalizeOfferCode(typed);
  const found = offerCode ? await offersRepo.findOfferCode(offerCode) : undefined;
  return found ? { type: "offer", ...found } : null;
}

const holdSince = (now: Date) => new Date(now.getTime() - COUPON_HOLD_MS);

/** The student at a check: their id, and their phone key (D107) when the code is locked to a number. */
type Student = { userId: string | null; phoneKey: string | null };

/**
 * The institution-code checks (D105) for this student. Outside a transaction for the preview; inside the order's
 * transaction (after the locks) at Pay/Enrol, so the second check sees every committed use. With no student (logged
 * out), nothing of theirs is known and any unpaid order holding the code counts as someone else's. A code locked to a
 * number (D107) is someone else's unless the student's own phone key matches; a logged-out preview cannot tell, so it
 * shows the price and the re-check after the OTP refuses it (as D106).
 */
async function checkOffer(
  found: { offer: offersRepo.OfferRow; code: offersRepo.OfferCodeRow },
  product: ProductForSale,
  student: Student,
  now: Date,
  tx?: repo.Tx,
) {
  const since = holdSince(now);
  const { userId } = student;
  // One after the other: a transaction is one connection.
  const heldByOther = await offersRepo.isHeldByOther(found.code.id, userId, since, tx);
  const studentUsedOffer = userId
    ? await offersRepo.studentUsedOffer(found.offer.id, found.code.id, userId, product, tx)
    : false;
  return checkOfferCode({
    offer: toOfferRule(found.offer),
    code: found.code,
    product: { kind: product.kind, slug: product.slug },
    now,
    heldByOther,
    studentUsedOffer,
    lockedToOther: userId != null && found.code.phoneKey !== student.phoneKey,
  });
}

/**
 * In the order's transaction: a lock per (offer, student), then the code row lock, then every check again. Two students
 * on one code, or one student on two codes of the same offer, queue here and the later one is refused.
 */
async function lockAndCheckOffer(
  tx: repo.Tx,
  found: { offer: offersRepo.OfferRow; code: offersRepo.OfferCodeRow },
  product: ProductForSale,
  student: { userId: string; phoneKey: string | null },
  now: Date,
): Promise<
  { ok: true; offer: offersRepo.OfferRow; code: offersRepo.OfferCodeRow } | { ok: false; code: CommerceErrorCode }
> {
  await offersRepo.lockOfferForStudent(tx, found.offer.id, student.userId);
  const locked = await offersRepo.lockOfferCode(tx, found.code.id);
  if (!locked) return { ok: false, code: "coupon_invalid" };
  const check = await checkOffer(locked, product, student, now, tx);
  return check.ok ? { ok: true, ...locked } : check;
}

/**
 * Product + typed code → price, or the error code. Shared by preview, start and the free enrolment, so all apply the
 * same rules. `userId` is the student (null when logged out), for the once-per-student and hold checks of D105 and the
 * phone lock of D107.
 */
async function priceFor(
  input: CheckoutInput,
  now: Date,
  userId: string | null,
  d: Pick<CommerceDeps, "learnerPhoneKey" | "nodeEnv" | "provider">,
): Promise<CommerceResult<Priced>> {
  // T3a: a sample course or bundle is not for sale where real money can move. Same answer as an unknown product.
  if (isSampleProduct(input.kind, input.slug) && !samplesSellable(d.nodeEnv, d.provider)) {
    return { ok: false, code: "not_found" };
  }
  const product = await getProductForSale(input.kind, input.slug);
  if (!product) return { ok: false, code: "not_found" };
  const pricedProduct = { kind: product.kind, slug: product.slug, pricePaise: product.pricePaise };
  if (input.couponCode == null || input.couponCode.trim() === "") {
    const price = priceOrder(pricedProduct, null, now) as PriceBreakdown;
    return { ok: true, product, price, discount: null, learnerKey: null };
  }
  const discount = await findCode(input.couponCode);
  if (!discount) return { ok: false, code: "coupon_invalid" };
  if (discount.type === "coupon") {
    // D106, D110: a once-per-person coupon needs to know the learner (a logged-out preview cannot; Pay checks again).
    // Only a paid or refunded order uses it up: a failed or abandoned payment leaves it usable, on any product.
    const learnerUsedIt =
      discount.coupon.oncePerLearner && userId ? await repo.learnerUsedCoupon(discount.coupon.id, userId) : false;
    const price = priceOrder(pricedProduct, toRule(discount.coupon), now, learnerUsedIt);
    if (!isPriced(price)) return { ok: false, code: price.code };
    return { ok: true, product, price, discount, learnerKey: null };
  }
  // D107: a code locked to a number needs the learner's own key (read once; the code's lock never changes).
  const learnerKey = discount.code.phoneKey && userId ? await d.learnerPhoneKey(userId) : null;
  const check = await checkOffer(discount, product, { userId, phoneKey: learnerKey }, now);
  if (!check.ok) return check;
  const price = offerPrice(product.pricePaise, toOfferDiscount(discount.offer));
  return { ok: true, product, price, discount, learnerKey };
}

/** What the order stores for its code: the coupon, or the institution code as printed. */
function orderCodeFields(discount: CodeDiscount | null) {
  if (!discount) return { couponId: null, couponCode: null, offerCodeId: null };
  if (discount.type === "coupon") {
    return { couponId: discount.coupon.id, couponCode: discount.coupon.code, offerCodeId: null };
  }
  return {
    couponId: null,
    couponCode: formatOfferCode(discount.offer.codePrefix, discount.code.code),
    offerCodeId: discount.code.id,
  };
}

/**
 * The offer bar's coupon on this product (D108): what it costs with it, for "Get it for ₹X with code Y" and the
 * checkout's suggestion. Null unless the bar shows right now (on, its coupon switched on, not ended, not used up), the
 * coupon works on this product and takes something off. With a learner, a once-per-person coupon they already paid with
 * (D106, D110) is not suggested. Only a coupon can be in the bar (an institution code is one student's, D105).
 * Nothing is applied: the learner still taps or types the code at checkout (D84).
 */
async function barOffer(product: ProductForSale, userId: string | null, now: Date): Promise<Offer | null> {
  const row = await repo.getOfferBarWithCoupon();
  if (!row?.coupon || !offerBarVisible(row.bar, row.coupon, now)) return null;
  const { coupon } = row;
  const learnerUsedIt = coupon.oncePerLearner && userId ? await repo.learnerUsedCoupon(coupon.id, userId) : false;
  const price = priceOrder(
    { kind: product.kind, slug: product.slug, pricePaise: product.pricePaise },
    toRule(coupon),
    now,
    learnerUsedIt,
  );
  if (!isPriced(price) || price.discountPaise <= 0) return null;
  return { source: "coupon", code: coupon.code, amountPaise: price.amountPaise };
}

/**
 * The logged-in learner's own institution offer on this product (D107): an open code from a phone list, locked to their
 * mobile, whose offer is active and within its dates. Each candidate passes every checkout rule (product, once per
 * student per offer, holds), and the lowest total wins. Null when they have no phone or no such code. Nothing is
 * applied: the learner taps Apply (D84).
 */
async function institutionOffer(
  product: ProductForSale,
  userId: string,
  now: Date,
  d: CommerceDeps,
): Promise<Offer | null> {
  const phoneKey = await d.learnerPhoneKey(userId);
  if (!phoneKey) return null;
  let best: Offer | null = null;
  for (const found of await offersRepo.lockedCodesForKey(phoneKey, now)) {
    const check = await checkOffer(found, product, { userId, phoneKey }, now);
    if (!check.ok) continue;
    const price = offerPrice(product.pricePaise, toOfferDiscount(found.offer));
    if (price.discountPaise <= 0 || (best && best.amountPaise <= price.amountPaise)) continue;
    best = {
      source: "institution",
      code: formatOfferCode(found.offer.codePrefix, found.code.code),
      amountPaise: price.amountPaise,
      institution: found.offer.institutionName,
    };
  }
  return best;
}

/** The one suggestion: the lower total wins, and a tie goes to the learner's institution offer (D107, D108). */
const lowerOffer = (coupon: Offer | null, institution: Offer | null): Offer | null =>
  !coupon || (institution && institution.amountPaise <= coupon.amountPaise) ? institution : coupon;

/**
 * The strip above the header (D108), for every public page: no session needed. Null when there is no bar, it is off, or
 * its coupon is switched off, ended or used up, so a dead code is never advertised. Read at request time (the clock
 * decides expiry). A database error hides the bar rather than breaking every page; it is logged by name only.
 */
export async function getOfferBar(deps?: Partial<CommerceDeps>): Promise<OfferBarView | null> {
  const now = withDefaults(deps).now();
  try {
    const row = await repo.getOfferBarWithCoupon();
    if (!row?.coupon || !offerBarVisible(row.bar, row.coupon, now)) return null;
    return {
      leadText: row.bar.leadText,
      highlight: row.bar.highlight,
      code: row.coupon.code,
      lastDay: barLastDay(row.coupon.endsAt, now),
    };
  } catch (err) {
    logger.warn("offer bar: read failed", { errorName: err instanceof Error ? err.name : "unknown" });
    return null;
  }
}

/** "Get it for ₹X with code Y" on a product page: the offer bar's coupon, when it works on this product (D100, D108). */
export async function offerFor(kind: ProductKind, slug: string, deps?: Partial<CommerceDeps>): Promise<Offer | null> {
  const product = await getProductForSale(kind, slug);
  if (!product) return null;
  return barOffer(product, null, withDefaults(deps).now());
}

/**
 * The price breakdown for the checkout's review step, and which of the product's courses the learner already owns (for
 * the "you already own X" note). With no code typed, it also suggests one code for this learner: the offer bar's coupon
 * (D108) or their own institution code from a phone list (D107), whichever costs less (a tie goes to the institution).
 * The checkout offers it with an Apply button; nothing is applied for them (D84). `buyer` is the learner's own name and
 * email (D101), so the checkout
 * knows whether to ask for them and where the receipt goes. With no `userId` (nobody logged in yet, D102) the price still
 * shows; `buyer` is then null and nothing is owned. Creates nothing.
 */
export async function previewCheckout(
  userId: string | null,
  input: CheckoutInput,
  deps?: Partial<CommerceDeps>,
): Promise<
  CommerceResult<{
    product: ProductView;
    price: PriceBreakdown;
    ownedSlugs: string[];
    offer: Offer | null;
    buyer: BuyerView | null;
  }>
> {
  const d = withDefaults(deps);
  const now = d.now();
  const priced = await priceFor(input, now, userId, d);
  if (!priced.ok) return priced;
  const [ownedList, contact] = userId
    ? await Promise.all([repo.activeCourseSlugs(userId), d.buyerContact(userId)])
    : [[], null];
  const owned = new Set(ownedList);
  // With no code typed: the bar's coupon (D108) and, for a logged-in learner, their own institution offer from a phone
  // list (D107). Only one is suggested: the lower total, a tie going to the institution.
  const offer = priced.discount
    ? null
    : lowerOffer(
        await barOffer(priced.product, userId, now),
        userId ? await institutionOffer(priced.product, userId, now, d) : null,
      );
  return {
    ok: true,
    product: await toProductView(priced.product),
    price: priced.price,
    ownedSlugs: priced.product.courseSlugs.filter((slug) => owned.has(slug)),
    offer,
    buyer: contact && { name: contact.name, email: contact.email },
  };
}

/**
 * Makes our order and the gateway order, and returns what the browser needs to open the hosted checkout. A single course
 * the learner already owns is refused; a bundle that overlaps owned courses is allowed (same price, D99). The coupon is
 * checked again here, so one switched off after the preview is refused. The buyer must have a name and a contact email
 * (D101: the receipt needs an address); the hosted checkout is prefilled with them and the verified phone.
 */
export async function startCheckout(
  userId: string,
  input: CheckoutInput,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ orderId: string; checkout: CheckoutParams }>> {
  const d = withDefaults(deps);
  const now = d.now();
  const priced = await priceFor(input, now, userId, d);
  if (!priced.ok) return priced;
  const { product, price, discount, learnerKey } = priced;
  // A ₹0 total never opens the gateway (D105): the checkout uses enrolFree instead. No order is made.
  if (price.amountPaise === 0) return { ok: false, code: "free_enrolment" };
  if (product.kind === "course" && (await repo.hasActiveEntitlement(userId, product.slug))) {
    return { ok: false, code: "already_owned" };
  }
  const buyer = await d.buyerContact(userId);
  if (!buyer.name.trim() || !buyer.email) return { ok: false, code: "details_required" };

  const made = await repo.transaction(async (tx): Promise<{ order: repo.OrderRow } | { error: CommerceErrorCode }> => {
    // A once-per-person coupon (D106, D110) was checked in priceFor above. Only a paid order uses it up, and making this
    // unpaid order does not, so there is nothing to serialise here: two open orders with it may exist, and each one that
    // is paid is granted (the accepted risk in D110).
    // A coupon with max uses: other learners' recent unpaid orders hold a use, so checkouts started at the same time
    // cannot all get a limited code. The lock makes them count one after another. A held order that is paid after its
    // hold ran out still grants (counted on paid).
    if (discount?.type === "coupon" && discount.coupon.maxUses != null) {
      const locked = await repo.lockCoupon(tx, discount.coupon.id);
      const held = await repo.countOpenCouponOrders(tx, discount.coupon.id, userId, holdSince(now));
      if (!locked || locked.maxUses == null || locked.usedCount + held >= locked.maxUses) {
        return { error: "coupon_used_up" };
      }
    }
    // An institution code (D105): checked again under its locks. The new order then holds it for 30 minutes.
    if (discount?.type === "offer") {
      const checked = await lockAndCheckOffer(tx, discount, product, { userId, phoneKey: learnerKey }, now);
      if (!checked.ok) return { error: checked.code };
    }
    const order = await repo.insertOrder(
      {
        userId,
        productKind: product.kind,
        productSlug: product.slug,
        productTitle: product.title,
        courseSlugs: product.courseSlugs,
        pricePaise: price.pricePaise,
        discountPaise: price.discountPaise,
        amountPaise: price.amountPaise,
        currency: "INR",
        ...orderCodeFields(discount),
        status: "created",
        provider: d.provider,
        createdAt: now,
        updatedAt: now,
      },
      tx,
    );
    return { order };
  });
  if ("error" in made) return { ok: false, code: made.error };
  const { order } = made;
  const pid = productId(product.kind, product.slug);

  try {
    const gateway = await d.payments.createOrder({
      orderId: order.id,
      amountPaise: price.amountPaise,
      currency: "INR",
      description: product.title,
      notes: { orderId: order.id },
    });
    await repo.setProviderRef(order.id, gateway.providerRef, now);
    track(d, analyticsId(userId), "checkout_started", { productId: pid, amountPaise: price.amountPaise });
    // The prefill is added here, after the gateway call, so personal data never reaches the gateway's order API or notes.
    const checkout: CheckoutParams = {
      ...gateway.checkout,
      prefill: { name: buyer.name, email: buyer.email, contact: buyer.phone },
    };
    return { ok: true, orderId: order.id, checkout };
  } catch (err) {
    await repo.markFailedIfCreated(order.id, now);
    // The gateway's message may echo request data: log its name only.
    logger.error("checkout: gateway order failed", {
      orderId: order.id,
      errorName: err instanceof Error ? err.name : "unknown",
    });
    track(d, analyticsId(userId), "payment_failed", {
      productId: pid,
      amountPaise: price.amountPaise,
      gatewayResult: "gateway_error",
    });
    return { ok: false, code: "gateway_error" };
  }
}

/** Marks the order paid in its own transaction, then does the after-commit work. */
async function markPaidAndNotify(orderId: string, paymentRef: string, d: CommerceDeps): Promise<boolean> {
  const paid = await repo.transaction((tx) => repo.markPaid(tx, orderId, paymentRef, d.now()));
  if (paid) await afterPaid(paid, d);
  return paid != null;
}

/**
 * After the commit, only for the call that changed the status: the receipt job and the analytics event. Neither may undo
 * the grant, so failures are logged (order id only); the receipt has a singleton key so it is never queued twice.
 */
async function afterPaid(order: repo.OrderRow, d: CommerceDeps) {
  try {
    await d.enqueue(RECEIPT_JOB, { orderId: order.id }, { singletonKey: order.id });
  } catch (err) {
    logger.error("receipt not queued", { orderId: order.id, errorName: err instanceof Error ? err.name : "unknown" });
  }
  track(d, analyticsId(order.userId), "payment_succeeded", {
    productId: productId(order.productKind, order.productSlug),
    amountPaise: order.amountPaise,
    gatewayResult: order.provider === FREE_PROVIDER ? "free" : "paid",
  });
}

/** The provider of a ₹0 enrolment: no gateway was involved (D105). */
const FREE_PROVIDER = "free";

/**
 * A free enrolment (D105): a ₹0 total from an institution code, without the payment gateway. Login, a name and a contact
 * email are required as for a payment (the enrolment email needs an address). In ONE transaction, under the same locks
 * as a payment: the code is checked again, a ₹0 order (provider `free`) is made and marked paid, the courses are
 * granted and the code is used. A repeat by the same student (double tap, refresh) returns the same order; another
 * student on the same code is refused. Then the receipt job (₹0) and `payment_succeeded { gatewayResult: "free" }`.
 */
export async function enrolFree(
  userId: string,
  input: CheckoutInput,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ orderId: string; status: OrderStatus }>> {
  const d = withDefaults(deps);
  const now = d.now();

  // Already enrolled with this very code (a double tap or a refresh after success): the same order, nothing new.
  const typed = input.couponCode ? normalizeOfferCode(input.couponCode) : null;
  const known = typed ? await offersRepo.findOfferCode(typed) : undefined;
  if (known && known.code.usedBy === userId) {
    const done = await repo.transaction((tx) => offersRepo.findPaidOrderForCode(tx, known.code.id, userId));
    if (done && done.productKind === input.kind && done.productSlug === input.slug) {
      return { ok: true, orderId: done.id, status: done.status };
    }
  }

  const priced = await priceFor(input, now, userId, d);
  if (!priced.ok) return priced;
  const { product, price, discount, learnerKey } = priced;
  if (price.amountPaise !== 0 || discount?.type !== "offer") return { ok: false, code: "payment_required" };
  if (product.kind === "course" && (await repo.hasActiveEntitlement(userId, product.slug))) {
    return { ok: false, code: "already_owned" };
  }
  const buyer = await d.buyerContact(userId);
  if (!buyer.name.trim() || !buyer.email) return { ok: false, code: "details_required" };

  const made = await repo.transaction(
    async (tx): Promise<{ order: repo.OrderRow; fresh: boolean } | { error: CommerceErrorCode }> => {
      await offersRepo.lockOfferForStudent(tx, discount.offer.id, userId);
      const locked = await offersRepo.lockOfferCode(tx, discount.code.id);
      if (!locked) return { error: "coupon_invalid" };
      // The racing twin of a double tap got here first: hand back its order.
      if (locked.code.usedBy === userId) {
        const done = await offersRepo.findPaidOrderForCode(tx, locked.code.id, userId);
        if (done && done.productKind === product.kind && done.productSlug === product.slug) {
          return { order: done, fresh: false };
        }
      }
      const check = await checkOffer(locked, product, { userId, phoneKey: learnerKey }, now, tx);
      if (!check.ok) return { error: check.code };
      const created = await repo.insertOrder(
        {
          userId,
          productKind: product.kind,
          productSlug: product.slug,
          productTitle: product.title,
          courseSlugs: product.courseSlugs,
          pricePaise: price.pricePaise,
          discountPaise: price.discountPaise,
          amountPaise: 0,
          currency: "INR",
          ...orderCodeFields(discount),
          status: "created",
          provider: FREE_PROVIDER,
          createdAt: now,
          updatedAt: now,
        },
        tx,
      );
      const paid = await repo.markPaid(tx, created.id, null, now);
      return paid ? { order: paid, fresh: true } : { error: "unknown" };
    },
  );
  if ("error" in made) return { ok: false, code: made.error };
  if (made.fresh) {
    logger.info("free enrolment", { orderId: made.order.id });
    await afterPaid(made.order, d);
  }
  return { ok: true, orderId: made.order.id, status: made.order.status };
}

export type ConfirmInput = { orderId: string; providerRef: string; paymentRef: string; signature: string };

/**
 * The browser's confirm after the hosted checkout succeeded. The order must be the learner's own and belong to that
 * gateway order, and the signature must verify. Returns the order's status afterwards (paid unless it was refunded).
 */
export async function confirmCheckout(
  userId: string,
  input: ConfirmInput,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ status: OrderStatus }>> {
  const d = withDefaults(deps);
  const order = await repo.getOrderForUser(input.orderId, userId);
  if (!order || order.providerRef == null || order.providerRef !== input.providerRef) {
    return { ok: false, code: "not_found" };
  }
  const verified = d.payments.verifyCheckout({
    providerRef: input.providerRef,
    paymentRef: input.paymentRef,
    signature: input.signature,
  });
  if (!verified) {
    logger.warn("checkout confirm: invalid signature", { orderId: order.id });
    return { ok: false, code: "invalid_signature" };
  }
  await markPaidAndNotify(order.id, input.paymentRef, d);
  const after = await repo.getOrder(order.id);
  return { ok: true, status: after?.status ?? order.status };
}

/**
 * Applies a verified webhook event. The event is recorded in the same transaction as its effect: a repeat delivery is a
 * no-op, and a crash part-way rolls both back so the gateway's retry applies it. Unknown orders are logged and ignored.
 */
export async function applyPaymentEvent(event: PaymentEvent, deps?: Partial<CommerceDeps>): Promise<void> {
  const d = withDefaults(deps);
  const now = d.now();
  const paid = await repo.transaction(async (tx) => {
    if (!(await repo.recordEvent(tx, d.provider, event.eventId, event.type))) return undefined;

    if (event.type === "payment.succeeded") {
      const order = event.providerRef
        ? await repo.findOrderByProviderRef(d.provider, event.providerRef, tx)
        : undefined;
      if (!order) {
        logger.warn("payment event: no matching order", { reason: "order_not_found", eventType: event.type });
        return undefined;
      }
      if (event.amountPaise !== order.amountPaise) {
        logger.error("payment event: amount mismatch", { reason: "amount_mismatch", orderId: order.id });
        return undefined;
      }
      return repo.markPaid(tx, order.id, event.paymentRef, now);
    }

    if (event.type === "payment.failed") {
      const order = event.providerRef
        ? await repo.findOrderByProviderRef(d.provider, event.providerRef, tx)
        : undefined;
      if (order && (await repo.markFailedIfCreated(order.id, now, tx))) {
        track(d, analyticsId(order.userId), "payment_failed", {
          productId: productId(order.productKind, order.productSlug),
          amountPaise: order.amountPaise,
          gatewayResult: "failed",
        });
      }
      return undefined;
    }

    if (event.type === "refund.processed") {
      // By payment ref; by the gateway order only when the refund beat the payment's own webhook (no payment ref saved
      // yet). A refund of a different payment on the same gateway order (a late or duplicate UPI payment) must not count
      // against the payment we kept, or it would revoke access the learner still paid for.
      let order = await repo.findOrderByPaymentRef(d.provider, event.paymentRef, tx);
      if (!order && event.providerRef) {
        const byGatewayOrder = await repo.findOrderByProviderRef(d.provider, event.providerRef, tx);
        if (byGatewayOrder && byGatewayOrder.paymentRef == null) order = byGatewayOrder;
        else if (byGatewayOrder) {
          logger.warn("refund event: other payment on the order", {
            reason: "payment_mismatch",
            orderId: byGatewayOrder.id,
          });
          return undefined;
        }
      }
      if (!order) {
        logger.warn("refund event: no matching order", { reason: "order_not_found" });
        return undefined;
      }
      const after = await repo.applyRefund(tx, order.id, event.amountPaise, event.paymentRef, now);
      if (after?.status === "refunded" && order.status !== "refunded") {
        logger.info("order refunded, access revoked", { orderId: order.id });
      }
      return undefined;
    }
    return undefined;
  });
  if (paid) await afterPaid(paid, d);
}

/** The status of the learner's own order, for the browser to poll while a payment is pending. */
export async function getOrderStatus(
  userId: string,
  orderId: string,
): Promise<CommerceResult<{ status: OrderStatus }>> {
  const order = await repo.getOrderForUser(orderId, userId);
  return order ? { ok: true, status: order.status } : { ok: false, code: "not_found" };
}

/**
 * The learner closed the hosted checkout without a success. Nothing changes on the order: it stays `created`, because a
 * UPI payment approved on the phone after the popup closed still completes, and its webhook must still grant access.
 * Returns the order's status, so the browser shows success (not "Pay" again, which could charge twice) when the
 * payment did go through. Counted as `payment_failed: dismissed` only while the order is still unpaid.
 */
export async function cancelCheckout(
  userId: string,
  orderId: string,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ status: OrderStatus }>> {
  const d = withDefaults(deps);
  const order = await repo.getOrderForUser(orderId, userId);
  if (!order) return { ok: false, code: "not_found" };
  if (order.status === "created") {
    track(d, analyticsId(userId), "payment_failed", {
      productId: productId(order.productKind, order.productSlug),
      amountPaise: order.amountPaise,
      gatewayResult: "dismissed",
    });
  }
  return { ok: true, status: order.status };
}

/** Courses the user may open (any active entitlement), sorted. The only source of "owned" for every screen. */
export async function ownedCourseSlugs(userId: string): Promise<string[]> {
  return repo.activeCourseSlugs(userId);
}

/**
 * Courses to show as "owned" on learner screens (My Learning, /learn, home): real entitlements, plus every published
 * real course for an admin (who may open them all, see `hasAccess`). Display only: checkout and `ownedCourseSlugs` still
 * use real entitlements.
 */
export async function visibleOwnedSlugs(userId: string): Promise<string[]> {
  const owned = await repo.activeCourseSlugs(userId);
  if (!(await isAdminUser(userId))) return owned;
  const real = (await listCourses()).filter((c) => c.kind === "real").map((c) => c.slug);
  return [...new Set([...owned, ...real])].sort();
}

/**
 * May this user open this paid course? For the video feature. An admin may open every course (including ones made after
 * they became admin), so no entitlement row is needed for them. Checkout still looks at real entitlements only.
 */
export async function hasAccess(userId: string, courseSlug: string): Promise<boolean> {
  if (await repo.hasActiveEntitlement(userId, courseSlug)) return true;
  return isAdminUser(userId);
}

export type AccessRow = { courseSlug: string; source: "manual" | "purchase"; grantedAt: string };

/**
 * Gives manual access (an admin's grant; `grantedBy` is the admin's user id). Idempotent: granting twice keeps one active
 * manual row. It never writes a purchase: a paid order grants through `repo.markPaid`, in the order's own transaction.
 */
export async function grantAccess(input: {
  userId: string;
  courseSlug: string;
  grantedBy: string;
}): Promise<CommerceResult> {
  if (!input.userId || !input.courseSlug || !input.grantedBy) return { ok: false, code: "invalid_input" };
  try {
    await repo.insertManualIfNoActive(input);
  } catch (err) {
    // 23503 = foreign key violation: no such user
    const e = err as { code?: string; cause?: { code?: string } };
    if (e?.code === "23503" || e?.cause?.code === "23503") return { ok: false, code: "invalid_input" };
    throw err;
  }
  return { ok: true };
}

/**
 * Ends ALL active access to the course for this learner, including access they paid for (the rows stay as history).
 * Idempotent. The admin screen must warn first when the access is a purchase (handoff 22b item 3); a refund does not go
 * through here, it ends only its own order's rows (`repo.applyRefund`).
 */
export async function revokeAccess(input: { userId: string; courseSlug: string }): Promise<CommerceResult> {
  if (!input.userId || !input.courseSlug) return { ok: false, code: "invalid_input" };
  await repo.revokeActive(input.userId, input.courseSlug, new Date());
  return { ok: true };
}

/**
 * Active access for one learner, one row per course, newest first. When a course has several active rows (a purchase and
 * a manual grant, or a bundle and a single purchase) the row shows as a purchase if any of them is, from the earliest grant.
 */
export async function listAccess(userId: string): Promise<AccessRow[]> {
  const byCourse = new Map<string, AccessRow>();
  for (const r of await repo.listActive(userId)) {
    const row: AccessRow = { courseSlug: r.courseSlug, source: r.source, grantedAt: r.grantedAt.toISOString() };
    const seen = byCourse.get(r.courseSlug);
    if (!seen) byCourse.set(r.courseSlug, row);
    else {
      // Rows arrive newest first, so a later one is older: keep the earliest date, and "purchase" wins over "manual".
      byCourse.set(r.courseSlug, {
        courseSlug: r.courseSlug,
        source: seen.source === "purchase" || row.source === "purchase" ? "purchase" : "manual",
        grantedAt: row.grantedAt,
      });
    }
  }
  return [...byCourse.values()].sort(
    (a, b) => b.grantedAt.localeCompare(a.grantedAt) || a.courseSlug.localeCompare(b.courseSlug),
  );
}

// ---- Admin: coupons (the action does requireAdmin() first; this is the second lock) ------------------------------

type AdminSession = Pick<SessionView, "role" | "userId">;
const isAdmin = (session: AdminSession) => session.role === "admin";
const COUPON_LIST_LIMIT = 500;

const toCouponView = (row: repo.CouponRow): CouponView => ({
  id: row.id,
  code: row.code,
  kind: row.kind,
  value: row.value,
  productKind: row.productKind,
  productSlug: row.productSlug,
  endsAt: row.endsAt.toISOString(),
  maxUses: row.maxUses,
  usedCount: row.usedCount,
  oncePerLearner: row.oncePerLearner,
  active: row.active,
  createdAt: row.createdAt.toISOString(),
});

/** The coupons list, and which coupon the offer bar features while it is on (for the "In top bar" badge, D108). */
export async function listCoupons(
  session: AdminSession,
): Promise<CommerceResult<{ coupons: CouponView[]; barCouponId: string | null }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const [rows, bar] = await Promise.all([repo.listCoupons(COUPON_LIST_LIMIT), repo.getOfferBarWithCoupon()]);
  return {
    ok: true,
    coupons: rows.map(toCouponView),
    barCouponId: bar?.bar.enabled ? bar.bar.couponId : null,
  };
}

export type CreateCouponInput = {
  code: string;
  kind: CouponKind;
  /** Percent (1–90), or a fixed amount in paise. */
  value: number;
  product: { kind: ProductKind; slug: string } | null;
  endsAt: Date;
  maxUses: number | null;
  /** Each learner may use it once (D106). Default off. */
  oncePerLearner?: boolean;
};

export async function createCoupon(
  session: AdminSession,
  input: CreateCouponInput,
  now: Date = new Date(),
): Promise<CommerceResult<{ coupon: CouponView }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  // Drafts count: an admin may set up a coupon for a course before it is published (checkout still refuses drafts).
  const limitedTo = input.product
    ? await getProductForSale(input.product.kind, input.product.slug, { includeDrafts: true })
    : null;
  const checked = validateNewCoupon(input satisfies NewCouponInput, now, () => limitedTo?.pricePaise ?? null);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const c = checked.coupon;
  // Coupons and institution codes share the checkout's code box (D105): a coupon may not take an institution code.
  if (await offersRepo.isOfferCode(c.code)) return { ok: false, code: "duplicate_code" };
  const row = await repo.insertCoupon({
    code: c.code,
    kind: c.kind,
    value: c.value,
    productKind: c.product?.kind ?? null,
    productSlug: c.product?.slug ?? null,
    endsAt: c.endsAt,
    oncePerLearner: c.oncePerLearner ?? false,
    maxUses: c.maxUses,
    createdBy: session.userId,
    createdAt: now,
  });
  if (!row) return { ok: false, code: "duplicate_code" };
  logger.info("coupon created", { couponId: row.id });
  return { ok: true, coupon: toCouponView(row) };
}

export type UpdateCouponInput = Omit<CreateCouponInput, "code">;

/**
 * Changes a coupon (everything except its code), mainly to extend an expired one without making a new code. The same
 * rules as a new coupon apply (see `validateCouponEdit`). Orders already paid keep the price they were charged: an
 * order stores its own amounts, so no past order changes.
 */
export async function updateCoupon(
  session: AdminSession,
  couponId: string,
  input: UpdateCouponInput,
  now: Date = new Date(),
): Promise<CommerceResult<{ coupon: CouponView }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const current = await repo.findCouponById(couponId);
  if (!current) return { ok: false, code: "not_found" };
  const limitedTo = input.product
    ? await getProductForSale(input.product.kind, input.product.slug, { includeDrafts: true })
    : null;
  const checked = validateCouponEdit(input, current, now, () => limitedTo?.pricePaise ?? null);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const c = checked.coupon;
  const row = await repo.updateCoupon(couponId, {
    kind: c.kind,
    value: c.value,
    productKind: c.product?.kind ?? null,
    productSlug: c.product?.slug ?? null,
    endsAt: c.endsAt,
    maxUses: c.maxUses,
    oncePerLearner: c.oncePerLearner ?? false,
  });
  if (!row) return { ok: false, code: "not_found" };
  logger.info("coupon updated", { couponId: row.id });
  return { ok: true, coupon: toCouponView(row) };
}

export async function setCouponActive(
  session: AdminSession,
  couponId: string,
  active: boolean,
): Promise<CommerceResult<{ coupon: CouponView }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const row = await repo.setCouponActive(couponId, active);
  if (!row) return { ok: false, code: "not_found" };
  logger.info("coupon switched", { couponId: row.id, active });
  return { ok: true, coupon: toCouponView(row) };
}

// ---- Admin: offer bar (D108). The page and the action call requireAdmin() first; this is the second lock ----------

/** Enough for the picker: there are rarely more than a handful of live public coupons. */
const BAR_COUPON_LIMIT = 200;

/** `titles` is keyed "<kind>:<slug>" (catalog `productTitles`). */
const toCouponOption = (row: repo.CouponRow, usable: boolean, titles: Map<string, string>): CouponOption => ({
  id: row.id,
  code: row.code,
  discountLabel: row.kind === "percent" ? `${row.value}%` : formatPaise(row.value),
  productTitle:
    row.productKind && row.productSlug
      ? (titles.get(`${row.productKind}:${row.productSlug}`) ?? row.productSlug)
      : null,
  endsAt: row.endsAt.toISOString(),
  oncePerLearner: row.oncePerLearner,
  usable,
});

const toBarSettings = (row: repo.OfferBarRow): OfferBarSettings => ({
  enabled: row.enabled,
  couponId: row.couponId,
  leadText: row.leadText,
  highlight: row.highlight,
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * The bar as saved (null before the first save) and the coupons the admin can pick: live ones (switched on, not ended,
 * not used up). The bar's own coupon is listed too once it is dead (`usable: false`), so the form can say why the bar
 * is hidden.
 */
export async function getOfferBarSettings(
  session: AdminSession,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ bar: OfferBarSettings | null; coupons: CouponOption[] }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const now = withDefaults(deps).now();
  const [row, live] = await Promise.all([repo.getOfferBarWithCoupon(), repo.listLiveCoupons(now, BAR_COUPON_LIMIT)]);
  const current = row?.coupon;
  const titles = await productTitles(
    [...live, ...(current ? [current] : [])].flatMap((c) =>
      c.productKind && c.productSlug ? [{ kind: c.productKind, slug: c.productSlug }] : [],
    ),
  );
  const coupons = live.map((c) => toCouponOption(c, true, titles));
  if (current && !live.some((c) => c.id === current.id)) {
    coupons.unshift(toCouponOption(current, couponLive(current, now), titles));
  }
  return { ok: true, bar: row ? toBarSettings(row.bar) : null, coupons };
}

export type SaveOfferBarInput = OfferBarInput;

/**
 * Saves the one bar (an upsert of row 1: the last save wins). On needs a live coupon; off keeps the settings for later.
 * The texts are plain text, 2–40 characters on one line (offer-bar.ts). Logs the switch and the coupon id, not the text.
 */
export async function saveOfferBar(
  session: AdminSession,
  input: SaveOfferBarInput,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ bar: OfferBarSettings }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const now = withDefaults(deps).now();
  const coupon = input.couponId ? await repo.findCouponById(input.couponId) : undefined;
  if (input.couponId && !coupon) return { ok: false, code: "invalid_input", reason: "coupon_unavailable" };
  const checked = validateOfferBar(input, coupon ?? null, now);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const row = await repo.upsertOfferBar({ ...checked.bar, updatedBy: session.userId, updatedAt: now });
  logger.info("offer bar saved", { enabled: row.enabled, couponId: row.couponId });
  return { ok: true, bar: toBarSettings(row) };
}

// ---- Admin: institution offers (D105). Pages and actions call requireAdmin() first; each function checks again ----

const offerDeps = (now: Date = new Date()): offersAdmin.OfferAdminDeps => ({
  now: () => now,
  appUrl: env.APP_URL,
  phoneKeys,
});

export type CreateOfferInput = NewOfferInput;

export const createOffer = (session: AdminSession, input: CreateOfferInput, now?: Date) =>
  offersAdmin.createOffer(session, input, offerDeps(now));
export const generateMoreCodes = (session: AdminSession, offerId: string, count: number, now?: Date) =>
  offersAdmin.generateMoreCodes(session, offerId, count, offerDeps(now));
export const listOffers = (session: AdminSession, filters: OfferListFilters, now?: Date) =>
  offersAdmin.listOffers(session, filters, offerDeps(now));
export const getOfferDetails = (session: AdminSession, offerId: string, filters: CodeListFilters, now?: Date) =>
  offersAdmin.getOfferDetails(session, offerId, filters, offerDeps(now));
export const setOfferPaused = (session: AdminSession, offerId: string, paused: boolean, now?: Date) =>
  offersAdmin.setOfferPaused(session, offerId, paused, offerDeps(now));
export const changeOfferEndDate = (session: AdminSession, offerId: string, endsAt: Date, now?: Date) =>
  offersAdmin.changeOfferEndDate(session, offerId, endsAt, offerDeps(now));
export const cancelOfferCode = (session: AdminSession, offerId: string, codeId: string, now?: Date) =>
  offersAdmin.cancelOfferCode(session, offerId, codeId, offerDeps(now));
export const offerCodesCsv = (session: AdminSession, offerId: string, now?: Date) =>
  offersAdmin.offerCodesCsv(session, offerId, offerDeps(now));
export const offerSlips = (session: AdminSession, offerId: string, batch: number | null, now?: Date) =>
  offersAdmin.offerSlips(session, offerId, batch, offerDeps(now));

// Phone lists (D107).
export type PhoneListInput = offersAdmin.PhoneListInput;
export const importPhoneList = (session: AdminSession, offerId: string, input: PhoneListInput, now?: Date) =>
  offersAdmin.importPhoneList(session, offerId, input, offerDeps(now));
export const cancelUnusedInBatch = (session: AdminSession, offerId: string, batch: number, now?: Date) =>
  offersAdmin.cancelUnusedInBatch(session, offerId, batch, offerDeps(now));
export const findOfferCodesByPhone = (session: AdminSession, phone: string, now?: Date) =>
  offersAdmin.findOfferCodesByPhone(session, phone, offerDeps(now));

// ---- Admin: purchases (D104). The page calls requireAdmin() first; this is the second lock -------------------------

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * One page of orders from our own table, newest first, with totals and a link to each payment in the gateway's
 * dashboard. No gateway API call. The buyer names it returns are PII: admin screen only, never logged.
 */
export async function listOrdersForAdmin(
  session: AdminSession,
  filters: OrderFilters,
  deps?: Partial<CommerceDeps>,
): Promise<CommerceResult<{ view: AdminOrdersView }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const d = withDefaults(deps);
  const query: repo.AdminOrderQuery = {
    status: filters.status === "all" ? null : filters.status,
    search: orderSearchTerms(filters.q),
  };
  const [{ rows, total }, stats] = await Promise.all([
    repo.listOrdersForAdmin(query, ORDERS_PAGE_SIZE, (filters.page - 1) * ORDERS_PAGE_SIZE),
    repo.orderTotals(new Date(d.now().getTime() - WEEK_MS)),
  ]);
  const codeIds = [...new Set(rows.flatMap((r) => (r.offerCodeId ? [r.offerCodeId] : [])))];
  const [names, institutions] = await Promise.all([
    getUserNames([...new Set(rows.map((r) => r.userId))]),
    offersRepo.institutionNamesForCodes(codeIds),
  ]);
  return {
    ok: true,
    view: {
      rows: rows.map((r) => ({
        id: r.id,
        productKind: r.productKind,
        productTitle: r.productTitle,
        buyerName: names.get(r.userId) ?? "",
        pricePaise: r.pricePaise,
        discountPaise: r.discountPaise,
        amountPaise: r.amountPaise,
        refundedPaise: r.refundedPaise,
        couponCode: r.couponCode,
        institutionName: r.offerCodeId ? (institutions.get(r.offerCodeId) ?? null) : null,
        status: r.status,
        paymentRef: r.paymentRef,
        providerRef: r.providerRef,
        // Only the gateway that made the order can link it (an old fake-gateway order gets no Razorpay link).
        dashboardUrl:
          r.provider === d.provider
            ? d.payments.dashboardUrl({ paymentRef: r.paymentRef, providerRef: r.providerRef })
            : null,
        createdAt: r.createdAt.toISOString(),
        paidAt: r.paidAt?.toISOString() ?? null,
      })),
      total,
      page: filters.page,
      pageCount: orderPageCount(total),
      stats,
    },
  };
}
