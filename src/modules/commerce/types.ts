// Safe to import from client components: types and constants only, no server code.
import type { PhoneCellReason } from "@/lib/phone-list";
// Codes are the contract; the UI owns all wording (same idea as leads' and auth's error codes).
export const COMMERCE_ERROR_CODES = [
  "invalid_input", // the input failed validation
  "not_found", // no such product or order (or the order belongs to someone else)
  "already_owned", // a single course the learner already has
  "coupon_invalid", // no such code, or it is switched off
  "coupon_expired", // the code's end date has passed
  "coupon_used_up", // the code reached its max uses
  "coupon_not_for_this", // the code is limited to another course or bundle
  "coupon_already_used", // a once-per-person coupon this learner already used (D106)
  "gateway_error", // the payment gateway could not start the payment
  "invalid_signature", // the payment confirmation did not verify
  "rate_limited", // too many tries in an hour (see retryAfterSec)
  "forbidden", // the caller is not an admin
  "duplicate_code", // admin: a coupon with this code exists
  "login_required", // nobody is logged in: the checkout shows its own OTP step (D101)
  "details_required", // the buyer has no name or no contact email yet (D101)
  "name_invalid", // the name is not a name (format or an abuse word)
  "name_blocked", // the name is a self-harm phrase: refused, and the helpline is shown (D70)
  "email_invalid", // not an email address
  // Institution offer codes (D105). Expired, unknown and wrong-product codes reuse the coupon codes above.
  "code_not_active_yet", // before the offer's start
  "code_used", // the code was used (paid or enrolled) or cancelled
  "code_not_yours", // a code from a phone list, locked to another mobile number (D107)
  "code_in_use", // another student's unpaid order holds the code (30 minutes)
  "offer_already_used", // this student already used a code from the same offer
  "offer_paused", // the admin paused the offer
  "free_enrolment", // the total is ₹0: use the free enrolment, not the payment gateway
  "payment_required", // the total is above ₹0: a free enrolment is refused
  "unknown", // anything unexpected
] as const;
export type CommerceErrorCode = (typeof COMMERCE_ERROR_CODES)[number];

/** Every refusal a typed code can get at checkout (coupons and offer codes): the checkout drops the code on these. */
export const CODE_ERROR_CODES = [
  "coupon_invalid",
  "coupon_expired",
  "coupon_used_up",
  "coupon_not_for_this",
  "coupon_already_used",
  "code_not_active_yet",
  "code_used",
  "code_not_yours",
  "code_in_use",
  "offer_already_used",
  "offer_paused",
] as const satisfies readonly CommerceErrorCode[];
export type CodeErrorCode = (typeof CODE_ERROR_CODES)[number];

/** Why the admin's new coupon was refused (D99). The admin form owns the wording. */
export const COUPON_RULE_ERRORS = [
  "bad_code", // not 4–20 letters or digits
  "bad_percent", // percent outside 1–90
  "bad_fixed", // fixed amount below ₹1
  "fixed_too_high", // would leave less than ₹1 on the product it is limited to
  "unknown_product", // limited to a course or bundle that does not exist
  "ends_in_past", // the end date has already passed
  "bad_max_uses", // max uses below 1
  "max_uses_below_used", // an edit set max uses under the number of times it was already used
] as const;
export type CouponRuleError = (typeof COUPON_RULE_ERRORS)[number];

/** Why the admin's new institution offer (or a change to one) was refused (D105). The admin form owns the wording. */
export const OFFER_RULE_ERRORS = [
  "bad_institution", // the name is not 2–80 characters
  "bad_percent", // percent outside 1–99 (100% is "free")
  "bad_fixed", // a ₹ amount below ₹1
  "bad_products", // "selected courses" with none ticked, or one that does not exist
  "bad_dates", // the end day is before the start day
  "ends_in_past", // the end day has already passed
  "bad_count", // number of students outside 0–2,000 at creation (1–2,000 for more codes), or a list over 2,000 numbers
  "bad_prefix", // the prefix is not 2–6 letters or digits
  "too_many_codes", // the offer would have more than 10,000 codes
  "offer_ended", // a phone list for an offer whose end has passed: change the end date first (D107)
] as const;
export type OfferRuleError = (typeof OFFER_RULE_ERRORS)[number];

/** Why the admin's offer bar was refused (D108). The admin form owns the wording. */
export const OFFER_BAR_RULE_ERRORS = [
  "bad_lead", // the lead text is not 2–40 plain characters on one line
  "bad_highlight", // the highlight is not 2–40 plain characters on one line
  "coupon_required", // the bar is on but has no coupon
  "coupon_unavailable", // the bar is on, but its coupon is switched off, ended, used up or gone
] as const;
export type OfferBarRuleError = (typeof OFFER_BAR_RULE_ERRORS)[number];

export type CommerceResult<T extends object = object> =
  | ({ ok: true } & T)
  | {
      ok: false;
      code: CommerceErrorCode;
      retryAfterSec?: number;
      reason?: CouponRuleError | OfferRuleError | OfferBarRuleError;
    };

export const PRODUCT_KINDS = ["course", "bundle"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const ORDER_STATUSES = ["created", "paid", "failed", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const COUPON_KINDS = ["percent", "fixed"] as const;
export type CouponKind = (typeof COUPON_KINDS)[number];

/** Razorpay's smallest charge (₹1). No coupon may take an order below it. */
export const MIN_AMOUNT_PAISE = 100;
/** Percent coupons are 1–90 (D99). */
export const MAX_PERCENT = 90;

/** The price breakdown the learner sees, in paise. */
export type PriceBreakdown = {
  pricePaise: number;
  discountPaise: number;
  amountPaise: number;
};

/**
 * A code suggested for a product right now, and what the product costs with it: the offer bar's coupon (D108), or the
 * logged-in learner's own institution code from a phone list (D107, with the institution's name).
 */
export type Offer = {
  source: "coupon" | "institution";
  code: string;
  amountPaise: number;
  institution?: string;
};

/** What the checkout shows for a product. Plain data, safe for a client component. */
export type ProductView = {
  kind: ProductKind;
  slug: string;
  title: string;
  courses: { slug: string; title: string }[];
};

/** The learner's own name and contact email, as the checkout shows them (D101). "" / null when not given yet. */
export type BuyerView = { name: string; email: string | null };

/** One order as the admin purchases list shows it (D104). Plain data. */
export type AdminOrderRow = {
  id: string;
  productKind: ProductKind;
  productTitle: string;
  /** The buyer's name (PII, admin screen only). "" when they never gave one. */
  buyerName: string;
  pricePaise: number;
  discountPaise: number;
  amountPaise: number;
  refundedPaise: number;
  couponCode: string | null;
  /** The institution whose offer code this order used (D105), or null for a coupon or no code. */
  institutionName: string | null;
  status: OrderStatus;
  paymentRef: string | null;
  providerRef: string | null;
  /** This payment in the gateway's dashboard, or null (fake gateway, or no gateway id yet). */
  dashboardUrl: string | null;
  createdAt: string; // ISO
  paidAt: string | null; // ISO
};

export type AdminOrdersView = {
  rows: AdminOrderRow[];
  total: number; // matching the filters
  page: number;
  pageCount: number;
  stats: {
    /** Paid and refunded orders, minus what was refunded. */
    netRevenuePaise: number;
    paidOrders: number;
    netRevenueLast7DaysPaise: number;
    refundedPaise: number;
  };
};

// ---- Institution offers (D105) -------------------------------------------------------------------------------------

export const OFFER_DISCOUNT_KINDS = ["percent", "fixed", "free"] as const;
export type OfferDiscountKind = (typeof OFFER_DISCOUNT_KINDS)[number];
/** Percent offers are 1–99; 100% is the "free" kind. */
export const MAX_OFFER_PERCENT = 99;
/** Codes made in one go, and in all for one offer. */
export const MAX_CODES_PER_BATCH = 2000;
export const MAX_CODES_PER_OFFER = 10_000;

export type OfferDiscount = { kind: OfferDiscountKind; /** percent, paise for "fixed", 0 for "free" */ value: number };

/** How an offer reads in the admin list. Worked out from the dates, the pause switch and the codes. */
export const OFFER_STATES = ["active", "paused", "scheduled", "expired", "all_used"] as const;
export type OfferState = (typeof OFFER_STATES)[number];

/** One code's state. `reserved` = another unpaid order holds it (30 minutes). */
export const CODE_STATES = ["unused", "reserved", "used", "cancelled"] as const;
export type CodeState = (typeof CODE_STATES)[number];

/** An offer as the admin screens show it. Plain data. */
export type OfferView = {
  id: string;
  institutionName: string;
  discount: OfferDiscount;
  /** Null = every course and bundle; else `{ kind, slug, title }` of each. */
  products: { kind: ProductKind; slug: string; title: string }[] | null;
  startsAt: string; // ISO, inclusive
  endsAt: string; // ISO, exclusive (midnight after the last day, India time)
  paused: boolean;
  codePrefix: string;
  state: OfferState;
  codes: { total: number; used: number; cancelled: number };
  batches: number;
  createdAt: string; // ISO
};

export type OfferCodeView = {
  id: string;
  /** As printed: PREFIX-XXXXXX. */
  code: string;
  batch: number;
  state: CodeState;
  usedAt: string | null; // ISO
  /** A code from a phone list (D107): the last 4 digits of its number. Null for a plain code. */
  phoneLast4: string | null;
};

/** What the admin search box found for a single code. */
export type OfferCodeLookup = { offer: OfferView; code: OfferCodeView };

export type OffersListView = {
  offers: OfferView[];
  total: number;
  page: number;
  pageCount: number;
  /** Set when the search text is one code. */
  codeMatch: OfferCodeLookup | null;
};

export type OfferDetailsView = {
  offer: OfferView;
  stats: {
    unused: number;
    reserved: number;
    used: number;
    cancelled: number;
    /** Paid (and free) orders made with this offer's codes, by course title. */
    enrolmentsByCourse: { slug: string; title: string; enrolments: number }[];
    totalDiscountPaise: number;
  };
  /** Each batch, oldest first (D107: plain QR batches and batches from a phone list). */
  batchList: OfferBatchView[];
  codes: OfferCodeView[];
  codesTotal: number;
  codesPage: number;
  codesPageCount: number;
};

/** One batch of an offer's codes. `open` = neither used nor cancelled (unused or reserved). */
export type OfferBatchView = { batch: number; kind: "plain" | "list"; total: number; used: number; open: number };

/** One printable slip. `phoneLast4`: "For mobile ending 3210" on a code from a phone list (D107). */
export type OfferSlip = { code: string; url: string; phoneLast4: string | null };

// ---- Phone lists (D107) ---------------------------------------------------------------------------------------------

/**
 * One number sent for a phone list, by its position in what the browser sent. `new` (dry run) or `created` (with the
 * printed code); `already_in_offer` = it has a live code in this offer; `duplicate` / `invalid` = the server's own re-check.
 * The server never sends a number back: the browser joins codes to the numbers it already has.
 */
export type PhoneImportRow =
  | { index: number; status: "new" | "already_in_offer" | "duplicate" }
  | { index: number; status: "created"; code: string }
  | { index: number; status: "invalid"; reason: PhoneCellReason };

/** `batch` is null on a dry run, and when no number was new (an empty batch is never written). */
export type PhoneImportResult = { batch: number | null; rows: PhoneImportRow[] };

// ---- Offer bar (D108) ----------------------------------------------------------------------------------------------

/** Each of the bar's two texts is 2–40 characters. */
export const OFFER_BAR_TEXT_MIN = 2;
export const OFFER_BAR_TEXT_MAX = 40;

/** What the site shows in the bar. Plain data; the texts are rendered as text only, never as HTML. */
export type OfferBarView = {
  leadText: string;
  highlight: string;
  code: string;
  /** "15 Jan" (with the year only when it is not this year): the last day the coupon works, India time. */
  lastDay: string;
};

/** The saved bar as the admin form edits it. */
export type OfferBarSettings = {
  enabled: boolean;
  couponId: string | null;
  leadText: string;
  highlight: string;
  updatedAt: string; // ISO
};

/** A coupon the admin can pick for the bar. */
export type CouponOption = {
  id: string;
  code: string;
  /** "25%" or "₹500". */
  discountLabel: string;
  /** The one product it works on, or null for every course and bundle. */
  productTitle: string | null;
  endsAt: string; // ISO, exclusive
  oncePerLearner: boolean;
  /** False only for the bar's current coupon once it is switched off, ended or used up. */
  usable: boolean;
};

/** A coupon as the admin list shows it. */
export type CouponView = {
  id: string;
  code: string;
  kind: CouponKind;
  value: number; // percent, or paise for a fixed coupon
  productKind: ProductKind | null;
  productSlug: string | null;
  endsAt: string; // ISO
  maxUses: number | null;
  usedCount: number;
  /** Each learner may use it once (D106). */
  oncePerLearner: boolean;
  active: boolean;
  createdAt: string; // ISO
};
