// Integration test for institution offers (D105): real commerce service + real Postgres (the `self_test` database).
// The gateway, queue and analytics are injected fakes. Run with: npm run test:int
import { eq, inArray, like, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayments } from "@/integrations/payments/fake";
import { FAKE_VALID_SIGNATURE } from "@/integrations/payments/fake-signature";
import { db } from "@/lib/db";
import { BUNDLES } from "@/modules/catalog/courses";
import { istDayEnd, istDayStart } from "./offers";
import { coupons, offerCodes, offers, orders } from "./schema";
import {
  cancelOfferCode,
  changeOfferEndDate,
  confirmCheckout,
  createCoupon,
  createOffer,
  enrolFree,
  generateMoreCodes,
  getOfferDetails,
  listOffers,
  listOrdersForAdmin,
  offerCodesCsv,
  offerSlips,
  ownedCourseSlugs,
  previewCheckout,
  setOfferPaused,
  startCheckout,
  type CommerceDeps,
  type CreateOfferInput,
} from "./service";

const COURSE = "python-for-beginners"; // ₹3,999
const OTHER_COURSE = "sustainability-esg";
const BUNDLE = BUNDLES.find((b) => b.courseSlugs.includes(COURSE))!;
const NOW = new Date("2026-12-01T10:00:00Z"); // inside 1–15 Dec (India time)
const ADMIN = { role: "admin" as const, userId: "offers-test-admin" };
const LEARNER_SESSION = { role: "learner" as const, userId: "offers-test-learner" };
const NAME = "Offers Test Institution";

let counter = 0;
async function makeUser(): Promise<string> {
  const id = `offers-test-${Date.now()}-${counter++}`;
  await db.execute(
    sql`insert into auth_user (id, name, email, "contactEmail") values (${id}, ${"Asha Verma"}, ${id + "@phone.invalid"}, ${"asha@example.com"})`,
  );
  return id;
}

function makeDeps(over: Partial<CommerceDeps> = {}) {
  const enqueued: { job: string; payload: object }[] = [];
  const deps: Partial<CommerceDeps> = {
    payments: fakePayments,
    provider: "fake",
    enqueue: async (job, payload) => {
      enqueued.push({ job, payload });
    },
    track: vi.fn(),
    now: () => NOW,
    ...over,
  };
  return { deps, enqueued };
}

const ok = <T extends { ok: boolean }>(res: T) => {
  if (!res.ok) throw new Error(`expected ok, got ${JSON.stringify(res)}`);
  return res as Extract<T, { ok: true }>;
};

let prefixCounter = 0;
/** A fresh prefix per offer, so codes are easy to tell apart between tests. */
const nextPrefix = () => `T${String.fromCharCode(65 + (prefixCounter++ % 26))}${Date.now() % 1000}`.slice(0, 6);

async function makeOffer(over: Partial<CreateOfferInput> = {}) {
  const res = await createOffer(
    ADMIN,
    {
      institutionName: NAME,
      discount: { kind: "percent", value: 40 },
      products: null,
      startsAt: istDayStart("2026-12-01"),
      endsAt: istDayEnd("2026-12-15"),
      count: 3,
      codePrefix: nextPrefix(),
      ...over,
    },
    NOW,
  );
  const offerId = ok(res).offerId;
  const codes = await db.select().from(offerCodes).where(eq(offerCodes.offerId, offerId)).orderBy(offerCodes.code);
  const [offer] = await db.select().from(offers).where(eq(offers.id, offerId));
  // As printed on the slip: PREFIX-XXXXXX.
  const printed = codes.map((c) => `${offer!.codePrefix}-${c.code.slice(offer!.codePrefix.length)}`);
  return { offerId, offer: offer!, codes, printed };
}

const course = (couponCode: string | null, slug = COURSE) => ({ kind: "course" as const, slug, couponCode });

async function cleanup() {
  const testOffers = db.select({ id: offers.id }).from(offers).where(eq(offers.institutionName, NAME));
  const testCodes = db.select({ id: offerCodes.id }).from(offerCodes).where(inArray(offerCodes.offerId, testOffers));
  await db.execute(sql`delete from entitlements where user_id like 'offers-test-%'`);
  await db.delete(orders).where(like(orders.userId, "offers-test-%"));
  await db.delete(orders).where(inArray(orders.offerCodeId, testCodes));
  await db.delete(offerCodes).where(inArray(offerCodes.offerId, testOffers));
  await db.delete(offers).where(eq(offers.institutionName, NAME));
  await db.delete(coupons).where(like(coupons.code, "TO%"));
  await db.execute(sql`delete from auth_user where id like 'offers-test-%'`);
}
beforeEach(async () => {
  await cleanup();
  await db.execute(
    sql`insert into auth_user (id, name, email, role) values (${ADMIN.userId}, '', 'offers-test-admin@phone.invalid', 'admin')`,
  );
});
afterAll(cleanup);

describe("creating an offer", () => {
  it("makes one unique code per student with the prefix, in batch 1", async () => {
    const { codes, offer } = await makeOffer({ count: 25 });
    expect(codes).toHaveLength(25);
    expect(new Set(codes.map((c) => c.code)).size).toBe(25);
    for (const c of codes) {
      expect(c.code.startsWith(offer.codePrefix)).toBe(true);
      expect(c.code).toHaveLength(offer.codePrefix.length + 6);
      expect(c.batch).toBe(1);
    }
  });

  it("refuses a learner, and refuses bad input with a reason", async () => {
    expect(
      await createOffer(LEARNER_SESSION, {
        institutionName: NAME,
        discount: { kind: "free", value: 0 },
        products: null,
        startsAt: istDayStart("2026-12-01"),
        endsAt: istDayEnd("2026-12-15"),
        count: 1,
        codePrefix: "AB",
      }),
    ).toEqual({ ok: false, code: "forbidden" });
    const bad = await createOffer(
      ADMIN,
      {
        institutionName: NAME,
        discount: { kind: "percent", value: 40 },
        products: null,
        startsAt: istDayStart("2026-12-10"),
        endsAt: istDayEnd("2026-12-05"),
        count: 1,
        codePrefix: "AB",
      },
      NOW,
    );
    expect(bad).toEqual({ ok: false, code: "invalid_input", reason: "bad_dates" });
  });

  it("keeps coupons and institution codes apart: a coupon cannot take an institution code", async () => {
    const { codes } = await makeOffer({ count: 1 });
    expect(
      await createCoupon(
        ADMIN,
        {
          code: codes[0]!.code,
          kind: "percent",
          value: 10,
          product: null,
          endsAt: istDayEnd("2026-12-31"),
          maxUses: null,
        },
        NOW,
      ),
    ).toEqual({ ok: false, code: "duplicate_code" });
  });
});

describe("applying a code at checkout (preview)", () => {
  it("prices the course with the offer, in any case and with or without the dash", async () => {
    const { printed } = await makeOffer();
    const { deps } = makeDeps();
    const user = await makeUser();
    for (const typed of [printed[0]!, printed[0]!.toLowerCase(), printed[0]!.replace("-", "")]) {
      const res = ok(await previewCheckout(user, course(typed), deps));
      expect(res.price).toEqual({ pricePaise: 399_900, discountPaise: 159_960, amountPaise: 239_940 });
      expect(res.offer).toBeNull(); // the advertised coupon is not suggested over an applied code
    }
  });

  it("prices a logged-out preview too", async () => {
    const { printed } = await makeOffer();
    const { deps } = makeDeps();
    expect(ok(await previewCheckout(null, course(printed[0]!), deps)).price.amountPaise).toBe(239_940);
  });

  it("says why a code is refused", async () => {
    const { deps } = makeDeps();
    const user = await makeUser();
    expect(await previewCheckout(user, course("ZZ-NOSUCH"), deps)).toEqual({ ok: false, code: "coupon_invalid" });

    const later = await makeOffer({ startsAt: istDayStart("2026-12-10"), endsAt: istDayEnd("2026-12-20") });
    expect(await previewCheckout(user, course(later.printed[0]!), deps)).toEqual({
      ok: false,
      code: "code_not_active_yet",
    });

    const wrong = await makeOffer({ products: [{ kind: "course", slug: OTHER_COURSE }] });
    expect(await previewCheckout(user, course(wrong.printed[0]!), deps)).toEqual({
      ok: false,
      code: "coupon_not_for_this",
    });
    // The same code works on its own course.
    expect(
      ok(await previewCheckout(user, course(wrong.printed[0]!, OTHER_COURSE), deps)).price.discountPaise,
    ).toBeGreaterThan(0);

    const paused = await makeOffer();
    ok(await setOfferPaused(ADMIN, paused.offerId, true, NOW));
    expect(await previewCheckout(user, course(paused.printed[0]!), deps)).toEqual({ ok: false, code: "offer_paused" });
    ok(await setOfferPaused(ADMIN, paused.offerId, false, NOW));
    expect((await previewCheckout(user, course(paused.printed[0]!), deps)).ok).toBe(true);

    const cancelled = await makeOffer();
    ok(await cancelOfferCode(ADMIN, cancelled.offerId, cancelled.codes[0]!.id, NOW));
    expect(await previewCheckout(user, course(cancelled.printed[0]!), deps)).toEqual({ ok: false, code: "code_used" });
  });

  it("works up to the end and is expired at the exact end", async () => {
    const { printed, offer } = await makeOffer();
    const user = await makeUser();
    const justBefore = makeDeps({ now: () => new Date(offer.endsAt.getTime() - 1) }).deps;
    const atEnd = makeDeps({ now: () => offer.endsAt }).deps;
    const atStart = makeDeps({ now: () => offer.startsAt }).deps;
    expect((await previewCheckout(user, course(printed[0]!), justBefore)).ok).toBe(true);
    expect((await previewCheckout(user, course(printed[0]!), atStart)).ok).toBe(true);
    expect(await previewCheckout(user, course(printed[0]!), atEnd)).toEqual({ ok: false, code: "coupon_expired" });
  });
});

describe("single use, holds and once per student", () => {
  /** Starts and confirms a payment as the browser would. */
  async function pay(userId: string, couponCode: string, deps: Partial<CommerceDeps>, slug = COURSE) {
    const started = ok(await startCheckout(userId, course(couponCode, slug), deps));
    ok(
      await confirmCheckout(
        userId,
        {
          orderId: started.orderId,
          providerRef: started.checkout.providerOrderId,
          paymentRef: `pay_offer${counter++}`,
          signature: FAKE_VALID_SIGNATURE,
        },
        deps,
      ),
    );
    return started.orderId;
  }

  it("a paid order marks its code used, and the code then works for nobody", async () => {
    const { printed, codes } = await makeOffer();
    const { deps } = makeDeps();
    const [asha, ravi] = [await makeUser(), await makeUser()];
    const orderId = await pay(asha, printed[0]!, deps);

    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order).toMatchObject({ status: "paid", offerCodeId: codes[0]!.id, couponCode: printed[0], couponId: null });
    const [code] = await db.select().from(offerCodes).where(eq(offerCodes.id, codes[0]!.id));
    expect(code).toMatchObject({ usedBy: asha });
    expect(code!.usedAt).not.toBeNull();

    // The admin purchases list names the institution.
    const filters = { status: "all" as const, q: orderId, page: 1 };
    const [row] = ok(await listOrdersForAdmin(ADMIN, filters, deps)).view.rows;
    expect(row).toMatchObject({ id: orderId, institutionName: NAME, couponCode: printed[0] });

    expect(await previewCheckout(ravi, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "code_used",
    });
    expect(await startCheckout(ravi, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "code_used",
    });
  });

  it("holds a code for 30 minutes while one student pays, but never blocks that student's own retry", async () => {
    const { printed } = await makeOffer();
    const [asha, ravi] = [await makeUser(), await makeUser()];
    const { deps } = makeDeps();
    ok(await startCheckout(asha, course(printed[0]!), deps)); // popup closed, unpaid

    expect(await previewCheckout(ravi, course(printed[0]!), deps)).toEqual({ ok: false, code: "code_in_use" });
    expect(await startCheckout(ravi, course(printed[0]!), deps)).toEqual({ ok: false, code: "code_in_use" });
    expect((await previewCheckout(asha, course(printed[0]!), deps)).ok).toBe(true);
    expect((await startCheckout(asha, course(printed[0]!), deps)).ok).toBe(true);

    // After the hold, the other student may try it.
    const later = makeDeps({ now: () => new Date(NOW.getTime() + 31 * 60 * 1000) }).deps;
    expect((await previewCheckout(ravi, course(printed[0]!), later)).ok).toBe(true);
  });

  it("lets one student use only one code of an offer", async () => {
    const { printed } = await makeOffer();
    const asha = await makeUser();
    const { deps } = makeDeps();
    await pay(asha, printed[0]!, deps);
    expect(await previewCheckout(asha, course(printed[1]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    expect(await startCheckout(asha, course(printed[1]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    // A code of another institution's offer still works for them.
    const other = await makeOffer();
    expect((await previewCheckout(asha, course(other.printed[0]!, OTHER_COURSE), deps)).ok).toBe(true);
  });

  it("refuses a second code of the same offer while the student is paying with the first", async () => {
    const { printed } = await makeOffer();
    const asha = await makeUser();
    const { deps } = makeDeps();
    ok(await startCheckout(asha, course(printed[0]!), deps));
    expect(await startCheckout(asha, course(printed[1]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
  });

  it("one code never sits on two products: an unpaid order ties the code to its product, at any age", async () => {
    const { printed } = await makeOffer({ discount: { kind: "percent", value: 40 } });
    const asha = await makeUser();
    const { deps } = makeDeps();
    ok(await startCheckout(asha, course(printed[0]!), deps)); // course A, popup left open
    expect(await startCheckout(asha, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    expect(await previewCheckout(asha, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    // Still refused a day later: the first gateway order could still be paid.
    const nextDay = makeDeps({ now: () => new Date(NOW.getTime() + 24 * 60 * 60 * 1000) }).deps;
    expect(await startCheckout(asha, course(printed[0]!, OTHER_COURSE), nextDay)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    // The same product again is fine (paying again after closing the popup).
    expect((await startCheckout(asha, course(printed[0]!), nextDay)).ok).toBe(true);
  });

  it("two students starting with one code at the same moment: exactly one order holds it", async () => {
    const { printed, codes } = await makeOffer();
    const [asha, ravi] = [await makeUser(), await makeUser()];
    const { deps } = makeDeps();
    const results = await Promise.all([
      startCheckout(asha, course(printed[0]!), deps),
      startCheckout(ravi, course(printed[0]!), deps),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, code: "code_in_use" });
    expect(await db.select().from(orders).where(eq(orders.offerCodeId, codes[0]!.id))).toHaveLength(1);
  });

  it("one student starting with two codes of one offer at the same moment: only one goes through", async () => {
    const { printed } = await makeOffer();
    const asha = await makeUser();
    const { deps } = makeDeps();
    const results = await Promise.all([
      startCheckout(asha, course(printed[0]!), deps),
      startCheckout(asha, course(printed[1]!, OTHER_COURSE), deps),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, code: "offer_already_used" });
  });

  it("works on a bundle when the offer covers all products", async () => {
    const { printed } = await makeOffer({ discount: { kind: "fixed", value: 100_000 } });
    const asha = await makeUser();
    const { deps } = makeDeps();
    const res = ok(await previewCheckout(asha, { kind: "bundle", slug: BUNDLE.slug, couponCode: printed[0]! }, deps));
    expect(res.price).toEqual({
      pricePaise: BUNDLE.price * 100,
      discountPaise: 100_000,
      amountPaise: BUNDLE.price * 100 - 100_000,
    });
  });

  it("a Free code is never sent to the payment gateway: start refuses a ₹0 total and makes no order", async () => {
    const { printed, codes } = await makeOffer({ discount: { kind: "free", value: 0 } });
    const asha = await makeUser();
    const { deps } = makeDeps();
    expect(ok(await previewCheckout(asha, course(printed[0]!), deps)).price.amountPaise).toBe(0);
    expect(await startCheckout(asha, course(printed[0]!), deps)).toEqual({ ok: false, code: "free_enrolment" });
    expect(await db.select().from(orders).where(eq(orders.offerCodeId, codes[0]!.id))).toHaveLength(0);
  });
});

describe("free enrolment (E15-S3)", () => {
  const free = () => makeOffer({ discount: { kind: "free", value: 0 } });

  it("enrols without the gateway: a ₹0 'free' order, the course unlocked, the code used, a ₹0 receipt", async () => {
    const { printed, codes } = await free();
    const asha = await makeUser();
    const createOrder = vi.spyOn(fakePayments, "createOrder");
    const { deps, enqueued } = makeDeps();
    const res = ok(await enrolFree(asha, course(printed[0]!.toLowerCase()), deps));
    expect(res.status).toBe("paid");
    expect(createOrder).not.toHaveBeenCalled();
    createOrder.mockRestore();

    const [order] = await db.select().from(orders).where(eq(orders.id, res.orderId));
    expect(order).toMatchObject({
      provider: "free",
      status: "paid",
      amountPaise: 0,
      discountPaise: 399_900,
      pricePaise: 399_900,
      providerRef: null,
      paymentRef: null,
      offerCodeId: codes[0]!.id,
      couponCode: printed[0],
    });
    expect(await ownedCourseSlugs(asha)).toEqual([COURSE]);
    expect((await db.select().from(offerCodes).where(eq(offerCodes.id, codes[0]!.id)))[0]).toMatchObject({
      usedBy: asha,
    });
    expect(enqueued).toEqual([{ job: "commerce.receipt", payload: { orderId: res.orderId } }]);
    expect(deps.track).toHaveBeenCalledWith(
      "payment_succeeded",
      { productId: `course:${COURSE}`, amountPaise: 0, gatewayResult: "free", discount: "institution" },
      { userId: asha },
    );
  });

  it("a double tap or a refresh never enrols twice: the same order comes back", async () => {
    const { printed } = await free();
    const asha = await makeUser();
    const { deps, enqueued } = makeDeps();
    const [a, b] = await Promise.all([
      enrolFree(asha, course(printed[0]!), deps),
      enrolFree(asha, course(printed[0]!), deps),
    ]);
    expect(ok(a).orderId).toBe(ok(b).orderId);
    const again = ok(await enrolFree(asha, course(printed[0]!), deps));
    expect(again.orderId).toBe(ok(a).orderId);
    expect(await db.select().from(orders).where(eq(orders.userId, asha))).toHaveLength(1);
    expect(enqueued).toHaveLength(1);
  });

  it("two students with one code at the same moment: one enrolment, the other is told it was used", async () => {
    const { printed, codes } = await free();
    const [asha, ravi] = [await makeUser(), await makeUser()];
    const { deps } = makeDeps();
    const results = await Promise.all([
      enrolFree(asha, course(printed[0]!), deps),
      enrolFree(ravi, course(printed[0]!), deps),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, code: "code_used" });
    expect(await db.select().from(orders).where(eq(orders.offerCodeId, codes[0]!.id))).toHaveLength(1);
  });

  it("refuses a paid total, a course already owned and a buyer without details; nothing is made", async () => {
    const asha = await makeUser();
    const { deps } = makeDeps();
    const partial = await makeOffer({ discount: { kind: "percent", value: 40 } });
    expect(await enrolFree(asha, course(partial.printed[0]!), deps)).toEqual({ ok: false, code: "payment_required" });
    expect(await enrolFree(asha, course(null), deps)).toEqual({ ok: false, code: "payment_required" });

    const { printed } = await free();
    ok(await enrolFree(asha, course(printed[0]!), deps));
    const other = await free();
    expect(await enrolFree(asha, course(other.printed[0]!), deps)).toEqual({ ok: false, code: "already_owned" });

    const bare = `offers-test-bare-${counter++}`;
    await db.execute(sql`insert into auth_user (id, name, email) values (${bare}, '', ${bare + "@phone.invalid"})`);
    expect(await enrolFree(bare, course(other.printed[0]!), deps)).toEqual({ ok: false, code: "details_required" });
    expect(
      await db
        .select()
        .from(orders)
        .where(inArray(orders.userId, [bare])),
    ).toHaveLength(0);
  });

  it("a bundle with a course already owned is allowed (the note shows), and grants the rest", async () => {
    const { printed } = await free();
    const asha = await makeUser();
    const { deps } = makeDeps();
    const single = await free();
    ok(await enrolFree(asha, course(single.printed[0]!), deps));
    const preview = ok(
      await previewCheckout(asha, { kind: "bundle", slug: BUNDLE.slug, couponCode: printed[0]! }, deps),
    );
    expect(preview.ownedSlugs).toEqual([COURSE]);
    ok(await enrolFree(asha, { kind: "bundle", slug: BUNDLE.slug, couponCode: printed[0]! }, deps));
    expect(await ownedCourseSlugs(asha)).toEqual([...BUNDLE.courseSlugs].sort());
  });

  it("a code held by the student's unpaid order on another course cannot also enrol free (security review)", async () => {
    // ₹3,499 off: free on the ₹3,499 course, ₹500 to pay on the ₹3,999 one.
    const { printed } = await makeOffer({ discount: { kind: "fixed", value: 349_900 } });
    const asha = await makeUser();
    const { deps } = makeDeps();
    expect(ok(await previewCheckout(asha, course(printed[0]!, OTHER_COURSE), deps)).price.amountPaise).toBe(0);
    ok(await startCheckout(asha, course(printed[0]!), deps)); // the ₹3,999 course, left unpaid
    expect(await previewCheckout(asha, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    expect(await enrolFree(asha, course(printed[0]!, OTHER_COURSE), deps)).toEqual({
      ok: false,
      code: "offer_already_used",
    });
    expect(await ownedCourseSlugs(asha)).toEqual([]);
  });

  it("checks the code again at enrol time: paused after Apply means no enrolment", async () => {
    const { printed, offerId } = await free();
    const asha = await makeUser();
    const { deps } = makeDeps();
    expect(ok(await previewCheckout(asha, course(printed[0]!), deps)).price.amountPaise).toBe(0);
    ok(await setOfferPaused(ADMIN, offerId, true, NOW));
    expect(await enrolFree(asha, course(printed[0]!), deps)).toEqual({ ok: false, code: "offer_paused" });
    expect(await ownedCourseSlugs(asha)).toEqual([]);
  });
});

describe("existing coupons are unchanged", () => {
  it("a coupon still prices and pays as before", async () => {
    const res = await createCoupon(
      ADMIN,
      {
        code: `TO${Date.now() % 1_000_000}`,
        kind: "percent",
        value: 10,
        product: null,
        endsAt: istDayEnd("2026-12-31"),
        maxUses: null,
      },
      NOW,
    );
    const coupon = ok(res).coupon;
    const { deps } = makeDeps();
    const asha = await makeUser();
    const started = ok(await startCheckout(asha, course(coupon.code.toLowerCase()), deps));
    const [order] = await db.select().from(orders).where(eq(orders.id, started.orderId));
    expect(order).toMatchObject({
      couponId: coupon.id,
      couponCode: coupon.code,
      offerCodeId: null,
      amountPaise: 359_910,
    });
  });
});

describe("managing offers (admin)", () => {
  it("generates more codes as a new batch, up to 10,000 in all", async () => {
    const { offerId } = await makeOffer({ count: 2 });
    expect(ok(await generateMoreCodes(ADMIN, offerId, 3, NOW))).toEqual({ ok: true, batch: 2, added: 3 });
    const codes = await db.select().from(offerCodes).where(eq(offerCodes.offerId, offerId));
    expect(codes.filter((c) => c.batch === 2)).toHaveLength(3);
    expect(await generateMoreCodes(ADMIN, offerId, 0, NOW)).toEqual({
      ok: false,
      code: "invalid_input",
      reason: "bad_count",
    });
    expect(await generateMoreCodes(LEARNER_SESSION, offerId, 1, NOW)).toEqual({ ok: false, code: "forbidden" });
  });

  it("changes the end date, never into the past or before the start", async () => {
    const { offerId } = await makeOffer();
    ok(await changeOfferEndDate(ADMIN, offerId, istDayEnd("2026-12-31"), NOW));
    expect((await db.select().from(offers).where(eq(offers.id, offerId)))[0]!.endsAt).toEqual(istDayEnd("2026-12-31"));
    expect(await changeOfferEndDate(ADMIN, offerId, istDayEnd("2026-11-20"), NOW)).toEqual({
      ok: false,
      code: "invalid_input",
      reason: "ends_in_past",
    });
    expect(await changeOfferEndDate(LEARNER_SESSION, offerId, istDayEnd("2026-12-31"), NOW)).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  it("cancels only an unused code of that offer", async () => {
    const a = await makeOffer();
    const b = await makeOffer();
    expect(await cancelOfferCode(ADMIN, b.offerId, a.codes[0]!.id, NOW)).toEqual({ ok: false, code: "not_found" });
    ok(await cancelOfferCode(ADMIN, a.offerId, a.codes[0]!.id, NOW));
    expect(await cancelOfferCode(ADMIN, a.offerId, a.codes[0]!.id, NOW)).toEqual({ ok: false, code: "not_found" });
  });

  it("lists offers with 'used X of N', finds them by name and finds a single code with its state", async () => {
    const { offerId, printed } = await makeOffer({ count: 4 });
    const asha = await makeUser();
    const { deps } = makeDeps();
    ok(await startCheckout(asha, course(printed[1]!), deps)); // reserved
    ok(
      await cancelOfferCode(
        ADMIN,
        offerId,
        (await db.select().from(offerCodes).where(eq(offerCodes.offerId, offerId)).orderBy(offerCodes.code))[2]!.id,
        NOW,
      ),
    );

    const byName = ok(await listOffers(ADMIN, { q: "offers test inst", page: 1 }, NOW)).view;
    const card = byName.offers.find((o) => o.id === offerId)!;
    expect(card).toMatchObject({ state: "active", codes: { total: 4, used: 0, cancelled: 1 }, batches: 1 });

    const byCode = ok(await listOffers(ADMIN, { q: printed[1]!.toLowerCase(), page: 1 }, NOW)).view;
    expect(byCode.codeMatch).toMatchObject({ offer: { id: offerId }, code: { code: printed[1], state: "reserved" } });
    expect(await listOffers(LEARNER_SESSION, { q: "", page: 1 }, NOW)).toEqual({ ok: false, code: "forbidden" });
  });

  it("shows usage: codes by state, enrolments per course and the discount given", async () => {
    const { offerId, printed } = await makeOffer({ count: 3 });
    const asha = await makeUser();
    const { deps } = makeDeps();
    const started = ok(await startCheckout(asha, course(printed[0]!), deps));
    ok(
      await confirmCheckout(
        asha,
        {
          orderId: started.orderId,
          providerRef: started.checkout.providerOrderId,
          paymentRef: `pay_usage${counter++}`,
          signature: FAKE_VALID_SIGNATURE,
        },
        deps,
      ),
    );
    const view = ok(await getOfferDetails(ADMIN, offerId, { state: "all", page: 1 }, NOW)).view;
    expect(view.stats).toMatchObject({ used: 1, unused: 2, reserved: 0, cancelled: 0, totalDiscountPaise: 159_960 });
    expect(view.stats.enrolmentsByCourse).toEqual([{ slug: COURSE, title: expect.any(String), enrolments: 1 }]);
    expect(view.codes.map((c) => c.state).sort()).toEqual(["unused", "unused", "used"]);
    const usedOnly = ok(await getOfferDetails(ADMIN, offerId, { state: "used", page: 1 }, NOW)).view;
    expect(usedOnly.codes.map((c) => c.code)).toEqual([printed[0]]);
  });

  it("downloads a CSV of code, status and used date, and slips for the codes still usable", async () => {
    const { offerId, printed, codes } = await makeOffer({ count: 3, products: [{ kind: "course", slug: COURSE }] });
    ok(await cancelOfferCode(ADMIN, offerId, codes[2]!.id, NOW));
    const csv = ok(await offerCodesCsv(ADMIN, offerId, NOW));
    const lines = csv.csv.trim().split("\r\n");
    expect(lines[0]).toContain("Code,Status,Used on,Batch");
    expect(lines).toHaveLength(4);
    expect(lines.slice(1).join("\n")).toContain(`${printed[2]},Cancelled,,1`);
    expect(csv.csv).not.toContain("Asha");

    const slips = ok(await offerSlips(ADMIN, offerId, null, NOW));
    expect(slips.slips.map((s) => s.code)).toEqual([printed[0], printed[1]]);
    expect(new URL(slips.slips[0]!.url).pathname).toBe(`/learn/${COURSE}`);
    expect(new URL(slips.slips[0]!.url).searchParams.get("code")).toBe(printed[0]);
    expect(await offerCodesCsv(LEARNER_SESSION, offerId, NOW)).toEqual({ ok: false, code: "forbidden" });
    expect(await offerSlips(LEARNER_SESSION, offerId, null, NOW)).toEqual({ ok: false, code: "forbidden" });
  });
});
