// Integration test: a real course's cover image (docs/specs/add-course.md, section 3) on real Postgres with the FAKE
// storage and a stubbed queue. Courses made here start with "int-cover-" and are removed before and after.
// Run with: npm run test:int
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { enqueue } = vi.hoisted(() => ({
  enqueue: vi.fn<(job: string, payload: unknown, options?: unknown) => Promise<void>>(async () => {}),
}));
vi.mock("@/integrations/queue", () => ({ queue: { enqueue } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track: vi.fn() } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { storage } from "@/integrations/storage";
import { db } from "@/lib/db";
import { COURSES } from "./courses";
import { COVER_MAX_BYTES } from "./cover-rules";
import { FILE_PURGE_DELAY_SEC } from "./limits";
import { courses, lessons } from "./schema";
import {
  completeCoverUpload,
  createCourse,
  getCourseSummary,
  listCourses,
  publishCourse,
  removeCover,
  startCoverUpload,
} from "./service";

const SAMPLE = COURSES[0]!.slug;
const details = {
  title: "Cover Course",
  tagline: "A course used by the cover tests.",
  category: "Design",
  level: "Beginner",
  price: 500,
  instructorName: "Test Teacher",
  riasecTypes: ["A"], // a course needs an interest tag to be published
};

async function cleanUp() {
  const old = await db.select({ slug: courses.slug }).from(courses).where(like(courses.slug, "int-cover-%"));
  for (const { slug } of old) await db.delete(lessons).where(eq(lessons.courseSlug, slug));
  await db.delete(courses).where(like(courses.slug, "int-cover-%"));
}
beforeAll(cleanUp);
afterAll(cleanUp);
beforeEach(() => enqueue.mockClear());

let n = 0;
async function newCourse(): Promise<string> {
  const slug = `int-cover-${Date.now()}-${n++}`;
  expect((await createCourse({ slug, ...details })).ok).toBe(true);
  return slug;
}

/** Start an upload for `slug` and "upload" the file (the fake storage remembers the signed size). */
async function upload(slug: string, fileName = "cover.png", sizeBytes = 5000) {
  const res = await startCoverUpload({ slug, fileName, contentType: "", sizeBytes });
  if (!res.ok) throw new Error(`start failed: ${res.code}`);
  return res.key;
}

const purgedKeys = () =>
  enqueue.mock.calls.flatMap((call) => {
    const payload = call[1] as { files: { kind: string; key?: string }[] };
    return payload.files.map((f) => f.key);
  });

describe("startCoverUpload", () => {
  it("returns a key inside the course's cover folder, the signed type and an upload link", async () => {
    const slug = await newCourse();
    const res = await startCoverUpload({ slug, fileName: "My Cover.PNG", contentType: "image/png", sizeBytes: 1234 });
    expect(res).toMatchObject({ ok: true, contentType: "image/png" });
    if (!res.ok) return;
    expect(res.key.startsWith(`covers/${slug}/`)).toBe(true);
    expect(res.key.endsWith("/My Cover.PNG")).toBe(true);
    expect(res.uploadUrl).toContain(res.key);
  });

  it("gives every upload its own folder", async () => {
    const slug = await newCourse();
    expect(await upload(slug)).not.toBe(await upload(slug));
  });

  it("refuses a bad type, a too big file and bad input; and does not change the cover", async () => {
    const slug = await newCourse();
    const base = { slug, contentType: "", sizeBytes: 100 };
    expect(await startCoverUpload({ ...base, fileName: "a.svg" })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(await startCoverUpload({ ...base, fileName: "a.png", contentType: "text/html" })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(await startCoverUpload({ ...base, fileName: "a.png", sizeBytes: COVER_MAX_BYTES + 1 })).toEqual({
      ok: false,
      code: "file_too_large",
    });
    expect(await startCoverUpload({ slug, fileName: "a.png" })).toEqual({ ok: false, code: "invalid_input" });
    expect((await getCourseSummary(slug))?.coverUrl).toBeNull();
  });

  it("refuses an unknown course and a sample course", async () => {
    expect(
      await startCoverUpload({ slug: "int-cover-nope", fileName: "a.png", contentType: "", sizeBytes: 10 }),
    ).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await startCoverUpload({ slug: SAMPLE, fileName: "a.png", contentType: "", sizeBytes: 10 })).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("completeCoverUpload", () => {
  it("makes the uploaded image the cover, shown through a signed link, and queues nothing for a first cover", async () => {
    const slug = await newCourse();
    const key = await upload(slug);
    expect((await getCourseSummary(slug))?.coverUrl).toBeNull(); // not yet: starting is not enough
    expect(await completeCoverUpload({ slug, key })).toEqual({ ok: true });
    const url = (await getCourseSummary(slug))?.coverUrl;
    expect(url).toContain(key);
    expect(url).toContain("exp="); // short-lived
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("fails when the file never arrived, and the cover is unchanged", async () => {
    const slug = await newCourse();
    const started = await startCoverUpload({ slug, fileName: "a.png", contentType: "", sizeBytes: 10 });
    expect(started.ok).toBe(true);
    const never = `covers/${slug}/never-uploaded/a.png`;
    expect(await completeCoverUpload({ slug, key: never })).toEqual({ ok: false, code: "upload_failed" });
    expect((await getCourseSummary(slug))?.coverUrl).toBeNull();
  });

  it("refuses a key from another course's folder, a non-image key and bad input", async () => {
    const mine = await newCourse();
    const other = await newCourse();
    const theirKey = await upload(other);
    expect(await completeCoverUpload({ slug: mine, key: theirKey })).toEqual({ ok: false, code: "invalid_input" });
    expect(await completeCoverUpload({ slug: mine, key: `covers/${mine}/x/a.svg` })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await completeCoverUpload({ slug: mine, key: `resources/${mine}/a.png` })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await completeCoverUpload({ slug: mine })).toEqual({ ok: false, code: "invalid_input" });
    expect((await getCourseSummary(mine))?.coverUrl).toBeNull();
    expect((await getCourseSummary(other))?.coverUrl).toBeNull();
  });

  it("refuses and erases a file that is over the size limit", async () => {
    const slug = await newCourse();
    const key = `covers/${slug}/big/big.png`;
    await storage.uploadUrl({ key, contentType: "image/png", sizeBytes: COVER_MAX_BYTES + 1, expiresInSec: 60 });
    expect(await completeCoverUpload({ slug, key })).toEqual({ ok: false, code: "file_too_large" });
    expect(await storage.head(key)).toBeNull();
    expect((await getCourseSummary(slug))?.coverUrl).toBeNull();
  });

  it("is safe to repeat for the cover that is already set", async () => {
    const slug = await newCourse();
    const key = await upload(slug);
    expect(await completeCoverUpload({ slug, key })).toEqual({ ok: true });
    expect(await completeCoverUpload({ slug, key })).toEqual({ ok: true });
    expect(enqueue).not.toHaveBeenCalled(); // the repeat did not queue the live file for erasing
  });

  it("replacing a cover queues the OLD file for erasing after 7 days, never the new one", async () => {
    const slug = await newCourse();
    const first = await upload(slug, "first.png");
    const second = await upload(slug, "second.jpg");
    await completeCoverUpload({ slug, key: first });
    await completeCoverUpload({ slug, key: second });
    expect(purgedKeys()).toEqual([first]);
    expect(enqueue).toHaveBeenCalledWith(expect.any(String), expect.anything(), { delaySec: FILE_PURGE_DELAY_SEC });
    expect((await getCourseSummary(slug))?.coverUrl).toContain(second);
  });

  it("with eight simultaneous replacements every file but the winner is queued exactly once", async () => {
    const slug = await newCourse();
    const keys = await Promise.all(Array.from({ length: 8 }, (_, i) => upload(slug, `c${i}.png`)));
    const results = await Promise.all(keys.map((key) => completeCoverUpload({ slug, key })));
    expect(results.every((r) => r.ok)).toBe(true);
    const url = (await getCourseSummary(slug))?.coverUrl ?? "";
    const winner = keys.find((k) => url.includes(k));
    expect(winner).toBeDefined();
    expect(purgedKeys().sort()).toEqual(keys.filter((k) => k !== winner).sort());
  });
});

describe("removeCover", () => {
  it("clears the cover, queues the old file once, and is safe to repeat", async () => {
    const slug = await newCourse();
    const key = await upload(slug);
    await completeCoverUpload({ slug, key });
    expect(await removeCover({ slug })).toEqual({ ok: true });
    expect((await getCourseSummary(slug))?.coverUrl).toBeNull();
    expect(purgedKeys()).toEqual([key]);
    expect(await removeCover({ slug })).toEqual({ ok: true });
    expect(purgedKeys()).toEqual([key]); // the repeat queued nothing more
  });

  it("answers not_found for an unknown or sample course and invalid_input for bad input", async () => {
    expect(await removeCover({ slug: "int-cover-nope" })).toEqual({ ok: false, code: "not_found" });
    expect(await removeCover({ slug: SAMPLE })).toEqual({ ok: false, code: "not_found" });
    expect(await removeCover({})).toEqual({ ok: false, code: "invalid_input" });
  });
});

describe("covers in the course list", () => {
  it("carries the signed link for a published real course and null for samples and courses without one", async () => {
    const withCover = await newCourse();
    const without = await newCourse();
    for (const slug of [withCover, without]) {
      await db.insert(lessons).values({
        courseSlug: slug,
        title: "L",
        position: 1,
        description: "A lesson for tests.",
        skills: ["S"],
        publishedAt: new Date(),
      });
      await publishCourse({ slug });
    }
    await completeCoverUpload({ slug: withCover, key: await upload(withCover) });
    const list = await listCourses();
    expect(list.find((c) => c.slug === withCover)?.coverUrl).toContain(`covers/${withCover}/`);
    expect(list.find((c) => c.slug === without)?.coverUrl).toBeNull();
    expect(list.filter((c) => c.kind === "sample").every((c) => c.coverUrl === null)).toBe(true);
  });
});
