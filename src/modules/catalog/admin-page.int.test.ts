// Integration test for the admin course page data (docs/specs/admin-redesign.md, R1): video thumbnails, the admin
// preview, one-call reorder, and the extra facts on lessons and Trash. Real catalog on real Postgres; queue,
// analytics and Better Auth are stubbed. Run with: npm run test:int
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
import { ABANDONED_UPLOAD_SEC, FILES_PURGE_JOB, purgeVideo, sweepAbandonedUploads } from "./jobs";
import { adminPreviewLimiter, FILE_PURGE_DELAY_SEC } from "./limits";
import { sql } from "drizzle-orm";
import { lessonProgress, lessonResources, lessons, videos } from "./schema";
import {
  completeVideoUpload,
  createLesson,
  deleteLessonForever,
  getCourseAdminStats,
  getPlayback,
  listLessons,
  listTrash,
  listVideoHistory,
  makeVideoLive,
  moveLesson,
  previewVideo,
  removeLesson,
  reorderLessons,
  setPublished,
  startResourceUpload,
  startVideoUpload,
} from "./service";
import { THUMBNAIL_MAX_BYTES, thumbnailKey } from "./thumbnail-rules";

const COURSE = COURSES[4]!.slug; // its own course, emptied below, so positions are predictable
const stamp = Date.now();
let counter = 0;
const SIZE = 5_000_000;
const DETAILS = { description: "A short lesson used by the tests.", skills: ["Testing"] };
const JPG = { contentType: "image/jpeg", sizeBytes: 20_000 };

async function makeLesson() {
  const res = await createLesson({ courseSlug: COURSE, title: `Lesson ${stamp}-${counter++}`, ...DETAILS });
  if (!res.ok) throw new Error("createLesson failed");
  return res.lessonId;
}
/** Uploads a video the way the browser does: start, put the picture, complete with its key. */
async function upload(lessonId: string, opts: { thumbnail?: boolean } = {}) {
  const start = await startVideoUpload({ lessonId, sizeBytes: SIZE, ...(opts.thumbnail ? { thumbnail: JPG } : {}) });
  if (!start.ok) throw new Error("start failed");
  const key = start.thumbnail?.key;
  const done = await completeVideoUpload({
    videoId: start.videoId,
    durationSec: 600,
    ...(key ? { thumbnailKey: key } : {}),
  });
  if (!done.ok) throw new Error(`complete failed: ${done.code}`);
  return { videoId: start.videoId, key };
}
const adminLessons = () => listLessons(COURSE, { includeDraft: true, admin: true });
const viewOf = async (lessonId: string) => (await adminLessons()).find((l) => l.id === lessonId)!;
const videoRow = async (id: string) => (await db.select().from(videos).where(eq(videos.id, id)))[0]!;
const orderOf = async () => (await listLessons(COURSE, { includeDraft: true })).map((l) => l.id);

beforeAll(async () => {
  await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
});
afterAll(async () => {
  await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
});
beforeEach(() => enqueue.mockClear());

describe("thumbnail with the video", () => {
  it("is stored and signed for the admin; learners get the picture link but none of the admin facts", async () => {
    const lessonId = await makeLesson();
    const { videoId, key } = await upload(lessonId, { thumbnail: true });
    expect(key).toBe(thumbnailKey(videoId, "jpg"));
    expect((await videoRow(videoId)).thumbnailKey).toBe(key);
    expect((await viewOf(lessonId)).thumbnailUrl).toMatch(/^\/api\/dev\/fake-resource\/thumbnails\//);
    await setPublished({ lessonId, published: true });
    const learner = (await listLessons(COURSE)).find((l) => l.id === lessonId)!;
    expect(learner.thumbnailUrl).toMatch(/^\/api\/dev\/fake-resource\/thumbnails\//);
    expect(learner).toMatchObject({
      hasCustomThumbnail: false,
      olderVideoUntil: null,
      previousVersionCount: 0,
      fileCount: 0,
    });
  });

  it("a video without a picture still goes live and shows no thumbnail", async () => {
    const lessonId = await makeLesson();
    const { videoId } = await upload(lessonId);
    expect((await videoRow(videoId)).thumbnailKey).toBeNull();
    expect((await viewOf(lessonId)).thumbnailUrl).toBeNull();
  });

  it("an unusable picture is skipped, never an error", async () => {
    const lessonId = await makeLesson();
    for (const thumbnail of <unknown[]>[
      { contentType: "image/png", sizeBytes: 100 },
      { contentType: "image/jpeg", sizeBytes: THUMBNAIL_MAX_BYTES + 1 },
      { contentType: "image/jpeg", sizeBytes: 0 },
      { contentType: "image/jpeg", sizeBytes: "big" },
      { contentType: 7 },
    ]) {
      const start = await startVideoUpload({ lessonId, sizeBytes: SIZE, thumbnail });
      expect(start.ok && start.thumbnail).toBeNull();
      expect(start.ok).toBe(true);
    }
  });

  it("a picture that never arrived is ignored and the video still goes live", async () => {
    const lessonId = await makeLesson();
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE, thumbnail: JPG });
    if (!start.ok) throw new Error();
    // The fake storage knows the file once the link is made, so make it vanish: the browser "failed" to upload.
    await storage.remove(start.thumbnail!.key);
    expect(
      await completeVideoUpload({ videoId: start.videoId, durationSec: 60, thumbnailKey: start.thumbnail!.key }),
    ).toMatchObject({ ok: true });
    expect((await videoRow(start.videoId)).thumbnailKey).toBeNull();
  });

  it("refuses another video's picture", async () => {
    const lessonId = await makeLesson();
    const a = await startVideoUpload({ lessonId, sizeBytes: SIZE, thumbnail: JPG });
    const b = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!a.ok || !b.ok) throw new Error();
    await completeVideoUpload({ videoId: b.videoId, durationSec: 60, thumbnailKey: a.thumbnail!.key });
    expect((await videoRow(b.videoId)).thumbnailKey).toBeNull();
    await completeVideoUpload({ videoId: b.videoId, durationSec: 60, thumbnailKey: "../../etc/passwd" }).catch(
      () => undefined,
    );
  });

  it("erases an oversized file instead of keeping it", async () => {
    const lessonId = await makeLesson();
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!start.ok) throw new Error();
    const key = thumbnailKey(start.videoId, "jpg");
    await storage.uploadUrl({ key, contentType: "image/jpeg", sizeBytes: THUMBNAIL_MAX_BYTES + 1, expiresInSec: 60 });
    await completeVideoUpload({ videoId: start.videoId, durationSec: 60, thumbnailKey: key });
    expect((await videoRow(start.videoId)).thumbnailKey).toBeNull();
    expect(await storage.head(key)).toBeNull();
  });

  it("is erased with its video, and with its lesson", async () => {
    const lessonId = await makeLesson();
    const first = await upload(lessonId, { thumbnail: true });
    const second = await upload(lessonId, { thumbnail: true }); // first is now previous
    const old = await videoRow(first.videoId);
    await purgeVideo({ videoId: first.videoId, replacedAtMs: old.replacedAt!.getTime() });
    expect(await storage.head(first.key!)).toBeNull();
    expect((await videoRow(first.videoId)).thumbnailKey).toBeNull();
    expect(await storage.head(second.key!)).not.toBeNull(); // the live one is untouched

    await removeLesson({ lessonId });
    enqueue.mockClear();
    expect(await deleteLessonForever({ lessonId })).toEqual({ ok: true });
    expect(enqueue).toHaveBeenCalledWith(
      FILES_PURGE_JOB,
      { files: expect.arrayContaining([{ kind: "resource", key: second.key }]) },
      undefined,
    );
  });
});

describe("previous versions and counts on a lesson", () => {
  it("counts versions and says until when the last one is kept", async () => {
    const lessonId = await makeLesson();
    expect(await viewOf(lessonId)).toMatchObject({ previousVersionCount: 0, olderVideoUntil: null, fileCount: 0 });
    const first = await upload(lessonId);
    await upload(lessonId);
    const old = await videoRow(first.videoId);
    const v = await viewOf(lessonId);
    expect(v.previousVersionCount).toBe(1);
    expect(v.olderVideoUntil).toBe(new Date(old.replacedAt!.getTime() + FILE_PURGE_DELAY_SEC * 1000).toISOString());
    // expired versions still count in the dialog, but no longer have a "kept until" date
    await purgeVideo({ videoId: first.videoId, replacedAtMs: old.replacedAt!.getTime() });
    expect(await viewOf(lessonId)).toMatchObject({ previousVersionCount: 1, olderVideoUntil: null });
  });

  it("counts files, and lists thumbnails in the history only while the file exists", async () => {
    const lessonId = await makeLesson();
    expect(
      await startResourceUpload({ lessonId, fileName: "a.pdf", contentType: "application/pdf", sizeBytes: 100 }),
    ).toMatchObject({ ok: true });
    expect((await viewOf(lessonId)).fileCount).toBe(1);
    const first = await upload(lessonId, { thumbnail: true });
    await upload(lessonId);
    const old = await videoRow(first.videoId);
    let history = await listVideoHistory({ lessonId });
    if (!history.ok) throw new Error();
    expect(history.versions.find((x) => x.id === first.videoId)?.thumbnailUrl).toMatch(/thumbnails\//);
    await purgeVideo({ videoId: first.videoId, replacedAtMs: old.replacedAt!.getTime() });
    history = await listVideoHistory({ lessonId });
    if (!history.ok) throw new Error();
    expect(history.versions.find((x) => x.id === first.videoId)).toMatchObject({
      status: "expired",
      thumbnailUrl: null,
    });
  });

  it("make-live brings the picture back with the video", async () => {
    const lessonId = await makeLesson();
    const first = await upload(lessonId, { thumbnail: true });
    await upload(lessonId);
    expect((await viewOf(lessonId)).thumbnailUrl).toBeNull(); // the new live video has none
    expect(await makeVideoLive({ videoId: first.videoId })).toEqual({ ok: true });
    expect((await viewOf(lessonId)).thumbnailUrl).toMatch(/thumbnails\//);
  });
});

describe("admin preview", () => {
  it("works for the live and a previous video, of a published or a draft lesson", async () => {
    const lessonId = await makeLesson(); // stays a draft
    const first = await upload(lessonId);
    const second = await upload(lessonId);
    for (const id of [first.videoId, second.videoId]) {
      const res = await previewVideo({ videoId: id });
      expect(res).toMatchObject({ ok: true, url: expect.stringContaining("/sample/lecture.mp4") });
    }
    await setPublished({ lessonId, published: true });
    expect(await previewVideo({ videoId: first.videoId })).toMatchObject({ ok: true });
  });

  it("refuses unknown, unfinished, expired and trashed videos", async () => {
    expect(await previewVideo({ videoId: crypto.randomUUID() })).toEqual({ ok: false, code: "not_found" });
    expect(await previewVideo({ videoId: "nope" })).toEqual({ ok: false, code: "invalid_input" });
    const lessonId = await makeLesson();
    const pending = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!pending.ok) throw new Error();
    expect(await previewVideo({ videoId: pending.videoId })).toEqual({ ok: false, code: "invalid_state" });
    const first = await upload(lessonId);
    const second = await upload(lessonId);
    const old = await videoRow(first.videoId);
    await purgeVideo({ videoId: first.videoId, replacedAtMs: old.replacedAt!.getTime() });
    expect(await previewVideo({ videoId: first.videoId })).toEqual({ ok: false, code: "file_removed" });
    await removeLesson({ lessonId });
    expect(await previewVideo({ videoId: second.videoId })).toEqual({ ok: false, code: "not_found" });
  });

  it("has its own limit per admin and never touches a learner's plays", async () => {
    const lessonId = await makeLesson();
    const { videoId } = await upload(lessonId);
    const key = `limit-test-${stamp}`;
    for (let i = 0; i < 300; i++) adminPreviewLimiter.hit(`admin:${key}`, Date.now());
    expect(await previewVideo({ videoId }, key)).toEqual({ ok: false, code: "rate_limited" });
    expect(await previewVideo({ videoId }, `${key}-other`)).toMatchObject({ ok: true });
    // a draft lesson is still invisible to a learner: preview is the only way in
    expect(await getPlayback({ lessonId, userId: null, ip: `198.51.100.${counter}-${stamp}` })).toMatchObject({
      ok: false,
      code: "not_found",
    });
  });
});

describe("reorder in one call", () => {
  async function fresh(n: number) {
    await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
    const ids: string[] = [];
    for (let i = 0; i < n; i++) ids.push(await makeLesson());
    return ids;
  }

  it("applies the new order", async () => {
    const [a, b, c] = await fresh(3);
    expect(await reorderLessons({ courseSlug: COURSE, orderedIds: [c!, a!, b!] })).toEqual({ ok: true });
    expect(await orderOf()).toEqual([c, a, b]);
  });

  it("refuses a stale order and changes nothing", async () => {
    const [a, b, c] = await fresh(3);
    const stale = [
      [a!, b!], // a lesson was added by someone else
      [a!, b!, c!, crypto.randomUUID()], // one was removed or never existed
      [a!, a!, b!], // repeated
      [a!, b!, crypto.randomUUID()], // unknown
    ];
    for (const orderedIds of stale) {
      expect(await reorderLessons({ courseSlug: COURSE, orderedIds })).toEqual({ ok: false, code: "invalid_state" });
    }
    expect(await orderOf()).toEqual([a, b, c]);
    expect(await reorderLessons({ courseSlug: COURSE, orderedIds: [] })).toEqual({ ok: false, code: "invalid_input" });
    expect(await reorderLessons({ courseSlug: COURSE, orderedIds: ["x"] })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  it("keeps Trash positions untouched, so a restore returns to the same place", async () => {
    const [a, b, c, d] = await fresh(4);
    const before = (await db.select().from(lessons).where(eq(lessons.id, b!)))[0]!.position;
    await removeLesson({ lessonId: b! });
    expect(await reorderLessons({ courseSlug: COURSE, orderedIds: [d!, c!, a!] })).toEqual({ ok: true });
    expect((await db.select().from(lessons).where(eq(lessons.id, b!)))[0]!.position).toBe(before);
    // the trashed lesson cannot be in the list (it is not visible)
    expect(await reorderLessons({ courseSlug: COURSE, orderedIds: [d!, c!, a!, b!] })).toEqual({
      ok: false,
      code: "invalid_state",
    });
    const positions = (await db.select().from(lessons).where(eq(lessons.courseSlug, COURSE))).map((l) => l.position);
    expect(new Set(positions).size).toBe(positions.length); // no two lessons share a number
  });

  it("eight simultaneous drags leave a valid order, and buttons still work after", async () => {
    const ids = await fresh(5);
    const orders = Array.from({ length: 8 }, (_, i) => [...ids].sort(() => (i % 2 ? 1 : -1) * (Math.random() - 0.5)));
    const results = await Promise.all(orders.map((orderedIds) => reorderLessons({ courseSlug: COURSE, orderedIds })));
    expect(results.every((r) => r.ok)).toBe(true);
    const final = await orderOf();
    expect([...final].sort()).toEqual([...ids].sort());
    const rows = await db.select().from(lessons).where(eq(lessons.courseSlug, COURSE));
    expect(new Set(rows.map((r) => r.position)).size).toBe(5);
    expect(orders.some((o) => JSON.stringify(o) === JSON.stringify(final))).toBe(true); // one of the drags won whole
    const first = final[0]!;
    expect(await moveLesson({ lessonId: first, direction: "down" })).toEqual({ ok: true });
    expect((await orderOf())[1]).toBe(first);
  });
});

describe("Trash facts", () => {
  it("shows video and file counts and the thumbnail of the live video", async () => {
    const lessonId = await makeLesson();
    await startResourceUpload({ lessonId, fileName: "a.pdf", contentType: "application/pdf", sizeBytes: 100 });
    await upload(lessonId);
    await upload(lessonId, { thumbnail: true });
    await removeLesson({ lessonId });
    const row = (await listTrash(COURSE)).find((t) => t.id === lessonId)!;
    expect(row).toMatchObject({ videoCount: 2, fileCount: 1 });
    expect(row.thumbnailUrl).toMatch(/thumbnails\//);
  });
});

describe("course list stats", () => {
  it("counts Trash and older videos and says the earliest erase day", async () => {
    await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
    const empty = (await getCourseAdminStats([COURSE])).get(COURSE)!;
    expect(empty).toEqual({ trashedCount: 0, olderVideoCount: 0, soonestEraseOn: null });

    const a = await makeLesson();
    const first = await upload(a);
    await upload(a); // `first` is now an older video
    const replaced = (await videoRow(first.videoId)).replacedAt!.getTime();
    let stats = (await getCourseAdminStats([COURSE])).get(COURSE)!;
    expect(stats).toMatchObject({ trashedCount: 0, olderVideoCount: 1 });
    expect(stats.soonestEraseOn).toBe(new Date(replaced + FILE_PURGE_DELAY_SEC * 1000).toISOString());

    const b = await makeLesson();
    await removeLesson({ lessonId: b });
    stats = (await getCourseAdminStats([COURSE])).get(COURSE)!;
    expect(stats).toMatchObject({ trashedCount: 1, olderVideoCount: 1 });
    // the 7-day video erase comes before the 30-day Trash erase
    expect(stats.soonestEraseOn).toBe(new Date(replaced + FILE_PURGE_DELAY_SEC * 1000).toISOString());

    // an erased older video no longer counts; a lesson in Trash takes its older videos out of the count
    await purgeVideo({ videoId: first.videoId, replacedAtMs: replaced });
    expect((await getCourseAdminStats([COURSE])).get(COURSE)!.olderVideoCount).toBe(0);
    expect((await getCourseAdminStats([])).size).toBe(0);
  });
});

describe("learners with progress", () => {
  it("counts them for Remove and for Delete permanently, as a number only", async () => {
    const lessonId = await makeLesson();
    expect((await viewOf(lessonId)).progressLearners).toBe(0);
    for (let i = 0; i < 2; i++) {
      const userId = `admin-page-${stamp}-${counter++}`;
      await db.execute(
        sql`insert into auth_user (id, name, email) values (${userId}, 'Asha', ${userId + "@phone.invalid"})`,
      );
      await db.insert(lessonProgress).values({ userId, lessonId, positionSec: 30 });
    }
    expect((await viewOf(lessonId)).progressLearners).toBe(2);
    expect((await listLessons(COURSE, { includeDraft: true })).find((l) => l.id === lessonId)!.progressLearners).toBe(
      0,
    ); // learner lists never get it
    await removeLesson({ lessonId });
    expect((await listTrash(COURSE)).find((t) => t.id === lessonId)!.progressLearners).toBe(2);
    await deleteLessonForever({ lessonId });
    expect(await db.select().from(lessonProgress).where(eq(lessonProgress.lessonId, lessonId))).toHaveLength(0);
  });
});

describe("sweep of abandoned uploads", () => {
  const age = (hours: number) => new Date(Date.now() - hours * 3_600_000);

  it("fails old unfinished uploads and queues their files, and leaves everything else alone", async () => {
    const lessonId = await makeLesson();
    const live = await upload(lessonId);
    const oldVideo = await startVideoUpload({ lessonId, sizeBytes: SIZE, thumbnail: JPG });
    const freshVideo = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    const oldFile = await startResourceUpload({
      lessonId,
      fileName: "old.pdf",
      contentType: "application/pdf",
      sizeBytes: 50,
    });
    const freshFile = await startResourceUpload({
      lessonId,
      fileName: "new.pdf",
      contentType: "application/pdf",
      sizeBytes: 50,
    });
    if (!oldVideo.ok || !freshVideo.ok || !oldFile.ok || !freshFile.ok) throw new Error("setup failed");
    await db
      .update(videos)
      .set({ createdAt: age(30) })
      .where(eq(videos.id, oldVideo.videoId));
    await db
      .update(lessonResources)
      .set({ createdAt: age(30) })
      .where(eq(lessonResources.id, oldFile.resourceId));
    enqueue.mockClear();

    await sweepAbandonedUploads();
    expect((await videoRow(oldVideo.videoId)).state).toBe("failed");
    expect((await videoRow(freshVideo.videoId)).state).toBe("uploading"); // an upload that is still in its hour
    expect((await videoRow(live.videoId)).state).toBe("ready"); // a finished video is never touched
    const files = await db.select().from(lessonResources).where(eq(lessonResources.lessonId, lessonId));
    expect(files.find((f) => f.id === oldFile.resourceId)!.state).toBe("failed");
    expect(files.find((f) => f.id === freshFile.resourceId)!.state).toBe("uploading");
    expect(enqueue).toHaveBeenCalledTimes(1);
    const payload = (enqueue.mock.calls[0] as unknown[])[1] as {
      files: { kind: string; ref?: string; key?: string }[];
    };
    expect(payload.files).toEqual(
      expect.arrayContaining([
        { kind: "video", ref: expect.stringContaining(oldVideo.videoId) },
        { kind: "resource", key: expect.stringContaining("old.pdf") },
        { kind: "resource", key: thumbnailKey(oldVideo.videoId, "jpg") },
      ]),
    );
    expect(JSON.stringify(payload)).not.toContain(freshVideo.videoId);

    enqueue.mockClear();
    await sweepAbandonedUploads(); // a second run finds nothing new
    expect(enqueue).not.toHaveBeenCalled();
    expect(ABANDONED_UPLOAD_SEC).toBe(86_400);
  });

  it("a video that finishes just before the sweep is not failed", async () => {
    const lessonId = await makeLesson();
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!start.ok) throw new Error();
    await db
      .update(videos)
      .set({ createdAt: age(30) })
      .where(eq(videos.id, start.videoId));
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 60 })).toMatchObject({ ok: true });
    await sweepAbandonedUploads();
    expect((await videoRow(start.videoId)).state).toBe("ready");
  });
});
