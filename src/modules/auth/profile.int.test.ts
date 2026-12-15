// Integration test: the profile page's auth functions (E11-S3) against real Postgres. Run with: npm run test:int
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getProfileForEdit, updateProfile } from "./service";

const A = "profile-test-a";
const B = "profile-test-b";
// Phone numbers are unique per user, and other tests use real-looking ones: these two are unlikely to clash.
const PHONE = { [A]: "+919000011101", [B]: "+919000011102" };

beforeAll(async () => {
  await db.execute(sql`delete from auth_user where id in (${A}, ${B})`);
  for (const id of [A, B] as const) {
    await db.execute(
      sql`insert into auth_user (id, name, email, "phoneNumber", "contactEmail") values (${id}, 'Asha', ${id + "@phone.invalid"}, ${PHONE[id]}, 'old@example.com')`,
    );
  }
});
afterAll(async () => {
  await db.execute(sql`delete from auth_user where id in (${A}, ${B})`);
});

describe("profile (E11-S3)", () => {
  it("reads name, contact email and a MASKED phone (never the raw number)", async () => {
    const profile = await getProfileForEdit(A);
    expect(profile.name).toBe("Asha");
    expect(profile.email).toBe("old@example.com");
    expect(profile.phoneMasked).not.toContain("900001110");
    expect(profile.phoneMasked).not.toBe("");
  });

  it("saves name and a lower-cased email for that user only", async () => {
    expect(await updateProfile(A, { name: "  Meera  ", email: " New@Example.COM " })).toEqual({ ok: true });
    expect(await getProfileForEdit(A)).toMatchObject({ name: "Meera", email: "new@example.com" });
    expect(await getProfileForEdit(B)).toMatchObject({ name: "Asha", email: "old@example.com" });
  });

  it("clears the email with null, and leaves the login email and phone alone", async () => {
    expect(await updateProfile(A, { name: "Meera", email: null })).toEqual({ ok: true });
    expect((await getProfileForEdit(A)).email).toBeNull();
    const [row] = (await db.execute(sql`select email, "phoneNumber" from auth_user where id = ${A}`)).rows;
    expect(row).toMatchObject({ email: `${A}@phone.invalid`, phoneNumber: PHONE[A] });
  });

  it("refuses a bad name or email and changes nothing", async () => {
    expect(await updateProfile(A, { name: "   ", email: null })).toEqual({ ok: false, code: "invalid_input" });
    expect(await updateProfile(A, { name: "x".repeat(31), email: null })).toEqual({ ok: false, code: "invalid_input" });
    expect(await updateProfile(A, { name: "Meera", email: "no-at-sign" })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect((await getProfileForEdit(A)).name).toBe("Meera");
  });

  it("gives an empty profile for an unknown user", async () => {
    expect(await getProfileForEdit("nobody")).toEqual({
      name: "",
      email: null,
      phoneMasked: "",
      avatarUrl: null,
      joinedAt: null,
    });
  });
});
