// Integration test: real content service + real Postgres (the `self_test` database; see tests/support).
// Run with: npm run test:int
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { faqItems, supportContact } from "./schema";
import {
  adminListFaq,
  createFaq,
  deleteFaq,
  getContactInfo,
  getContactSettings,
  listFaq,
  moveFaq,
  saveContactInfo,
  setFaqVisible,
  updateFaq,
} from "./service";

const admin = { role: "admin", userId: "content-test-admin" } as const;
const learner = { role: "learner", userId: "content-test-learner" } as const;
const faq = (n: number) => ({ question: `Question number ${n}?`, answer: `Answer number ${n}.` });
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

// `support_contact.updated_by` is a real foreign key, so the admin needs a user row.
beforeAll(async () => {
  await db.execute(
    sql`insert into auth_user (id, name, email) values (${admin.userId}, 'Admin', ${admin.userId + "@phone.invalid"}) on conflict do nothing`,
  );
});

beforeEach(async () => {
  await db.delete(faqItems);
  await db.delete(supportContact);
});
afterAll(async () => {
  await db.delete(faqItems);
  await db.delete(supportContact);
  await db.execute(sql`delete from auth_user where id = ${admin.userId}`);
});

async function order(): Promise<string[]> {
  const res = await adminListFaq(admin);
  if (!res.ok) throw new Error(res.code);
  return res.items.map((i) => i.question);
}

describe("FAQ admin functions refuse a non-admin", () => {
  it("every one answers forbidden and writes nothing", async () => {
    const made = await createFaq(admin, faq(1));
    if (!made.ok) throw new Error("setup");
    const id = made.item.id;
    const results = await Promise.all([
      adminListFaq(learner),
      createFaq(learner, faq(2)),
      updateFaq(learner, id, faq(3)),
      setFaqVisible(learner, id, false),
      moveFaq(learner, id, "down"),
      deleteFaq(learner, id),
      getContactSettings(learner),
      saveContactInfo(learner, { email: "a@b.co", phone: null, hours: null, note: null }),
    ]);
    for (const r of results) expect(r).toEqual({ ok: false, code: "forbidden" });
    expect(await order()).toEqual(["Question number 1?"]);
    expect(await getContactInfo()).toBeNull();
  });
});

describe("FAQ", () => {
  it("new items go to the end, in order", async () => {
    await createFaq(admin, faq(1));
    await createFaq(admin, faq(2));
    await createFaq(admin, faq(3));
    expect(await order()).toEqual(["Question number 1?", "Question number 2?", "Question number 3?"]);
  });

  it("refuses bad text with the failing field and saves nothing", async () => {
    expect(await createFaq(admin, { question: "no", answer: "A fine answer." })).toEqual({
      ok: false,
      code: "invalid_input",
      reason: "bad_question",
    });
    expect(await createFaq(admin, { question: "A fine question?", answer: "<b>x</b>" })).toEqual({
      ok: false,
      code: "invalid_input",
      reason: "bad_answer",
    });
    expect(await order()).toEqual([]);
  });

  it("listFaq (public) returns only visible items, in order", async () => {
    const a = await createFaq(admin, faq(1));
    await createFaq(admin, faq(2));
    if (!a.ok) throw new Error("setup");
    await setFaqVisible(admin, a.item.id, false);
    expect((await listFaq()).map((i) => i.question)).toEqual(["Question number 2?"]);
    expect(await order()).toEqual(["Question number 1?", "Question number 2?"]); // admin still sees it
    await setFaqVisible(admin, a.item.id, true);
    expect((await listFaq()).map((i) => i.question)).toEqual(["Question number 1?", "Question number 2?"]);
  });

  it("updates text, and answers not_found for an unknown id", async () => {
    const a = await createFaq(admin, faq(1));
    if (!a.ok) throw new Error("setup");
    const res = await updateFaq(admin, a.item.id, { question: "  New   question?  ", answer: "New answer." });
    expect(res.ok && res.item.question).toBe("New question?");
    expect(await updateFaq(admin, UNKNOWN_ID, faq(2))).toEqual({ ok: false, code: "not_found" });
    expect(await setFaqVisible(admin, UNKNOWN_ID, false)).toEqual({ ok: false, code: "not_found" });
    expect(await deleteFaq(admin, UNKNOWN_ID)).toEqual({ ok: false, code: "not_found" });
    expect(await moveFaq(admin, UNKNOWN_ID, "up")).toEqual({ ok: false, code: "not_found" });
  });

  it("moves up and down, and does nothing (still ok) at the ends", async () => {
    const [a, b, c] = [await createFaq(admin, faq(1)), await createFaq(admin, faq(2)), await createFaq(admin, faq(3))];
    if (!a.ok || !b.ok || !c.ok) throw new Error("setup");
    await moveFaq(admin, c.item.id, "up");
    expect(await order()).toEqual(["Question number 1?", "Question number 3?", "Question number 2?"]);
    await moveFaq(admin, c.item.id, "up");
    expect(await order()).toEqual(["Question number 3?", "Question number 1?", "Question number 2?"]);
    expect(await moveFaq(admin, c.item.id, "up")).toEqual({ ok: true }); // already first
    expect(await moveFaq(admin, b.item.id, "down")).toEqual({ ok: true }); // already last
    expect(await order()).toEqual(["Question number 3?", "Question number 1?", "Question number 2?"]);
  });

  it("keeps positions 1..n with no gaps after a delete, so a later add goes last", async () => {
    const [a, b] = [await createFaq(admin, faq(1)), await createFaq(admin, faq(2))];
    await createFaq(admin, faq(3));
    if (!a.ok || !b.ok) throw new Error("setup");
    expect(await deleteFaq(admin, a.item.id)).toEqual({ ok: true });
    const created = await createFaq(admin, faq(4));
    const res = await adminListFaq(admin);
    if (!res.ok || !created.ok) throw new Error("setup");
    expect(res.items.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(res.items.map((i) => i.question)).toEqual([
      "Question number 2?",
      "Question number 3?",
      "Question number 4?",
    ]);
  });

  it("deleting the last item is allowed and leaves an empty public list", async () => {
    const a = await createFaq(admin, faq(1));
    if (!a.ok) throw new Error("setup");
    await deleteFaq(admin, a.item.id);
    expect(await listFaq()).toEqual([]);
  });
});

describe("contact details", () => {
  const good = { email: "help@example.com", phone: "+91 90000 00000", hours: "Mon to Sat", note: "We reply in a day." };

  it("is null before the first save, and the admin form gets all-null fields", async () => {
    expect(await getContactInfo()).toBeNull();
    expect(await getContactSettings(admin)).toEqual({
      ok: true,
      contact: { email: null, phone: null, hours: null, note: null },
    });
  });

  it("saves one row (a second save replaces it) and shows it publicly", async () => {
    expect(await saveContactInfo(admin, good)).toEqual({ ok: true, contact: good });
    expect(await saveContactInfo(admin, { ...good, hours: "Every day" })).toMatchObject({ ok: true });
    expect(await getContactInfo()).toEqual({ ...good, hours: "Every day" });
    expect(await db.select().from(supportContact)).toHaveLength(1);
  });

  it("refuses a bad value and keeps the old row", async () => {
    await saveContactInfo(admin, good);
    expect(await saveContactInfo(admin, { ...good, email: "nope" })).toEqual({
      ok: false,
      code: "invalid_input",
      reason: "bad_email",
    });
    expect(await getContactInfo()).toEqual(good);
  });

  it("hides the block (null) when every field is cleared", async () => {
    await saveContactInfo(admin, good);
    await saveContactInfo(admin, { email: "", phone: "", hours: "", note: "" });
    expect(await getContactInfo()).toBeNull();
  });
});
