// PRIVATE to modules/commerce: database access only. No rules live here (those are in service.ts, pricing.ts, coupons.ts).
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { coupons, entitlements, offerBar, offerCodes, orders, paymentEvents } from "./schema";

export type OrderRow = typeof orders.$inferSelect;
export type NewOrderRow = typeof orders.$inferInsert;
export type CouponRow = typeof coupons.$inferSelect;
export type NewCouponRow = typeof coupons.$inferInsert;
export type OfferBarRow = typeof offerBar.$inferSelect;

/** The database, or an open transaction: functions that take one run inside the caller's transaction. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

/** Runs `work` in one transaction. */
export const transaction = <T>(work: (tx: Tx) => Promise<T>) => db.transaction(work);

// ---- Coupons -------------------------------------------------------------------------------------------------------

export async function findCouponByCode(code: string): Promise<CouponRow | undefined> {
  const [row] = await db.select().from(coupons).where(eq(coupons.code, code));
  return row;
}

export async function listCoupons(limit: number): Promise<CouponRow[]> {
  return db.select().from(coupons).orderBy(desc(coupons.createdAt), asc(coupons.code)).limit(limit);
}

/** Undefined when the code is taken (the unique index decides). */
export async function insertCoupon(row: NewCouponRow): Promise<CouponRow | undefined> {
  const [created] = await db.insert(coupons).values(row).onConflictDoNothing().returning();
  return created;
}

export async function setCouponActive(id: string, active: boolean): Promise<CouponRow | undefined> {
  const [row] = await db.update(coupons).set({ active }).where(eq(coupons.id, id)).returning();
  return row;
}

/** An admin's edit: everything but the code (and the counters, which only checkout moves). */
export async function updateCoupon(
  id: string,
  fields: Pick<
    NewCouponRow,
    "kind" | "value" | "productKind" | "productSlug" | "endsAt" | "maxUses" | "oncePerLearner"
  >,
): Promise<CouponRow | undefined> {
  const [row] = await db.update(coupons).set(fields).where(eq(coupons.id, id)).returning();
  return row;
}

export async function findCouponById(id: string): Promise<CouponRow | undefined> {
  const [row] = await db.select().from(coupons).where(eq(coupons.id, id));
  return row;
}

/** Coupons that could be advertised now: switched on, not ended, not used up. Soonest end first. */
export async function listLiveCoupons(now: Date, limit: number): Promise<CouponRow[]> {
  return db
    .select()
    .from(coupons)
    .where(
      and(
        eq(coupons.active, true),
        gt(coupons.endsAt, now),
        or(isNull(coupons.maxUses), lt(coupons.usedCount, coupons.maxUses)),
      ),
    )
    .orderBy(asc(coupons.endsAt), asc(coupons.code))
    .limit(limit);
}

// ---- Offer bar (D108): one row, id = 1 -----------------------------------------------------------------------------

/** The bar and its coupon in one query (the site reads this on every page view). Undefined when there is no row. */
export async function getOfferBarWithCoupon(): Promise<{ bar: OfferBarRow; coupon: CouponRow | null } | undefined> {
  const [row] = await db
    .select({ bar: offerBar, coupon: coupons })
    .from(offerBar)
    .leftJoin(coupons, eq(coupons.id, offerBar.couponId))
    .where(eq(offerBar.id, 1));
  return row;
}

/** Writes row 1. Two admins saving at once: the last save wins. */
export async function upsertOfferBar(row: Omit<typeof offerBar.$inferInsert, "id">): Promise<OfferBarRow> {
  const [saved] = await db
    .insert(offerBar)
    .values({ ...row, id: 1 })
    .onConflictDoUpdate({ target: offerBar.id, set: row })
    .returning();
  return saved!;
}

// ---- Orders --------------------------------------------------------------------------------------------------------

export async function insertOrder(row: NewOrderRow, tx: Executor = db): Promise<OrderRow> {
  const [created] = await tx.insert(orders).values(row).returning();
  return created!;
}

/** Reads the coupon with a row lock, so checkouts using it queue up behind each other until the transaction ends. */
export async function lockCoupon(tx: Tx, id: string): Promise<CouponRow | undefined> {
  const [row] = await tx.select().from(coupons).where(eq(coupons.id, id)).for("update");
  return row;
}

/** Unpaid orders (created or failed) using the coupon since `since`, not counting `exceptUserId`'s own. */
export async function countOpenCouponOrders(tx: Tx, couponId: string, exceptUserId: string, since: Date) {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(
      and(
        eq(orders.couponId, couponId),
        inArray(orders.status, ["created", "failed"]),
        gte(orders.createdAt, since),
        ne(orders.userId, exceptUserId),
      ),
    );
  return row?.n ?? 0;
}

/**
 * D106, D110: has this learner used this coupon, that is, do they have a paid or refunded order with it? An unpaid order
 * (created or failed, on any product) never counts: a failed or abandoned payment leaves the code usable.
 */
export async function learnerUsedCoupon(couponId: string, userId: string, tx: Executor = db): Promise<boolean> {
  const [row] = await tx
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.couponId, couponId), eq(orders.userId, userId), inArray(orders.status, ["paid", "refunded"])))
    .limit(1);
  return row != null;
}

export async function setProviderRef(id: string, providerRef: string, now: Date): Promise<void> {
  await db.update(orders).set({ providerRef, updatedAt: now }).where(eq(orders.id, id));
}

export async function getOrder(id: string, tx: Executor = db): Promise<OrderRow | undefined> {
  const [row] = await tx.select().from(orders).where(eq(orders.id, id));
  return row;
}

/** The learner's own order only: someone else's id finds nothing. */
export async function getOrderForUser(id: string, userId: string): Promise<OrderRow | undefined> {
  const [row] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.userId, userId)));
  return row;
}

export async function findOrderByProviderRef(provider: string, providerRef: string, tx: Executor = db) {
  const [row] = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.provider, provider), eq(orders.providerRef, providerRef)));
  return row;
}

export async function findOrderByPaymentRef(provider: string, paymentRef: string, tx: Executor = db) {
  const [row] = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.provider, provider), eq(orders.paymentRef, paymentRef)));
  return row;
}

/** Only a `created` order becomes `failed`: a paid, refunded or already failed one is left alone. */
export async function markFailedIfCreated(id: string, now: Date, tx: Executor = db): Promise<boolean> {
  const rows = await tx
    .update(orders)
    .set({ status: "failed", updatedAt: now })
    .where(and(eq(orders.id, id), eq(orders.status, "created")))
    .returning({ id: orders.id });
  return rows.length > 0;
}

/**
 * Marks the order paid and grants its courses, in the caller's transaction. The guarded update lets exactly one caller
 * through (browser confirm and webhook can race): the loser gets undefined and changes nothing. Entitlement rows are
 * unique per (order, course), and the coupon is counted once, by the winner.
 */
export async function markPaid(
  tx: Tx,
  orderId: string,
  paymentRef: string | null,
  now: Date,
): Promise<OrderRow | undefined> {
  const [paid] = await tx
    .update(orders)
    .set({ status: "paid", paymentRef, paidAt: now, updatedAt: now })
    .where(and(eq(orders.id, orderId), inArray(orders.status, ["created", "failed"])))
    .returning();
  if (!paid) return undefined;
  if (paid.courseSlugs.length > 0) {
    await tx
      .insert(entitlements)
      .values(
        paid.courseSlugs.map((courseSlug) => ({
          userId: paid.userId,
          courseSlug,
          source: "purchase" as const,
          orderId: paid.id,
          grantedAt: now,
        })),
      )
      .onConflictDoNothing({ target: [entitlements.orderId, entitlements.courseSlug] });
  }
  if (paid.couponId) {
    await tx
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(eq(coupons.id, paid.couponId));
  }
  // An institution code is single use (D105): it is used once its order is paid, in this same transaction. A code
  // already used by another order (paid after its 30-minute hold ran out) keeps its first use; the payment still grants.
  if (paid.offerCodeId) {
    await tx
      .update(offerCodes)
      .set({ usedAt: now, usedBy: paid.userId })
      .where(and(eq(offerCodes.id, paid.offerCodeId), isNull(offerCodes.usedAt)));
  }
  return paid;
}

/**
 * Adds a refund to the order. When the total refunded reaches the amount paid, the order becomes `refunded` and the
 * entitlements it granted are revoked (other orders' entitlements for the same course stay). Returns the order after.
 *
 * Webhooks can arrive out of order: a refund may land before the payment was recorded (tab closed, `order.paid` not in
 * yet). Then the payment ref is saved from the refund, and a full refund still makes the order `refunded`, which is
 * final: the late `order.paid` or browser confirm finds no `created`/`failed` order and grants nothing.
 */
export async function applyRefund(tx: Tx, orderId: string, amountPaise: number, paymentRef: string, now: Date) {
  const [order] = await tx
    .update(orders)
    .set({
      refundedPaise: sql`${orders.refundedPaise} + ${amountPaise}`,
      paymentRef: sql`coalesce(${orders.paymentRef}, ${paymentRef})`,
      updatedAt: now,
    })
    .where(eq(orders.id, orderId))
    .returning();
  if (!order) return undefined;
  if (order.status === "refunded" || order.refundedPaise < order.amountPaise) return order;
  const [refunded] = await tx
    .update(orders)
    .set({ status: "refunded", refundedAt: now, updatedAt: now })
    .where(eq(orders.id, orderId))
    .returning();
  if (order.status === "paid") {
    await tx
      .update(entitlements)
      .set({ revokedAt: now })
      .where(and(eq(entitlements.orderId, orderId), isNull(entitlements.revokedAt)));
  }
  return refunded;
}

export async function markReceiptSent(id: string, now: Date): Promise<void> {
  await db
    .update(orders)
    .set({ receiptSentAt: now })
    .where(and(eq(orders.id, id), isNull(orders.receiptSentAt)));
}

// ---- Webhook events ------------------------------------------------------------------------------------------------

/** True the first time an event is seen; false for a repeat delivery. */
export async function recordEvent(tx: Tx, provider: string, eventId: string, type: string): Promise<boolean> {
  const rows = await tx
    .insert(paymentEvents)
    .values({ provider, eventId, type })
    .onConflictDoNothing()
    .returning({ eventId: paymentEvents.eventId });
  return rows.length > 0;
}

// ---- Entitlements --------------------------------------------------------------------------------------------------

/** Courses the user may open: any entitlement not revoked. */
export async function activeCourseSlugs(userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ slug: entitlements.courseSlug })
    .from(entitlements)
    .where(and(eq(entitlements.userId, userId), isNull(entitlements.revokedAt)));
  return rows.map((r) => r.slug).sort();
}

export async function hasActiveEntitlement(userId: string, courseSlug: string): Promise<boolean> {
  const [row] = await db
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(
      and(eq(entitlements.userId, userId), eq(entitlements.courseSlug, courseSlug), isNull(entitlements.revokedAt)),
    )
    .limit(1);
  return row != null;
}

// ---- Admin: purchases (D104) ---------------------------------------------------------------------------------------

export type AdminOrderQuery = {
  status: OrderRow["status"] | null;
  /** Exact matches only (see admin-orders.ts orderSearchTerms). */
  search: { ref: string; orderId: string | null; couponCode: string } | null;
};

function adminOrderWhere({ status, search }: AdminOrderQuery): SQL | undefined {
  const conditions: SQL[] = [];
  if (status) conditions.push(eq(orders.status, status));
  if (search) {
    const any = [
      eq(orders.paymentRef, search.ref),
      eq(orders.providerRef, search.ref),
      eq(orders.couponCode, search.couponCode),
    ];
    if (search.orderId) any.push(eq(orders.id, search.orderId));
    conditions.push(or(...any)!);
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

/** Newest first, one page, plus how many match in all. */
export async function listOrdersForAdmin(
  query: AdminOrderQuery,
  limit: number,
  offset: number,
): Promise<{ rows: OrderRow[]; total: number }> {
  const where = adminOrderWhere(query);
  const [rows, [counted]] = await Promise.all([
    db.select().from(orders).where(where).orderBy(desc(orders.createdAt), desc(orders.id)).limit(limit).offset(offset),
    db.select({ n: count() }).from(orders).where(where),
  ]);
  return { rows, total: counted?.n ?? 0 };
}

/** Money totals over every order (not just the filtered page). Net = charged minus refunded, on paid/refunded orders. */
export async function orderTotals(since: Date) {
  const charged = sql`${orders.status} in ('paid', 'refunded')`;
  const net = sql`${orders.amountPaise} - ${orders.refundedPaise}`;
  const [row] = await db
    .select({
      netRevenuePaise: sql`coalesce(sum(${net}) filter (where ${charged}), 0)`.mapWith(Number),
      paidOrders: sql`count(*) filter (where ${orders.status} = 'paid')`.mapWith(Number),
      netRevenueLast7DaysPaise:
        sql`coalesce(sum(${net}) filter (where ${charged} and ${orders.paidAt} >= ${since.toISOString()}::timestamptz), 0)`.mapWith(
          Number,
        ),
      refundedPaise: sql`coalesce(sum(${orders.refundedPaise}), 0)`.mapWith(Number),
    })
    .from(orders);
  return row ?? { netRevenuePaise: 0, paidOrders: 0, netRevenueLast7DaysPaise: 0, refundedPaise: 0 };
}

// ---- Manual access (admin) -------------------------------------------------------------------------------------------

export type EntitlementRow = typeof entitlements.$inferSelect;

/**
 * Gives manual access unless a manual row is already active. The partial unique index decides, so two racing grants make
 * one row. A paid order's row does not block it: it stays a separate row (see the schema).
 */
export async function insertManualIfNoActive(row: {
  userId: string;
  courseSlug: string;
  grantedBy: string;
}): Promise<void> {
  await db
    .insert(entitlements)
    .values({ userId: row.userId, courseSlug: row.courseSlug, source: "manual", grantedBy: row.grantedBy })
    .onConflictDoNothing();
}

/** Ends EVERY active row for the course, bought or manual: an admin Revoke means "no access", whatever gave it. */
export async function revokeActive(userId: string, courseSlug: string, now: Date): Promise<void> {
  await db
    .update(entitlements)
    .set({ revokedAt: now })
    .where(
      and(eq(entitlements.userId, userId), eq(entitlements.courseSlug, courseSlug), isNull(entitlements.revokedAt)),
    );
}

/** Every active row of one learner, newest grant first (a course can have several: the service folds them). */
export async function listActive(userId: string): Promise<EntitlementRow[]> {
  return db
    .select()
    .from(entitlements)
    .where(and(eq(entitlements.userId, userId), isNull(entitlements.revokedAt)))
    .orderBy(desc(entitlements.grantedAt), entitlements.courseSlug);
}
