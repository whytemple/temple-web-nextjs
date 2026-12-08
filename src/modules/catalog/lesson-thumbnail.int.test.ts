// Integration test for a lesson's own thumbnail (docs/specs/admin-redesign.md): choose a picture, replace it, go back to
// the video's frame, and what learners see. Real catalog on real Postgres; queue, analytics and Better Auth are stubbed.
// Run with: npm run test:int
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { enqueue } = vi.hoisted(() => ({ enqueue: vi.fn(async () => {}) }));
vi.mock("@/integrations/queue", () => ({ queue: { enqueue } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track: vi.fn() } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { storage } from "@/integrations/storage";
import { db } from "@/lib/db";
import { COURSES } from "./courses";
import { FILES_PURGE_JOB } from "./jobs";
import { FILE_PURGE_DELAY_SEC } from "./limits";
import { catalogAuditLog, lessons } from "./schema";
import {
  completeLessonThumbnailUpload,
  completeVideoUpload,
  createLesson,
  deleteLessonForever,
  listLessons,
  listTrash,
  removeLesson,
  resetLessonThumbnail,
  setPublished,
  startLessonThumbnailUpload,
  startVideoUpload,
} from "./service";
import { THUMBNAIL_MAX_BYTES } from "./thumbnail-rules";

const COURSE = COURSES[5]!.slug; // its own course, emptied below
const stamp = Date.now();
let counter = 0;
const ACTOR = "admin-test-actor";
const DETAILS = { description: "A short lesson used by the tests.", skills: ["Testing"] };
const JPG = { contentType: "image/jpeg", sizeBytes: 40_000 };

async function makeLesson() {
  const res = await createLesson({ courseSlug: COURSE, title: `Thumb ${stamp}-${counter++}`, ...DETAILS });
  if (!res.ok) throw new Error("createLesson failed");
  return res.lessonId;
}
/** The three steps the browser does: ask for a link, "put" the picture (the fake storage remembers the size), complete. */
async function choosePicture(lessonId: string, file = JPG) {
  const start = await startLessonThumbnailUpload({ lessonId, ...file });
  if (!start.ok) throw new Error(`start failed: ${start.code}`);
  const done = await completeLessonThumbnailUpload({ lessonId, key: start.key }, ACTOR);
  return { key: start.key, done };
}
async function videoWithFrame(lessonId: string) {
  const start = await startVideoUpload({
    lessonId,
    sizeBytes: 5_000_000,
    thumbnail: { contentType: "image/jpeg", sizeBytes: 20_000 },
  });
  if (!start.ok) throw new Error("start failed");
  const done = await completeVideoUpload({
    videoId: start.videoId,
    durationSec: 60,
    thumbnailKey: start.thumbnail!.key,
  });
  if (!done.ok) throw new Error(`complete failed: ${done.code}`);
  return start.thumbnail!.key;
}
const adminView = async (lessonId: string) =>
  (await listLessons(COURSE, { includeDraft: true, admin: true })).find((l) => l.id === lessonId)!;
const learnerView = async (lessonId: string) => (await listLessons(COURSE)).find((l) => l.id === lessonId)!;
const row = async (lessonId: string) => (await db.select().from(lessons).where(eq(lessons.id, lessonId)))[0]!;
/** The stored keys that were queued for erasing (a file purge job carries `files: [{ kind: "resource", key }]`). */
const purgedKeys = () =>
  (enqueue.mock.calls as unknown as [string, { files: { kind: string; key?: string }[] }][])
    .filter(([name]) => name === FILES_PURGE_JOB)
    .flatMap(([, data]) => data.files.flatMap((f) => (f.key ? [f.key] : [])));

beforeAll(async () => {
  await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
});
afterAll(async () => {
  await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
});
beforeEach(() => enqueue.mockClear());

describe("choosing a lesson thumbnail", () => {
  it("makes the picture the lesson's thumbnail for admins and learners, even before it has a video", async () => {
    const lessonId = await makeLesson();
    const { key, done } = await choosePicture(lessonId);
    expect(done).toEqual({ ok: true });
    expect(key).toMatch(new RegExp(`^lesson-thumbnails/${lessonId}/[0-9a-f-]{36}\\.jpg$`));
    expect((await row(lessonId)).customThumbnailKey).toBe(key);

    expect(await adminView(lessonId)).toMatchObject({ hasCustomThumbnail: true });
    expect((await adminView(lessonId)).thumbnailUrl).toContain(key);
    await setPublished({ lessonId, published: true }).catch(() => undefined); // needs a video: stays a draft, fine
    const draftLearner = await learnerView(lessonId);
    expect(draftLearner).toBeUndefined(); // drafts are not on learner lists
  });

  it("beats the video's own frame, and the frame comes back after Reset", async () => {
    const lessonId = await makeLesson();
    const frameKey = await videoWithFrame(lessonId);
    await setPublished({ lessonId, published: true });
    expect((await learnerView(lessonId)).thumbnailUrl).toContain(frameKey);

    const { key } = await choosePicture(lessonId);
    expect((await learnerView(lessonId)).thumbnailUrl).toContain(key);
    expect((await learnerView(lessonId)).thumbnailUrl).not.toContain(frameKey);

    expect(await resetLessonThumbnail({ lessonId }, ACTOR)).toEqual({ ok: true });
    expect((await row(lessonId)).customThumbnailKey).toBeNull();
    expect((await adminView(lessonId)).hasCustomThumbnail).toBe(false);
    expect((await learnerView(lessonId)).thumbnailUrl).toContain(frameKey); // the frame was never touched
  });

  it("keeps the picture when the video is replaced", async () => {
    const lessonId = await makeLesson();
    await videoWithFrame(lessonId);
    const { key } = await choosePicture(lessonId);
    const newFrame = await videoWithFrame(lessonId);
    const view = await adminView(lessonId);
    expect(view.thumbnailUrl).toContain(key);
    expect(view.thumbnailUrl).not.toContain(newFrame);
  });

  it("queues the old picture for erasing when it is replaced or reset, never the one now in use", async () => {
    const lessonId = await makeLesson();
    const first = (await choosePicture(lessonId)).key;
    expect(purgedKeys()).toEqual([]);
    const second = (await choosePicture(lessonId)).key;
    expect(purgedKeys()).toEqual([first]);
    expect(enqueue).toHaveBeenLastCalledWith(
      FILES_PURGE_JOB,
      expect.anything(),
      expect.objectContaining({ delaySec: FILE_PURGE_DELAY_SEC }),
    );
    await resetLessonThumbnail({ lessonId });
    expect(purgedKeys()).toEqual([first, second]);
    // Reset again: nothing more to erase.
    await resetLessonThumbnail({ lessonId });
    expect(purgedKeys()).toEqual([first, second]);
  });

  it("is safe to complete twice", async () => {
    const lessonId = await makeLesson();
    const { key } = await choosePicture(lessonId);
    expect(await completeLessonThumbnailUpload({ lessonId, key })).toEqual({ ok: true });
    expect(purgedKeys()).toEqual([]);
  });

  it("writes who changed or reset it to the audit log (ids only)", async () => {
    const lessonId = await makeLesson();
    await choosePicture(lessonId);
    await resetLessonThumbnail({ lessonId }, ACTOR);
    const actions = (await db.select().from(catalogAuditLog).where(eq(catalogAuditLog.lessonId, lessonId)))
      .map((r) => r.action)
      .sort();
    expect(actions).toEqual(["thumbnail_changed", "thumbnail_reset"]);
  });
});

describe("a bad picture or a wrong key changes nothing", () => {
  it("refuses a wrong type, an empty file, a too-big file and a made-up lesson at the start", async () => {
    const lessonId = await makeLesson();
    for (const file of [
      { contentType: "image/png", sizeBytes: 100 },
      { contentType: "image/gif", sizeBytes: 100 },
      { contentType: "image/jpeg", sizeBytes: 0 },
      { contentType: "image/jpeg", sizeBytes: THUMBNAIL_MAX_BYTES + 1 },
    ]) {
      expect((await startLessonThumbnailUpload({ lessonId, ...file })).ok, JSON.stringify(file)).toBe(false);
    }
    expect(await startLessonThumbnailUpload({ lessonId: "not-an-id", ...JPG })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await startLessonThumbnailUpload({ lessonId: "99999999-9999-4999-8999-999999999999", ...JPG })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect((await row(lessonId)).customThumbnailKey).toBeNull();
  });

  it("refuses a key from another lesson or a folder it should not use, and a file that never arrived", async () => {
    const lessonId = await makeLesson();
    const otherId = await makeLesson();
    const theirs = await startLessonThumbnailUpload({ lessonId: otherId, ...JPG });
    if (!theirs.ok) throw new Error();
    expect(await completeLessonThumbnailUpload({ lessonId, key: theirs.key })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await completeLessonThumbnailUpload({ lessonId, key: `thumbnails/${lessonId}/thumb.jpg` })).toEqual({
      ok: false,
      code: "invalid_input",
    });

    const mine = await startLessonThumbnailUpload({ lessonId, ...JPG });
    if (!mine.ok) throw new Error();
    await storage.remove(mine.key); // the browser "failed" to upload
    expect(await completeLessonThumbnailUpload({ lessonId, key: mine.key })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    expect((await row(lessonId)).customThumbnailKey).toBeNull();
    expect((await row(otherId)).customThumbnailKey).toBeNull();
  });
});

describe("Trash and erasing", () => {
  it("shows the picture in Trash and erases the file with the lesson", async () => {
    const lessonId = await makeLesson();
    const { key } = await choosePicture(lessonId);
    await removeLesson({ lessonId }, ACTOR);
    const trashed = (await listTrash(COURSE)).find((t) => t.id === lessonId)!;
    expect(trashed.thumbnailUrl).toContain(key);

    // A lesson in Trash cannot get a new picture.
    expect(await startLessonThumbnailUpload({ lessonId, ...JPG })).toEqual({ ok: false, code: "not_found" });

    enqueue.mockClear();
    expect(await deleteLessonForever({ lessonId }, ACTOR)).toMatchObject({ ok: true });
    expect(purgedKeys()).toContain(key);
  });
});
