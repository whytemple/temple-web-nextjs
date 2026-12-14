// Integration test: entitlements. Real commerce service + real Postgres. Run with: npm run test:int
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { entitlements } from "./schema";
import { grantAccess, hasAccess, listAccess, ownedCourseSlugs, revokeAccess, visibleOwnedSlugs } from "./service";

const stamp = Date.now();
let counter = 0;
let userId = "";
const admin = `entitlements-admin-${stamp}`;

beforeEach(async () => {
  userId = `entitlements-test-${stamp}-${counter++}`;
  await db.execute(
    sql`insert into auth_user (id, name, email) values (${userId}, 'Asha', ${userId + "@phone.invalid"})`,
  );
});

const PUBLISHED = `int-visible-published-${stamp}`;
const DRAFT = `int-visible-draft-${stamp}`;

afterAll(async () => {
  await db.execute(sql`delete from courses where slug in (${PUBLISHED}, ${DRAFT})`);
});

const rows = () => db.select().from(entitlements).where(eq(entitlements.userId, userId));

describe("entitlements", () => {
  it("has no access before a grant", async () => {
    expect(await hasAccess(userId, "web-dev")).toBe(false);
  });

  it("an admin has access to any course without an entitlement row; a learner still does not", async () => {
    await db.execute(sql`update auth_user set role = 'admin' where id = ${userId}`);
    expect(await hasAccess(userId, "any-new-course")).toBe(true);
    expect(await rows()).toHaveLength(0);
    await db.execute(sql`update auth_user set role = 'learner' where id = ${userId}`);
    expect(await hasAccess(userId, "any-new-course")).toBe(false);
  });

  it("grant gives access, and granting twice keeps one active row", async () => {
    expect(await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin })).toEqual({ ok: true });
    expect(await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin })).toEqual({ ok: true });
    expect(await hasAccess(userId, "web-dev")).toBe(true);
    expect(await rows()).toHaveLength(1);
  });

  it("access is per course", async () => {
    await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
    expect(await hasAccess(userId, "design")).toBe(false);
  });

  it("revoke ends access and keeps the row as history; revoking twice is ok", async () => {
    await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
    expect(await revokeAccess({ userId, courseSlug: "web-dev" })).toEqual({ ok: true });
    expect(await revokeAccess({ userId, courseSlug: "web-dev" })).toEqual({ ok: true });
    expect(await hasAccess(userId, "web-dev")).toBe(false);
    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0].revokedAt).not.toBeNull();
  });

  it("grant after revoke works (partial unique index)", async () => {
    await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
    await revokeAccess({ userId, courseSlug: "web-dev" });
    await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
    expect(await hasAccess(userId, "web-dev")).toBe(true);
    expect(await rows()).toHaveLength(2);
  });

  it("listAccess shows only active access", async () => {
    await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
    await grantAccess({ userId, courseSlug: "design", grantedBy: admin });
    await revokeAccess({ userId, courseSlug: "design" });
    const list = await listAccess(userId);
    expect(list.map((r) => r.courseSlug)).toEqual(["web-dev"]);
    expect(list[0].source).toBe("manual");
  });

  it("rejects empty input", async () => {
    expect(await grantAccess({ userId: "", courseSlug: "x", grantedBy: admin })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  describe("visibleOwnedSlugs (what learner screens show as owned)", () => {
    beforeEach(async () => {
      await db.execute(sql`delete from courses where slug in (${PUBLISHED}, ${DRAFT})`);
      await db.execute(
        sql`insert into courses (slug, title, tagline, category, level, price, list_price, instructor_name, state, published_at)
            values (${PUBLISHED}, 'Visible Pub', 't', 'Communication', 'Beginner', 499, 999, 'T', 'published'::course_state, now()),
                   (${DRAFT}, 'Visible Draft', 't', 'Communication', 'Beginner', 499, 999, 'T', 'draft'::course_state, null)`,
      );
    });

    it("a learner sees only their real entitlements", async () => {
      expect(await visibleOwnedSlugs(userId)).toEqual([]);
      await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
      expect(await visibleOwnedSlugs(userId)).toEqual(["web-dev"]);
    });

    it("an admin sees every published real course, not drafts, and no entitlement row is created", async () => {
      await db.execute(sql`update auth_user set role = 'admin' where id = ${userId}`);
      const slugs = await visibleOwnedSlugs(userId);
      expect(slugs).toContain(PUBLISHED);
      expect(slugs).not.toContain(DRAFT);
      expect(await rows()).toHaveLength(0);
    });

    it("an admin keeps their own entitlements without duplicates, and checkout ownership stays entitlement-only", async () => {
      await db.execute(sql`update auth_user set role = 'admin' where id = ${userId}`);
      await grantAccess({ userId, courseSlug: PUBLISHED, grantedBy: admin });
      await grantAccess({ userId, courseSlug: "web-dev", grantedBy: admin });
      const slugs = await visibleOwnedSlugs(userId);
      expect(slugs.filter((s) => s === PUBLISHED)).toHaveLength(1);
      expect(slugs).toContain("web-dev");
      expect(await ownedCourseSlugs(userId)).toEqual([PUBLISHED, "web-dev"].sort());
    });
  });
});
