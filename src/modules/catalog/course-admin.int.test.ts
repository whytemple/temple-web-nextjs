// Integration test: real courses (create, edit, publish, read layer) on real Postgres (docs/specs/add-course.md).
// Queue and analytics are stubbed. Every course made here has a slug starting "int-course-" and is removed up front.
// Run with: npm run test:int
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/queue", () => ({ queue: { enqueue: vi.fn(async () => {}) } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track: vi.fn() } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { db } from "@/lib/db";
import { COURSES, SHOW_SAMPLE_COURSES } from "./courses";
import { courses, lessons, videos } from "./schema";
import {
  courseExists,
  coursesForInterests,
  courseSlugExists,
  createLesson,
  getCourseContent,
  setCourseContent,
  createCourse,
  getCourseSummary,
  listCourses,
  publishCourse,
  removeLesson,
  restoreLesson,
  setPublished,
  unpublishCourse,
  updateCourse,
} from "./service";

const SAMPLE = COURSES[0]!.slug;
const details = {
  title: "Public Speaking Basics",
  tagline: "Speak clearly and calmly in front of any group.",
  category: "Communication",
  level: "Beginner",
  price: 999,
  instructorName: "Priya Sharma",
  riasecTypes: ["E", "S"],
};

/** Removes every course this file made and their lessons: a published one would show up in the catalog the browser tests count. */
async function cleanUp() {
  const old = await db.select({ slug: courses.slug }).from(courses).where(like(courses.slug, "int-course-%"));
  for (const { slug } of old) await db.delete(lessons).where(eq(lessons.courseSlug, slug));
  await db.delete(courses).where(like(courses.slug, "int-course-%"));
  await db.delete(courses).where(eq(courses.slug, SAMPLE)); // a sample slug must never be a database row (left behind if the guard is ever broken)
}

beforeAll(cleanUp);
afterAll(cleanUp);

let n = 0;
const newSlug = () => `int-course-${Date.now()}-${n++}`;

/** A published lesson with a live video of `durationSec`, put straight into the table (no upload needed). */
async function seedPublishedLesson(courseSlug: string, durationSec: number | null, opts: { trashed?: boolean } = {}) {
  const [lesson] = await db
    .insert(lessons)
    .values({
      courseSlug,
      title: "Seeded",
      position: ++n,
      description: "A seeded lesson for the tests.",
      skills: ["Seeds"],
      publishedAt: new Date(),
      deletedAt: opts.trashed ? new Date() : null,
    })
    .returning({ id: lessons.id });
  if (durationSec !== null) {
    const [video] = await db
      .insert(videos)
      .values({
        lessonId: lesson!.id,
        provider: "fake",
        providerRef: `int/${lesson!.id}`,
        state: "ready",
        declaredSizeBytes: 1000,
        sizeBytes: 1000,
        durationSec,
      })
      .returning({ id: videos.id });
    await db.update(lessons).set({ currentVideoId: video!.id }).where(eq(lessons.id, lesson!.id));
  }
  return lesson!.id;
}

describe("createCourse", () => {
  it("creates a draft with cleaned details and returns the slug", async () => {
    const slug = newSlug();
    const res = await createCourse({ slug, ...details, title: "  Public   Speaking Basics " });
    expect(res).toEqual({ ok: true, slug });
    const summary = await getCourseSummary(slug);
    expect(summary).toMatchObject({
      slug,
      kind: "real",
      state: "draft",
      title: "Public Speaking Basics",
      category: "Communication",
      price: 999,
      instructorName: "Priya Sharma",
      riasecTypes: ["E", "S"],
      hours: 0,
      lessonCount: 0,
      coverUrl: null,
    });
  });

  it("keeps the unused list_price column filled with the price (it is NOT NULL, D100)", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details, price: 700 });
    const [created] = await db.select({ list: courses.listPrice }).from(courses).where(eq(courses.slug, slug));
    expect(created!.list).toBe(700);
    await updateCourse({ slug, ...details, price: 800 });
    const [edited] = await db.select({ list: courses.listPrice }).from(courses).where(eq(courses.slug, slug));
    expect(edited!.list).toBe(800);
  });

  it("reports every bad field at once and creates nothing", async () => {
    const slug = newSlug();
    const res = await createCourse({ slug, ...details, title: "ab", tagline: "", price: 1.5 });
    expect(res).toEqual({
      ok: false,
      code: "invalid_input",
      fields: { title: "too_short", tagline: "required", price: "invalid" },
    });
    expect(await courseSlugExists(slug)).toBe(false);
  });

  it("refuses a badly formed slug", async () => {
    for (const slug of ["Bad Slug", "ab", "-x-", "UPPER", "a_b_c"]) {
      expect(await createCourse({ slug, ...details })).toMatchObject({ ok: false, code: "invalid_input" });
    }
  });

  it("refuses a slug that a sample course or another real course already uses", async () => {
    expect(await createCourse({ slug: SAMPLE, ...details })).toEqual({ ok: false, code: "slug_taken" });
    const slug = newSlug();
    expect((await createCourse({ slug, ...details })).ok).toBe(true);
    expect(await createCourse({ slug, ...details, title: "Another title" })).toEqual({ ok: false, code: "slug_taken" });
    expect((await getCourseSummary(slug))?.title).toBe("Public Speaking Basics"); // the first one was not touched
  });

  it("lets only one of eight simultaneous creates win", async () => {
    const slug = newSlug();
    const results = await Promise.all(Array.from({ length: 8 }, () => createCourse({ slug, ...details })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.code === "slug_taken")).toBe(true);
  });

  it("rejects input of the wrong type", async () => {
    expect(await createCourse(null)).toEqual({ ok: false, code: "invalid_input" });
    expect(await createCourse({ slug: newSlug(), ...details, price: "999" })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });
});

describe("priority", () => {
  it("defaults to 50, is saved and read back, and refuses a value outside 1 to 50", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    expect((await getCourseSummary(slug))?.priority).toBe(50);
    expect(await updateCourse({ slug, ...details, priority: 3 })).toEqual({ ok: true });
    expect((await getCourseSummary(slug))?.priority).toBe(3);
    for (const bad of [0, 51, 2.5, "7"]) {
      expect(await updateCourse({ slug, ...details, priority: bad })).toMatchObject({
        ok: false,
        code: "invalid_input",
      });
    }
    expect((await getCourseSummary(slug))?.priority).toBe(3);
  });
});

describe("updateCourse", () => {
  it("changes the details and never the slug", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const res = await updateCourse({
      slug,
      ...details,
      title: "Public Speaking Pro",
      price: 1499,
      riasecTypes: [],
    });
    expect(res).toEqual({ ok: true });
    expect(await getCourseSummary(slug)).toMatchObject({
      slug,
      title: "Public Speaking Pro",
      price: 1499,
      riasecTypes: [],
    });
  });

  it("returns field errors and keeps the old values", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const res = await updateCourse({ slug, ...details, instructorName: "x", level: "Expert" });
    expect(res).toEqual({
      ok: false,
      code: "invalid_input",
      fields: { level: "invalid", instructorName: "too_short" },
    });
    expect((await getCourseSummary(slug))?.instructorName).toBe("Priya Sharma");
  });

  it("cannot edit a sample course or an unknown one", async () => {
    expect(await updateCourse({ slug: SAMPLE, ...details })).toEqual({ ok: false, code: "not_found" });
    expect(await updateCourse({ slug: "int-course-missing", ...details })).toEqual({ ok: false, code: "not_found" });
  });
});

describe("publish and unpublish", () => {
  it("needs a published lesson that is not in Trash", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    expect(await publishCourse({ slug })).toEqual({ ok: false, code: "no_lessons" });
    await seedPublishedLesson(slug, 600, { trashed: true });
    expect(await publishCourse({ slug })).toEqual({ ok: false, code: "no_lessons" });
    // a draft lesson does not count either
    await db.insert(lessons).values({ courseSlug: slug, title: "Draft", position: ++n });
    expect(await publishCourse({ slug })).toEqual({ ok: false, code: "no_lessons" });
    await seedPublishedLesson(slug, 600);
    expect(await publishCourse({ slug })).toEqual({ ok: true });
    expect((await getCourseSummary(slug))?.state).toBe("published");
  });

  it("needs at least one interest tag, so a published course can always be suggested", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details, riasecTypes: [] });
    await seedPublishedLesson(slug, 600);
    expect(await publishCourse({ slug })).toEqual({ ok: false, code: "no_interest_tags" });
    expect((await getCourseSummary(slug))?.state).toBe("draft");
    await updateCourse({ slug, ...details, riasecTypes: ["S"] });
    expect(await publishCourse({ slug })).toEqual({ ok: true });
  });

  it("is safe to repeat, and unpublish hides the course without deleting anything", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    await seedPublishedLesson(slug, 600);
    expect(await publishCourse({ slug })).toEqual({ ok: true });
    const [first] = await db.select({ at: courses.publishedAt }).from(courses).where(eq(courses.slug, slug));
    expect(await publishCourse({ slug })).toEqual({ ok: true });
    const [second] = await db.select({ at: courses.publishedAt }).from(courses).where(eq(courses.slug, slug));
    expect(second!.at).toEqual(first!.at); // a repeat does not move the publish date

    expect(await unpublishCourse({ slug })).toEqual({ ok: true });
    expect(await unpublishCourse({ slug })).toEqual({ ok: true });
    expect((await getCourseSummary(slug))?.state).toBe("draft");
    expect(await db.select().from(lessons).where(eq(lessons.courseSlug, slug))).toHaveLength(1); // lessons kept
  });

  it("answers not_found for unknown or sample courses", async () => {
    expect(await publishCourse({ slug: "int-course-missing" })).toEqual({ ok: false, code: "not_found" });
    expect(await publishCourse({ slug: SAMPLE })).toEqual({ ok: false, code: "not_found" });
    expect(await unpublishCourse({ slug: SAMPLE })).toEqual({ ok: false, code: "not_found" });
    expect(await publishCourse({ slug: 5 })).toEqual({ ok: false, code: "invalid_input" });
  });
});

describe("a live course keeps a price and a live lesson", () => {
  const LAST = { ok: false, code: "last_published_lesson" };

  it("cannot be published without a price", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details, price: 0 });
    await seedPublishedLesson(slug, 600);
    expect(await publishCourse({ slug })).toEqual({ ok: false, code: "no_price" });
    expect((await getCourseSummary(slug))?.state).toBe("draft");
    await updateCourse({ slug, ...details, price: 1 });
    expect(await publishCourse({ slug })).toEqual({ ok: true });
  });

  it("cannot have its price set to 0 while live", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    expect(await updateCourse({ slug, ...details, price: 0 })).toEqual({ ok: false, code: "no_price" });
    expect((await getCourseSummary(slug))?.price).toBe(999);
    await unpublishCourse({ slug });
    expect(await updateCourse({ slug, ...details, price: 0 })).toEqual({ ok: true }); // a draft may
  });

  it("refuses to unpublish or remove the last live lesson", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const only = await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    expect(await setPublished({ lessonId: only, published: false })).toEqual(LAST);
    expect(await removeLesson({ lessonId: only })).toEqual(LAST);
    const [row] = await db.select().from(lessons).where(eq(lessons.id, only));
    expect(row!.publishedAt).not.toBeNull();
    expect(row!.deletedAt).toBeNull();
  });

  it("allows it while another live lesson remains, then refuses the new last one", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const a = await seedPublishedLesson(slug, 600);
    const b = await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    expect(await setPublished({ lessonId: a, published: false })).toEqual({ ok: true });
    expect(await removeLesson({ lessonId: b })).toEqual(LAST);
    expect(await removeLesson({ lessonId: a })).toMatchObject({ ok: true }); // already unpublished: not live, so free to trash
  });

  it("does not count trashed or draft lessons as live", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const live = await seedPublishedLesson(slug, 600);
    await seedPublishedLesson(slug, 600, { trashed: true });
    await db.insert(lessons).values({ courseSlug: slug, title: "Draft", position: ++n });
    await publishCourse({ slug });
    expect(await removeLesson({ lessonId: live })).toEqual(LAST);
  });

  it("allows it once the course is unpublished, and restore is never blocked", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const only = await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    await unpublishCourse({ slug });
    expect(await removeLesson({ lessonId: only })).toMatchObject({ ok: true });
    expect(await restoreLesson({ lessonId: only })).toEqual({ ok: true });
    expect(await publishCourse({ slug })).toEqual({ ok: true });
  });

  it("a draft course may have no lessons at all", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const only = await seedPublishedLesson(slug, 600);
    expect(await setPublished({ lessonId: only, published: false })).toEqual({ ok: true });
  });

  it("two admins removing the last two live lessons at once leave one", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const a = await seedPublishedLesson(slug, 600);
    const b = await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    const results = await Promise.all([removeLesson({ lessonId: a }), removeLesson({ lessonId: b })]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([LAST]);
    const live = await db.select().from(lessons).where(eq(lessons.courseSlug, slug));
    expect(live.filter((l) => l.deletedAt === null && l.publishedAt !== null)).toHaveLength(1);
  });

  it("same race through unpublish", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const a = await seedPublishedLesson(slug, 600);
    const b = await seedPublishedLesson(slug, 600);
    await publishCourse({ slug });
    const results = await Promise.all([
      setPublished({ lessonId: a, published: false }),
      setPublished({ lessonId: b, published: false }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
});

describe("the read layer", () => {
  it("lists published real courses, no samples while they are hidden, and hides drafts unless asked", async () => {
    const draft = newSlug();
    const live = newSlug();
    await createCourse({ slug: draft, ...details });
    await createCourse({ slug: live, ...details });
    await seedPublishedLesson(live, 600);
    await publishCourse({ slug: live });

    const publicList = await listCourses();
    const slugs = publicList.map((c) => c.slug);
    expect(slugs).toContain(live);
    expect(slugs).not.toContain(draft);
    // Samples are hidden (SHOW_SAMPLE_COURSES = false in courses.ts); turned on, real courses come first.
    const firstSample = publicList.findIndex((c) => c.kind === "sample");
    if (SHOW_SAMPLE_COURSES) {
      expect(publicList.slice(0, firstSample).every((c) => c.kind === "real")).toBe(true);
      expect(publicList.slice(firstSample).every((c) => c.kind === "sample")).toBe(true);
    } else {
      expect(firstSample).toBe(-1);
    }

    const adminList = await listCourses({ includeDrafts: true });
    expect(adminList.map((c) => c.slug)).toContain(draft);
    expect(adminList.find((c) => c.slug === draft)?.state).toBe("draft");
  });

  it("shows each course once, even the two that moved out of courses.ts", async () => {
    const list = await listCourses({ includeDrafts: true });
    const slugs = list.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(list.find((c) => c.slug === "interview-modules")?.kind).toBe("real");
  });

  it("returns samples as published, kind sample, with their own numbers", async () => {
    const sample = COURSES.find((c) => c.slug === SAMPLE)!;
    expect(await getCourseSummary(SAMPLE)).toMatchObject({
      kind: "sample",
      state: "published",
      hours: sample.hours,
      lessonCount: sample.modules.flatMap((m) => m.lessons).length,
      price: sample.price,
      instructorName: sample.instructor.name,
    });
    expect(await getCourseSummary("nope-nope")).toBeUndefined();
    expect(await courseSlugExists(SAMPLE)).toBe(true);
  });

  it("computes hours from the live videos of published lessons only", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    expect((await getCourseSummary(slug))?.hours).toBe(0);
    await seedPublishedLesson(slug, 3600); // counts
    await seedPublishedLesson(slug, 3600, { trashed: true }); // in Trash: does not count
    await seedPublishedLesson(slug, null); // no video: does not count
    await db.insert(lessons).values({ courseSlug: slug, title: "Draft", position: ++n }); // draft: does not count
    expect((await getCourseSummary(slug))?.hours).toBe(1);
    await seedPublishedLesson(slug, 1800);
    expect((await getCourseSummary(slug))?.hours).toBe(1.5);
    expect((await getCourseSummary(slug))?.lessonCount).toBe(3);
    expect((await getCourseSummary(slug))?.skills).toEqual(["Seeds"]); // computed from the published lessons // the two with and the one without video; not the draft or Trash
  });
});

describe("a database course works with the rest of the catalog", () => {
  it("courseExists (used by access grants) sees real drafts and samples, not unknown slugs", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    expect(await courseExists(slug)).toBe(true); // a draft counts: an admin may grant access before publishing
    expect(await courseExists(SAMPLE)).toBe(true);
    expect(await courseExists("int-course-nope")).toBe(false);
  });

  it("can get lessons, and an unknown course cannot", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    const lesson = { title: "First lesson", description: "A short lesson used by the tests.", skills: ["Speaking"] };
    expect((await createLesson({ courseSlug: slug, ...lesson })).ok).toBe(true);
    expect(await createLesson({ courseSlug: "int-course-nope", ...lesson })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  it("has no page text until the admin saves some, then shows it", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    expect(await getCourseContent(slug)).toEqual({ description: "", outcomes: [], skills: [], customised: false });
    const text = { description: "A real description of the course, long enough.", outcomes: ["Speak with calm"] };
    expect(await setCourseContent({ courseSlug: slug, ...text })).toEqual({ ok: true });
    expect(await getCourseContent(slug)).toMatchObject({ ...text, customised: true });
  });
});

describe("course suggestions for the report", () => {
  it("ranks a published real course by its interest types and never suggests a draft", async () => {
    const live = newSlug();
    const draft = newSlug();
    // Types no sample course has as its FIRST type, so a fresh course with all three outranks the samples.
    const types = { riasecTypes: ["R", "A", "C"] };
    await createCourse({ slug: live, ...details, ...types });
    await createCourse({ slug: draft, ...details, ...types });
    await seedPublishedLesson(live, 600);
    await publishCourse({ slug: live });

    const { courses, fallback } = await coursesForInterests(["R", "A", "C"], 20);
    expect(fallback).toBe(false);
    const slugs = courses.map((c) => c.slug);
    expect(slugs).toContain(live);
    expect(slugs).not.toContain(draft);
    expect(slugs.indexOf(live)).toBeLessThan(slugs.indexOf(SAMPLE) === -1 ? Infinity : slugs.indexOf(SAMPLE));
  });

  it("never suggests a published real course whose interest types were cleared", async () => {
    const slug = newSlug();
    await createCourse({ slug, ...details });
    await seedPublishedLesson(slug, 600);
    expect(await publishCourse({ slug })).toEqual({ ok: true });
    // Saving a live course with no tags is allowed (no forced change); it just drops out of every report.
    expect(await updateCourse({ slug, ...details, riasecTypes: [] })).toEqual({ ok: true });
    expect((await getCourseSummary(slug))?.state).toBe("published");
    const { courses } = await coursesForInterests(["E", "S", "C"], 50);
    expect(courses.map((c) => c.slug)).not.toContain(slug);
  });

  it("orders two equal matches by the admin's priority, whichever was created first", async () => {
    const low = newSlug();
    const high = newSlug();
    const types = { riasecTypes: ["R", "A", "C"] };
    await createCourse({ slug: high, ...details, ...types, priority: 40 });
    await createCourse({ slug: low, ...details, ...types, priority: 2 });
    for (const slug of [high, low]) {
      await seedPublishedLesson(slug, 600);
      await publishCourse({ slug });
    }
    const slugs = (await coursesForInterests(["R", "A", "C"], 50)).courses.map((c) => c.slug);
    expect(slugs.indexOf(low)).toBeGreaterThanOrEqual(0);
    expect(slugs.indexOf(low)).toBeLessThan(slugs.indexOf(high));
  });
});
