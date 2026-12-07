// Integration test: selling REAL courses (rows in `courses`, D98) through the same checkout as sample courses
// (docs/specs/payments.md, "Real courses"). Real commerce + catalog services and real Postgres (`self_test`); the
// gateway, queue and analytics are injected fakes. Run with: npm run test:int
import { eq, like, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayments } from "@/integrations/payments/fake";
import { FAKE_VALID_SIGNATURE } from "@/integrations/payments/fake-signature";
import { db } from "@/lib/db";
import { BUNDLES, COURSES } from "@/modules/catalog/courses";
import { courseTitles, getProductForSale, listProductOptions, productTitles } from "@/modules/catalog/service";
import { istDayEnd, istDayStart } from "./offers";
import { coupons, offerCodes, offers, orders } from "./schema";
import {
  confirmCheckout,
  createCoupon,
  createOffer,
  enrolFree,
  hasAccess,
  ownedCourseSlugs,
  previewCheckout,
  startCheckout,
  type CommerceDeps,
} from "./service";

const NOW = new Date("2026-12-07T10:00:00Z");
const ADMIN = { role: "admin" as const, userId: "realsale-test-admin" };
const SLUG = "int-realsale-course";
const OFFER_NAME = "Realsale Test Institution";

const ok = <T extends { ok: boolean }>(res: T) => {
  if (!res.ok) throw new Error(`expected ok, got ${JSON.stringify(res)}`);
  return res as Extract<T, { ok: true }>;
};

const deps: Partial<CommerceDeps> = {
  payments: fakePayments,
  provider: "fake",
  enqueue: async () => {},
  track: vi.fn(),
  now: () => NOW,
};

let counter = 0;
/** A learner with a name and a contact email (the checkout needs both, D101). */
async function makeUser(): Promise<string> {
  const id = `realsale-test-${Date.now()}-${counter++}`;
  await db.execute(
    sql`insert into auth_user (id, name, email, "contactEmail") values (${id}, 'Asha Verma', ${id + "@phone.invalid"}, 'asha@example.com')`,
  );
  return id;
}

/** A real course row, as the admin's Add course + Publish would leave it. Price in whole rupees. */
async function makeCourse(opts: { slug?: string; price?: number; state?: "draft" | "published" } = {}) {
  const slug = opts.slug ?? SLUG;
  const state = opts.state ?? "published";
  await db.execute(
    sql`insert into courses (slug, title, tagline, category, level, price, list_price, instructor_name, state, published_at)
        values (${slug}, 'Interview Ready', 'Walk in prepared.', 'Communication', 'Beginner', ${opts.price ?? 499}, 999,
                'Test Teacher', ${state}::course_state, ${state === "published" ? NOW : null})`,
  );
  return slug;
}

const setCourse = (fields: { price?: number; state?: "draft" | "published" }) =>
  db.execute(
    sql`update courses set price = coalesce(${fields.price ?? null}, price),
               state = coalesce(${fields.state ?? null}::course_state, state) where slug = ${SLUG}`,
  );

const orderRow = async (id: string) => (await db.select().from(orders).where(eq(orders.id, id)))[0]!;

async function cleanup() {
  // Orders restrict user deletion (financial record), so they go first.
  await db.execute(sql`delete from entitlements where user_id like 'realsale-test-%'`);
  await db.execute(sql`delete from orders where user_id like 'realsale-test-%'`);
  await db.execute(
    sql`delete from offer_codes where offer_id in (select id from offers where institution_name = ${OFFER_NAME})`,
  );
  await db.execute(sql`delete from offers where institution_name = ${OFFER_NAME}`);
  await db.execute(sql`delete from auth_user where id like 'realsale-test-%'`);
  await db.delete(coupons).where(like(coupons.code, "RSALE%"));
  await db.execute(sql`delete from courses where slug like 'int-realsale-%'`);
}
beforeEach(async () => {
  await cleanup();
  await db.execute(
    sql`insert into auth_user (id, name, email, role) values (${ADMIN.userId}, '', 'realsale-test-admin@phone.invalid', 'admin')`,
  );
});
afterAll(cleanup);

describe("selling a real course", () => {
  it("previews and sells a published course at courses.price; the order snapshots it and the course unlocks", async () => {
    await makeCourse({ price: 499 });
    const user = await makeUser();

    const preview = ok(await previewCheckout(user, { kind: "course", slug: SLUG }, deps));
    expect(preview.price).toEqual({ pricePaise: 49_900, discountPaise: 0, amountPaise: 49_900 });
    expect(preview.product).toEqual({
      kind: "course",
      slug: SLUG,
      title: "Interview Ready",
      courses: [{ slug: SLUG, title: "Interview Ready" }],
    });

    const started = ok(await startCheckout(user, { kind: "course", slug: SLUG }, deps));
    const order = await orderRow(started.orderId);
    expect(order).toMatchObject({
      productKind: "course",
      productSlug: SLUG,
      productTitle: "Interview Ready",
      courseSlugs: [SLUG],
      pricePaise: 49_900,
      amountPaise: 49_900,
    });
    expect(await hasAccess(user, SLUG)).toBe(false);

    const confirmed = await confirmCheckout(
      user,
      {
        orderId: started.orderId,
        providerRef: started.checkout.providerOrderId,
        paymentRef: "pay_realsale1",
        signature: FAKE_VALID_SIGNATURE,
      },
      deps,
    );
    expect(ok(confirmed).status).toBe("paid");
    expect(await hasAccess(user, SLUG)).toBe(true);
    expect(await ownedCourseSlugs(user)).toContain(SLUG);
    // Owned now: a second purchase of the same course is refused.
    expect(await startCheckout(user, { kind: "course", slug: SLUG }, deps)).toEqual({
      ok: false,
      code: "already_owned",
    });
  });

  it("refuses a draft, an unknown and a ₹0 course", async () => {
    const user = await makeUser();
    await makeCourse({ state: "draft" });
    await makeCourse({ slug: "int-realsale-free", price: 0 });
    for (const slug of [SLUG, "int-realsale-free", "int-realsale-missing"]) {
      expect(await previewCheckout(user, { kind: "course", slug }, deps)).toEqual({ ok: false, code: "not_found" });
      expect(await startCheckout(user, { kind: "course", slug }, deps)).toEqual({ ok: false, code: "not_found" });
    }
    // A real course is never a bundle.
    await setCourse({ state: "published" });
    expect(await previewCheckout(user, { kind: "bundle", slug: SLUG }, deps)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("charges the price at Pay time, and still grants a payment that lands after the course was unpublished", async () => {
    await makeCourse({ price: 499 });
    const user = await makeUser();
    ok(await previewCheckout(user, { kind: "course", slug: SLUG }, deps));
    await setCourse({ price: 599 }); // the admin changed the price while the learner was on the order screen

    const started = ok(await startCheckout(user, { kind: "course", slug: SLUG }, deps));
    expect((await orderRow(started.orderId)).amountPaise).toBe(59_900);

    await setCourse({ state: "draft" }); // unpublished while the learner was paying
    const confirmed = await confirmCheckout(
      user,
      {
        orderId: started.orderId,
        providerRef: started.checkout.providerOrderId,
        paymentRef: "pay_realsale2",
        signature: FAKE_VALID_SIGNATURE,
      },
      deps,
    );
    expect(ok(confirmed).status).toBe("paid");
    expect(await hasAccess(user, SLUG)).toBe(true);
  });

  it("lets an admin limit a coupon to a draft course; it works once the course is published", async () => {
    await makeCourse({ state: "draft", price: 499 });
    const created = await createCoupon(
      ADMIN,
      {
        code: `RSALE${counter++}`,
        kind: "percent",
        value: 10,
        product: { kind: "course", slug: SLUG },
        endsAt: new Date("2027-01-01T00:00:00Z"),
        maxUses: null,
      },
      NOW,
    );
    const coupon = ok(created).coupon;
    expect(coupon).toMatchObject({ productKind: "course", productSlug: SLUG });
    // A fixed amount that would leave less than ₹1 is refused against the real course's price.
    expect(
      await createCoupon(
        ADMIN,
        {
          code: `RSALE${counter++}`,
          kind: "fixed",
          value: 49_900,
          product: { kind: "course", slug: SLUG },
          endsAt: new Date("2027-01-01T00:00:00Z"),
          maxUses: null,
        },
        NOW,
      ),
    ).toMatchObject({ ok: false, reason: "fixed_too_high" });

    const user = await makeUser();
    expect(await previewCheckout(user, { kind: "course", slug: SLUG, couponCode: coupon.code }, deps)).toEqual({
      ok: false,
      code: "not_found",
    });
    await setCourse({ state: "published" });
    const preview = ok(await previewCheckout(user, { kind: "course", slug: SLUG, couponCode: coupon.code }, deps));
    expect(preview.price).toEqual({ pricePaise: 49_900, discountPaise: 4_990, amountPaise: 44_910 });
  });
});

describe("free enrolment by institution code on a real course", () => {
  /** A one-code offer worth 100% off, limited to the real course, and the code as printed on the slip. */
  async function freeCode() {
    const res = ok(
      await createOffer(
        ADMIN,
        {
          institutionName: OFFER_NAME,
          discount: { kind: "free", value: 0 },
          products: [{ kind: "course", slug: SLUG }],
          startsAt: istDayStart("2026-12-01"),
          endsAt: istDayEnd("2026-12-15"),
          count: 1,
          codePrefix: "RSF",
        },
        NOW,
      ),
    );
    const [code] = await db.select().from(offerCodes).where(eq(offerCodes.offerId, res.offerId));
    const [offer] = await db.select().from(offers).where(eq(offers.id, res.offerId));
    return `${offer!.codePrefix}-${code!.code.slice(offer!.codePrefix.length)}`;
  }

  it("enrols for ₹0 on a published real course at the price read from the course", async () => {
    await makeCourse({ price: 499 });
    const printed = await freeCode();
    const user = await makeUser();
    const res = ok(await enrolFree(user, { kind: "course", slug: SLUG, couponCode: printed }, deps));
    expect(res.status).toBe("paid");
    const order = await orderRow(res.orderId);
    expect(order).toMatchObject({ provider: "free", amountPaise: 0, pricePaise: 49_900, discountPaise: 49_900 });
    expect(await hasAccess(user, SLUG)).toBe(true);
    // The same student again: the same order, no second one.
    expect(ok(await enrolFree(user, { kind: "course", slug: SLUG, couponCode: printed }, deps)).orderId).toBe(
      res.orderId,
    );
  });

  it("refuses a draft course, and the code stays unused for after launch", async () => {
    await makeCourse({ state: "draft", price: 499 });
    const printed = await freeCode();
    const user = await makeUser();
    expect(await enrolFree(user, { kind: "course", slug: SLUG, couponCode: printed }, deps)).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await hasAccess(user, SLUG)).toBe(false);
    await setCourse({ state: "published" });
    expect(ok(await enrolFree(user, { kind: "course", slug: SLUG, couponCode: printed }, deps)).status).toBe("paid");
  });
});

describe("sample courses and bundles are not sold where real money can move (T3a)", () => {
  const SAMPLE = COURSES[0]!.slug;
  const BUNDLE = BUNDLES[0]!.slug;
  const prod = { ...deps, nodeEnv: "production", provider: "razorpay" };

  it("refuses a sample course and a sample bundle: preview, start and free enrolment", async () => {
    const user = await makeUser();
    for (const input of [
      { kind: "course" as const, slug: SAMPLE, couponCode: null },
      { kind: "bundle" as const, slug: BUNDLE, couponCode: null },
    ]) {
      expect(await previewCheckout(user, input, prod)).toEqual({ ok: false, code: "not_found" });
      expect(await startCheckout(user, input, prod)).toEqual({ ok: false, code: "not_found" });
      expect(await enrolFree(user, { ...input, couponCode: "NOPE-AAAAAA" }, prod)).toEqual({
        ok: false,
        code: "not_found",
      });
    }
    expect(await db.select().from(orders).where(like(orders.userId, "realsale-test-%"))).toHaveLength(0);
  });

  it("sells them in test and development, and in production with the fake provider (the deployed dev site)", async () => {
    const user = await makeUser();
    const input = { kind: "course" as const, slug: SAMPLE, couponCode: null };
    expect((await previewCheckout(user, input, { ...deps, nodeEnv: "test", provider: "razorpay" })).ok).toBe(true);
    expect((await previewCheckout(user, input, { ...deps, nodeEnv: "development" })).ok).toBe(true);
    expect((await previewCheckout(user, input, { ...deps, nodeEnv: "production", provider: "fake" })).ok).toBe(true);
  });

  it("never affects a real course", async () => {
    await makeCourse({ price: 499 });
    const user = await makeUser();
    const input = { kind: "course" as const, slug: SLUG, couponCode: null };
    ok(await previewCheckout(user, input, prod));
    ok(await startCheckout(user, input, prod));
  });
});

describe("catalog lookup for both kinds of course", () => {
  it("finds drafts only for the admin, and gives titles for sample and real courses", async () => {
    await makeCourse({ state: "draft" });
    expect(await getProductForSale("course", SLUG)).toBeNull();
    expect(await getProductForSale("course", SLUG, { includeDrafts: true })).toEqual({
      kind: "course",
      slug: SLUG,
      title: "Interview Ready",
      pricePaise: 49_900,
      courseSlugs: [SLUG],
    });

    const sample = COURSES[0]!;
    const titles = await courseTitles([sample.slug, SLUG, "int-realsale-missing"]);
    expect(titles.get(sample.slug)).toBe(sample.title);
    expect(titles.get(SLUG)).toBe("Interview Ready");
    expect(titles.has("int-realsale-missing")).toBe(false);

    const byRef = await productTitles([
      { kind: "course", slug: SLUG },
      { kind: "bundle", slug: SLUG }, // not a bundle
    ]);
    expect([...byRef]).toEqual([[`course:${SLUG}`, "Interview Ready"]]);

    const options = await listProductOptions();
    expect(options).toContainEqual({ value: `course:${SLUG}`, label: "Interview Ready (draft)" });
    expect(options).toContainEqual({ value: `course:${sample.slug}`, label: sample.title });
  });
});
