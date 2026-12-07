// PRIVATE to modules/commerce: the admin side of institution offers (D105, docs/specs/institution-offers.md) and their
// phone lists (D107, docs/specs/institution-phone-lists.md). Pages and
// actions reach it only through service.ts, which re-exports these functions. Every function takes the session and
// checks the admin role again (the page or action has already called requireAdmin()).
// Logs carry offer ids and counts only: no institution names, codes, phone numbers or other student data.
import { dateTimeIst, toCsv } from "@/lib/csv";
import { logger } from "@/lib/logger";
import { normalizePhone } from "@/lib/phone";
import { checkPhoneList } from "@/lib/phone-list";
import type { SessionView } from "@/modules/auth/service";
import { courseTitles, productTitles } from "@/modules/catalog/service";
import {
  CODES_PAGE_SIZE,
  OFFERS_PAGE_SIZE,
  pageCount,
  type CodeListFilters,
  type OfferListFilters,
} from "./admin-offers";
import { generateCodes, type RandomInt } from "./offer-codes";
import {
  codeState,
  formatOfferCode,
  normalizeOfferCode,
  offerState,
  validateCount,
  validateNewOffer,
  type NewOfferInput,
  type ProductRef,
} from "./offers";
import * as offersRepo from "./offers-repo";
import { transaction, type Tx } from "./repo";
import {
  MAX_CODES_PER_BATCH,
  MAX_CODES_PER_OFFER,
  PRODUCT_KINDS,
  type CodeState,
  type CommerceResult,
  type OfferCodeLookup,
  type OfferCodeView,
  type OfferDetailsView,
  type OfferSlip,
  type OffersListView,
  type OfferView,
  type PhoneImportResult,
  type PhoneImportRow,
  type ProductKind,
} from "./types";

type AdminSession = Pick<SessionView, "role" | "userId">;
const isAdmin = (session: AdminSession) => session.role === "admin";
const forbidden = { ok: false, code: "forbidden" } as const;
const notFound = { ok: false, code: "not_found" } as const;

/** How long an unpaid order holds a code (same as the checkout's hold). */
const HOLD_MS = 30 * 60 * 1000;
const holdSince = (now: Date) => new Date(now.getTime() - HOLD_MS);

export type OfferAdminDeps = {
  now: () => Date;
  rand?: RandomInt;
  appUrl: string;
  /** The keys that lock codes to these numbers (D107), from modules/auth (the only module that computes them). */
  phoneKeys: (numbers: readonly string[]) => string[];
};

// ---- Views ---------------------------------------------------------------------------------------------------------

function parseRef(ref: string): ProductRef | null {
  const [kind, slug] = ref.split(":");
  return kind && slug && (PRODUCT_KINDS as readonly string[]).includes(kind)
    ? { kind: kind as ProductKind, slug }
    : null;
}

/** Titles of every product these offers name, keyed "<kind>:<slug>" (sample or real courses, and bundles). */
function offerTitles(rows: readonly offersRepo.OfferRow[]): Promise<Map<string, string>> {
  return productTitles(rows.flatMap((r) => (r.productRefs ?? []).flatMap((ref) => parseRef(ref) ?? [])));
}

function productsOf(row: offersRepo.OfferRow, titles: Map<string, string>): OfferView["products"] {
  if (!row.productRefs) return null;
  return row.productRefs.flatMap((ref) => {
    const p = parseRef(ref);
    if (!p) return [];
    return [{ ...p, title: titles.get(ref) ?? p.slug }];
  });
}

function toOfferView(
  row: offersRepo.OfferRow,
  counts: offersRepo.CodeCounts | undefined,
  now: Date,
  titles: Map<string, string>,
): OfferView {
  const codes = { total: counts?.total ?? 0, used: counts?.used ?? 0, cancelled: counts?.cancelled ?? 0 };
  return {
    id: row.id,
    institutionName: row.institutionName,
    discount: { kind: row.discountKind, value: row.discountValue },
    products: productsOf(row, titles),
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    paused: row.status === "paused",
    codePrefix: row.codePrefix,
    state: offerState({ paused: row.status === "paused", startsAt: row.startsAt, endsAt: row.endsAt }, codes, now),
    codes,
    batches: counts?.batches ?? 0,
    createdAt: row.createdAt.toISOString(),
  };
}

const toCodeView = (prefix: string, row: offersRepo.CodeWithHeld): OfferCodeView => ({
  id: row.id,
  code: formatOfferCode(prefix, row.code),
  batch: row.batch,
  state: codeState(row, row.held),
  usedAt: row.usedAt?.toISOString() ?? null,
  phoneLast4: row.phoneLast4,
});

async function viewOf(row: offersRepo.OfferRow, now: Date): Promise<OfferView> {
  const [counts, titles] = await Promise.all([offersRepo.codeCountsFor([row.id]), offerTitles([row])]);
  return toOfferView(row, counts.get(row.id), now, titles);
}

// ---- Create and generate -------------------------------------------------------------------------------------------

/**
 * Inserts `count` new codes in one batch. Candidates already taken (as an offer code or a coupon) are skipped and made
 * again; the unique index settles a race. Throws (rolling the transaction back) if it cannot finish, which with ~887
 * million codes per prefix does not happen in practice.
 */
async function addCodes(tx: Tx, offer: offersRepo.OfferRow, batch: number, count: number, now: Date, rand?: RandomInt) {
  let inserted = 0;
  for (let round = 0; inserted < count && round < 5; round++) {
    const candidates = generateCodes(offer.codePrefix, count - inserted, new Set(), rand);
    const taken = await offersRepo.takenCodes(candidates, tx);
    const fresh = candidates.filter((c) => !taken.has(c));
    inserted += (await offersRepo.insertCodes(tx, offer.id, batch, fresh, now)).length;
  }
  if (inserted < count) throw new Error("offer codes: could not make enough unique codes");
  return inserted;
}

/** Creates the offer and its first batch of codes in one transaction. */
export async function createOffer(
  session: AdminSession,
  input: NewOfferInput,
  deps: OfferAdminDeps,
): Promise<CommerceResult<{ offerId: string }>> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  // Drafts count: an offer may name a course before it is published (checkout still refuses drafts).
  const known = await productTitles(input.products ?? []);
  const checked = validateNewOffer(input, now, (p) => known.has(`${p.kind}:${p.slug}`));
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const o = checked.offer;
  const offer = await transaction(async (tx) => {
    const created = await offersRepo.insertOffer(tx, {
      institutionName: o.institutionName,
      discountKind: o.discount.kind,
      discountValue: o.discount.value,
      productRefs: o.products ? o.products.map((p) => `${p.kind}:${p.slug}`) : null,
      startsAt: o.startsAt,
      endsAt: o.endsAt,
      status: "active",
      codePrefix: o.codePrefix,
      createdBy: session.userId,
      createdAt: now,
      updatedAt: now,
    });
    await addCodes(tx, created, 1, o.count, now, deps.rand);
    return created;
  });
  logger.info("offer created", { offerId: offer.id, codes: o.count });
  return { ok: true, offerId: offer.id };
}

/** A new batch of codes for an existing offer (new admissions). The offer row is locked, so batch numbers never clash. */
export async function generateMoreCodes(
  session: AdminSession,
  offerId: string,
  count: number,
  deps: OfferAdminDeps,
): Promise<CommerceResult<{ batch: number; added: number }>> {
  if (!isAdmin(session)) return forbidden;
  if (!validateCount(count)) return { ok: false, code: "invalid_input", reason: "bad_count" };
  const now = deps.now();
  const result = await transaction(async (tx) => {
    const offer = await offersRepo.lockOffer(tx, offerId);
    if (!offer) return null;
    const totals = await offersRepo.codeTotals(offerId, tx);
    if (totals.total + count > MAX_CODES_PER_OFFER) return "too_many" as const;
    const batch = totals.batches + 1;
    return { batch, added: await addCodes(tx, offer, batch, count, now, deps.rand) };
  });
  if (result == null) return notFound;
  if (result === "too_many") return { ok: false, code: "invalid_input", reason: "too_many_codes" };
  logger.info("offer codes added", { offerId, batch: result.batch, codes: result.added });
  return { ok: true, ...result };
}

// ---- Phone lists (D107) -----------------------------------------------------------------------------------------------

type ListEntry = { index: number; key: string; last4: string };

/**
 * Inserts one code per number, locked to it, as one batch. Like addCodes: candidates taken as an offer code or a coupon
 * are made again; returns phone key → canonical code. Throws (rolling back) if it cannot finish.
 */
async function addListCodes(
  tx: Tx,
  offer: offersRepo.OfferRow,
  batch: number,
  entries: ListEntry[],
  now: Date,
  rand?: RandomInt,
): Promise<Map<string, string>> {
  const made = new Map<string, string>();
  let pending = entries;
  for (let round = 0; pending.length > 0 && round < 5; round++) {
    const candidates = generateCodes(offer.codePrefix, pending.length, new Set(), rand);
    const taken = await offersRepo.takenCodes(candidates, tx);
    const fresh = candidates.filter((c) => !taken.has(c));
    const rows = pending
      .slice(0, fresh.length)
      .map((e, i) => ({ code: fresh[i]!, phoneKey: e.key, phoneLast4: e.last4 }));
    for (const r of await offersRepo.insertListBatch(tx, offer.id, batch, rows, now)) {
      if (r.phoneKey) made.set(r.phoneKey, r.code);
    }
    pending = pending.filter((e) => !made.has(e.key));
  }
  if (pending.length > 0) throw new Error("offer codes: could not make enough unique codes");
  return made;
}

export type PhoneListInput = { numbers: readonly string[]; dryRun: boolean };

/**
 * Codes from a phone list (D107): one per number, each locked to it. `numbers` are what the admin's browser found valid
 * (as +91…); every one is checked again here. A number with a live code in this offer is skipped (`already_in_offer`; a
 * cancelled code does not block a re-issue). A dry run stops before writing. The real run locks the offer row, so two
 * uploads to one offer run one after the other and the second sees the first's codes; no new number = no batch. Only
 * keys and last 4 digits are stored. The rows go back by position with the printed codes: never a number.
 */
export async function importPhoneList(
  session: AdminSession,
  offerId: string,
  input: PhoneListInput,
  deps: Pick<OfferAdminDeps, "now" | "rand" | "phoneKeys">,
): Promise<CommerceResult<PhoneImportResult>> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  const rows: PhoneImportRow[] = [];
  const valid: { index: number; e164: string }[] = [];
  checkPhoneList(input.numbers).forEach((result, index) => {
    if (result.status === "valid") valid.push({ index, e164: result.e164 });
    else if (result.status === "duplicate") rows[index] = { index, status: "duplicate" };
    else if (result.status === "invalid") rows[index] = { index, status: "invalid", reason: result.reason };
    else rows[index] = { index, status: "invalid", reason: "not_mobile" };
  });
  if (valid.length > MAX_CODES_PER_BATCH) return { ok: false, code: "invalid_input", reason: "bad_count" };
  const offer = await offersRepo.getOffer(offerId);
  if (!offer) return notFound;
  if (now.getTime() >= offer.endsAt.getTime()) return { ok: false, code: "invalid_input", reason: "offer_ended" };

  const keys = deps.phoneKeys(valid.map((v) => v.e164));
  const entries: ListEntry[] = valid.map((v, i) => ({ index: v.index, key: keys[i]!, last4: v.e164.slice(-4) }));
  const done = (batch: number | null) => ({ ok: true as const, batch, rows: rows.filter(Boolean) });

  if (input.dryRun) {
    const live = await offersRepo.liveKeysInOffer(offerId, keys);
    for (const e of entries) rows[e.index] = { index: e.index, status: live.has(e.key) ? "already_in_offer" : "new" };
    return done(null);
  }

  const result = await transaction(async (tx) => {
    const locked = await offersRepo.lockOffer(tx, offerId);
    if (!locked) return "not_found" as const;
    if (now.getTime() >= locked.endsAt.getTime()) return "offer_ended" as const;
    const live = await offersRepo.liveKeysInOffer(offerId, keys, tx);
    const fresh = entries.filter((e) => !live.has(e.key));
    // A double tap or a second admin: every number already has its code, so no empty batch is written.
    if (fresh.length === 0) return { batch: null, made: new Map<string, string>() };
    const totals = await offersRepo.codeTotals(offerId, tx);
    if (totals.total + fresh.length > MAX_CODES_PER_OFFER) return "too_many" as const;
    const batch = totals.batches + 1;
    return { batch, made: await addListCodes(tx, locked, batch, fresh, now, deps.rand) };
  });
  if (result === "not_found") return notFound;
  if (result === "offer_ended") return { ok: false, code: "invalid_input", reason: "offer_ended" };
  if (result === "too_many") return { ok: false, code: "invalid_input", reason: "too_many_codes" };

  for (const e of entries) {
    const code = result.made.get(e.key);
    rows[e.index] = code
      ? { index: e.index, status: "created", code: formatOfferCode(offer.codePrefix, code) }
      : { index: e.index, status: "already_in_offer" };
  }
  logger.info("offer phone list imported", {
    offerId,
    batch: result.batch,
    created: result.made.size,
    skipped: entries.length - result.made.size,
    invalid: input.numbers.length - entries.length,
  });
  return done(result.batch);
}

/** Cancels every unused code of one batch (a wrong list uploaded). Used codes are left alone. */
export async function cancelUnusedInBatch(
  session: AdminSession,
  offerId: string,
  batch: number,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult<{ cancelled: number }>> {
  if (!isAdmin(session)) return forbidden;
  if (!Number.isInteger(batch) || batch < 1) return { ok: false, code: "invalid_input" };
  if (!(await offersRepo.getOffer(offerId))) return notFound;
  const cancelled = await offersRepo.cancelUnusedInBatch(offerId, batch, deps.now());
  logger.info("offer batch cancelled", { offerId, batch, cancelled });
  return { ok: true, cancelled };
}

/**
 * Every code locked to this mobile number, in every offer (D107: "a student says their code doesn't work"). The number is
 * hashed and looked up; it is never stored, logged or sent back. Called through a POST action, so it is never in a URL.
 */
export async function findOfferCodesByPhone(
  session: AdminSession,
  phone: string,
  deps: Pick<OfferAdminDeps, "now" | "phoneKeys">,
): Promise<CommerceResult<{ matches: OfferCodeLookup[] }>> {
  if (!isAdmin(session)) return forbidden;
  const e164 = normalizePhone(phone);
  if (!e164) return { ok: false, code: "invalid_input" };
  const now = deps.now();
  const [key] = deps.phoneKeys([e164]);
  const found = await offersRepo.codesByKey(key!, holdSince(now));
  const [counts, titles] = await Promise.all([
    offersRepo.codeCountsFor([...new Set(found.map((f) => f.offer.id))]),
    offerTitles(found.map((f) => f.offer)),
  ]);
  return {
    ok: true,
    matches: found.map((f) => ({
      offer: toOfferView(f.offer, counts.get(f.offer.id), now, titles),
      code: toCodeView(f.offer.codePrefix, f.code),
    })),
  };
}

// ---- Read ----------------------------------------------------------------------------------------------------------

/** The offers list, newest first. A search that is one code also returns that code with its offer and state. */
export async function listOffers(
  session: AdminSession,
  filters: OfferListFilters,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult<{ view: OffersListView }>> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  const canonical = filters.q ? normalizeOfferCode(filters.q) : null;
  const [match, { rows, total }] = await Promise.all([
    canonical ? offersRepo.findCodeForAdmin(canonical, holdSince(now)) : Promise.resolve(undefined),
    offersRepo.listOffers(filters.q, OFFERS_PAGE_SIZE, (filters.page - 1) * OFFERS_PAGE_SIZE),
  ]);
  const [counts, titles] = await Promise.all([
    offersRepo.codeCountsFor([...rows.map((r) => r.id), ...(match ? [match.offer.id] : [])]),
    offerTitles([...rows, ...(match ? [match.offer] : [])]),
  ]);
  return {
    ok: true,
    view: {
      offers: rows.map((r) => toOfferView(r, counts.get(r.id), now, titles)),
      total,
      page: filters.page,
      pageCount: pageCount(total, OFFERS_PAGE_SIZE),
      codeMatch: match
        ? {
            offer: toOfferView(match.offer, counts.get(match.offer.id), now, titles),
            code: toCodeView(match.offer.codePrefix, match.code),
          }
        : null,
    },
  };
}

/** One offer: its numbers (codes by state, enrolments per course, discount given) and one page of its codes. */
export async function getOfferDetails(
  session: AdminSession,
  offerId: string,
  filters: CodeListFilters,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult<{ view: OfferDetailsView }>> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  const row = await offersRepo.getOffer(offerId);
  if (!row) return notFound;
  const since = holdSince(now);
  const [offer, states, usage, codes, batches] = await Promise.all([
    viewOf(row, now),
    offersRepo.codeStateCounts(offerId, since),
    offersRepo.offerUsage(offerId),
    offersRepo.listCodes(offerId, filters.state, since, CODES_PAGE_SIZE, (filters.page - 1) * CODES_PAGE_SIZE),
    offersRepo.batchSummaries(offerId),
  ]);
  const titles = await courseTitles(usage.byCourse.map((c) => c.slug));
  return {
    ok: true,
    view: {
      offer,
      stats: {
        ...states,
        enrolmentsByCourse: usage.byCourse
          .map((c) => ({ slug: c.slug, title: titles.get(c.slug) ?? c.slug, enrolments: c.n }))
          .sort((a, b) => b.enrolments - a.enrolments || a.title.localeCompare(b.title)),
        totalDiscountPaise: usage.totalDiscountPaise,
      },
      batchList: batches.map((b) => ({
        batch: b.batch,
        kind: b.list ? "list" : "plain",
        total: b.total,
        used: b.used,
        open: b.open,
      })),
      codes: codes.rows.map((c) => toCodeView(row.codePrefix, c)),
      codesTotal: codes.total,
      codesPage: filters.page,
      codesPageCount: pageCount(codes.total, CODES_PAGE_SIZE),
    },
  };
}

// ---- Change --------------------------------------------------------------------------------------------------------

/** Pausing stops every code of the offer at the next Apply or Pay; resuming lets them work again. */
export async function setOfferPaused(
  session: AdminSession,
  offerId: string,
  paused: boolean,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult> {
  if (!isAdmin(session)) return forbidden;
  const row = await offersRepo.setOfferStatus(offerId, paused ? "paused" : "active", deps.now());
  if (!row) return notFound;
  logger.info("offer switched", { offerId, paused });
  return { ok: true };
}

/** A new (exclusive) end: never in the past and never before the start. */
export async function changeOfferEndDate(
  session: AdminSession,
  offerId: string,
  endsAt: Date,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  const row = await offersRepo.getOffer(offerId);
  if (!row) return notFound;
  if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= now.getTime()) {
    return { ok: false, code: "invalid_input", reason: "ends_in_past" };
  }
  if (endsAt.getTime() <= row.startsAt.getTime()) return { ok: false, code: "invalid_input", reason: "bad_dates" };
  await offersRepo.setOfferEndsAt(offerId, endsAt, now);
  logger.info("offer end changed", { offerId });
  return { ok: true };
}

/** Cancels one unused code (a lost slip). A cancelled code is refused like a used one. */
export async function cancelOfferCode(
  session: AdminSession,
  offerId: string,
  codeId: string,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult> {
  if (!isAdmin(session)) return forbidden;
  const row = await offersRepo.cancelCode(offerId, codeId, deps.now());
  if (!row) return notFound;
  logger.info("offer code cancelled", { offerId });
  return { ok: true };
}

// ---- Downloads -----------------------------------------------------------------------------------------------------

const STATE_LABEL: Record<CodeState, string> = {
  unused: "Unused",
  reserved: "Reserved",
  used: "Used",
  cancelled: "Cancelled",
};

/**
 * Every code with its state and used date (India time), for teachers who share codes digitally. A code from a phone
 * list (D107) shows the last 4 digits of its number, never the number.
 */
export async function offerCodesCsv(
  session: AdminSession,
  offerId: string,
  deps: Pick<OfferAdminDeps, "now">,
): Promise<CommerceResult<{ csv: string; filename: string }>> {
  if (!isAdmin(session)) return forbidden;
  const row = await offersRepo.getOffer(offerId);
  if (!row) return notFound;
  const codes = await offersRepo.allCodes(offerId, null, holdSince(deps.now()));
  const csv = toCsv(
    ["Code", "Status", "Used on", "Batch", "Mobile ending"],
    codes.map((c) => [
      formatOfferCode(row.codePrefix, c.code),
      STATE_LABEL[codeState(c, c.held)],
      c.usedAt ? dateTimeIst(c.usedAt) : "",
      String(c.batch),
      c.phoneLast4 ?? "",
    ]),
  );
  return { ok: true, csv, filename: `${row.codePrefix.toLowerCase()}-codes.csv` };
}

/**
 * The slips to print: codes that can still be used (unused or reserved), of one batch or all. Each QR opens the site
 * with the code, on the course page when the offer is for one course, else on the courses list.
 */
export async function offerSlips(
  session: AdminSession,
  offerId: string,
  batch: number | null,
  deps: Pick<OfferAdminDeps, "now" | "appUrl">,
): Promise<CommerceResult<{ offer: OfferView; slips: OfferSlip[] }>> {
  if (!isAdmin(session)) return forbidden;
  const now = deps.now();
  const row = await offersRepo.getOffer(offerId);
  if (!row) return notFound;
  const [offer, codes] = await Promise.all([viewOf(row, now), offersRepo.allCodes(offerId, batch, holdSince(now))]);
  const only = offer.products?.length === 1 && offer.products[0]!.kind === "course" ? offer.products[0]!.slug : null;
  const base = new URL(only ? `/learn/${only}` : "/learn", deps.appUrl);
  const slips = codes
    .filter((c) => !c.usedAt && !c.cancelledAt)
    .map((c) => {
      const code = formatOfferCode(row.codePrefix, c.code);
      const url = new URL(base);
      url.searchParams.set("code", code);
      return { code, url: url.toString(), phoneLast4: c.phoneLast4 };
    });
  return { ok: true, offer, slips };
}
