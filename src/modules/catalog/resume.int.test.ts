// Integration test: where a learner resumes a real course (T4b) and the numbers My Learning shows (T4c), on real Postgres.
// The pure rule is in resume-rules.test.ts; this checks the query around it (visible lessons only, one learner's rows).
// Run with: npm run test:int
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/queue", () => ({ queue: { enqueue: vi.fn(async () => {}) } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track: vi.fn() } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { db } from "@/lib/db";
import { lessonProgress, lessons } from "./schema";
import { courseLearning, lastTouchedLesson } from "./service";

const SLUG = "int-resume-course";
const USER = "resume-test-user";
const OTHER = "resume-test-other";

async function cleanup() {
  await db.execute(sql`delete from lesson_progress where user_id like 'resume-test-%'`);
  await db.execute(sql`delete from lessons where course_slug = ${SLUG}`);
  await db.execute(sql`delete from auth_user where id like 'resume-test-%'`);
}

let position = 0;
async function lesson(opts: { published?: boolean; trashed?: boolean } = {}) {
  const [row] = await db
    .insert(lessons)
    .values({
      courseSlug: SLUG,
      title: `Lesson ${position + 1}`,
      position: ++position,
      description: "A seeded lesson.",
      skills: ["Seeds"],
      publishedAt: opts.published === false ? null : new Date(),
      deletedAt: opts.trashed ? new Date() : null,
    })
    .returning({ id: lessons.id });
  return row!.id;
}

const touch = (userId: string, lessonId: string, atMs: number, completed = false) =>
  db.insert(lessonProgress).values({
    userId,
    lessonId,
    positionSec: 10,
    completedAt: completed ? new Date(atMs) : null,
    updatedAt: new Date(atMs),
  });

beforeEach(async () => {
  await cleanup();
  position = 0;
  for (const id of [USER, OTHER]) {
    await db.execute(sql`insert into auth_user (id, name, email) values (${id}, '', ${id + "@phone.invalid"})`);
  }
});
afterAll(cleanup);

describe("resume and course progress", () => {
  it("a learner with no progress resumes at the first lesson, and sees 0 of N", async () => {
    const [a] = [await lesson(), await lesson(), await lesson()];
    expect(await lastTouchedLesson(USER, SLUG)).toBe(a);
    expect(await courseLearning(USER, SLUG)).toEqual({ total: 3, done: 0, resumeLessonId: a });
  });

  it("opens the lesson touched last, not the first unfinished one", async () => {
    const [a, b, c] = [await lesson(), await lesson(), await lesson()];
    await touch(USER, a!, 1_000);
    await touch(USER, c!, 3_000);
    await touch(USER, b!, 2_000);
    expect(await lastTouchedLesson(USER, SLUG)).toBe(c);
  });

  it("after finishing the last-touched lesson, moves on to the next unfinished one", async () => {
    const [a, b, c] = [await lesson(), await lesson(), await lesson()];
    await touch(USER, a!, 1_000, true);
    await touch(USER, b!, 2_000, true);
    expect(await lastTouchedLesson(USER, SLUG)).toBe(c);
    expect(await courseLearning(USER, SLUG)).toEqual({ total: 3, done: 2, resumeLessonId: c });
  });

  it("ignores trashed and unpublished lessons, in the counts and in the resume point", async () => {
    const a = await lesson();
    const trashed = await lesson({ trashed: true });
    const draft = await lesson({ published: false });
    await touch(USER, trashed, 9_000);
    await touch(USER, draft, 8_000, true); // finished before the lesson was unpublished: not counted now
    expect(await lastTouchedLesson(USER, SLUG)).toBe(a);
    expect(await courseLearning(USER, SLUG)).toEqual({ total: 1, done: 0, resumeLessonId: a });
  });

  it("uses only this learner's rows", async () => {
    const [a, b] = [await lesson(), await lesson()];
    await touch(OTHER, b!, 9_000);
    expect(await lastTouchedLesson(USER, SLUG)).toBe(a);
  });

  it("a course with no published lesson has nothing to resume", async () => {
    await lesson({ published: false });
    expect(await lastTouchedLesson(USER, SLUG)).toBeNull();
    expect(await courseLearning(USER, SLUG)).toEqual({ total: 0, done: 0, resumeLessonId: null });
  });
});
