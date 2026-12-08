// Integration test: lessons, uploads, replace + purge, playback access and progress. Real catalog + commerce + auth
// watermark on real Postgres; the queue, analytics and Better Auth are stubbed. Run with: npm run test:int
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { enqueue, track } = vi.hoisted(() => ({ enqueue: vi.fn(async () => {}), track: vi.fn() }));
vi.mock("@/integrations/queue", () => ({ queue: { enqueue } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { video } from "@/integrations/video";
import { db } from "@/lib/db";
import { grantAccess } from "@/modules/commerce/service";
import { WATERMARK_ID_PATTERN } from "@/modules/auth/watermark";
import { COURSES } from "./courses";
import { purgeVideo } from "./jobs";
import { anonPlaybackLimiter } from "./limits";
import { lessonProgress, videos } from "./schema";
import {
  completeVideoUpload,
  createLesson,
  getPlayback,
  listLessons,
  listProgress,
  listVideoHistory,
  makeVideoLive,
  moveLesson,
  saveProgress,
  setPublished,
  startVideoUpload,
  updateLesson,
} from "./service";

const COURSE = COURSES[0]!.slug;
const stamp = Date.now();
let counter = 0;
const SIZE = 5_000_000;
const DETAILS = { description: "A short lesson used by the tests.", skills: ["Testing"] };

async function makeUser() {
  const id = `video-test-${stamp}-${counter++}`;
  await db.execute(sql`insert into auth_user (id, name, email) values (${id}, 'Asha', ${id + "@phone.invalid"})`);
  return id;
}
async function makeLesson(opts: { preview?: boolean } = {}) {
  const res = await createLesson({ courseSlug: COURSE, title: `Lesson ${stamp}-${counter++}`, ...DETAILS });
  if (!res.ok) throw new Error("createLesson failed");
  if (opts.preview) await updateLesson({ lessonId: res.lessonId, isPreview: true });
  return res.lessonId;
}
async function upload(lessonId: string, durationSec = 600) {
  const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
  if (!start.ok) throw new Error("start failed");
  const done = await completeVideoUpload({ videoId: start.videoId, durationSec });
  if (!done.ok) throw new Error(`complete failed: ${done.code}`);
  return start.videoId;
}
const view = async (lessonId: string) =>
  (await listLessons(COURSE, { includeDraft: true })).find((l) => l.id === lessonId)!;
const videoRow = async (id: string) => (await db.select().from(videos).where(eq(videos.id, id)))[0];
let ip = "";

beforeEach(() => {
  enqueue.mockClear();
  track.mockClear();
  ip = `203.0.113.${counter++ % 250}-${stamp}`;
});

describe("lessons and uploads", () => {
  it("starts as a draft with no video, then uploads and completes", async () => {
    const lessonId = await makeLesson();
    expect(await view(lessonId)).toMatchObject({ published: false, videoState: "none", durationSec: null });
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    expect(start.ok && start.uploadUrl).toMatch(/^\/api\/dev\/fake-upload\/videos\//);
    expect(await view(lessonId)).toMatchObject({ videoState: "uploading" });
    if (!start.ok) return;
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 600 })).toEqual({
      ok: true,
      fastStart: true,
    });
    expect(await view(lessonId)).toMatchObject({ videoState: "ready", durationSec: 600, fastStart: true });
  });

  it("refuses bad input", async () => {
    const lessonId = await makeLesson();
    expect(await createLesson({ courseSlug: "no-such-course", title: "x", ...DETAILS })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await createLesson({ courseSlug: COURSE, title: "  ", ...DETAILS })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await startVideoUpload({ lessonId, sizeBytes: 0 })).toEqual({ ok: false, code: "invalid_input" });
    expect(await startVideoUpload({ lessonId, sizeBytes: 2_147_483_649 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await startVideoUpload({ lessonId: crypto.randomUUID(), sizeBytes: 10 })).toEqual({
      ok: false,
      code: "not_found",
    });
    const start = await startVideoUpload({ lessonId, sizeBytes: 10 });
    if (!start.ok) throw new Error();
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 14_401 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  it("a size mismatch fails the new video and the old one stays current", async () => {
    const lessonId = await makeLesson();
    const first = await upload(lessonId);
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!start.ok) throw new Error();
    await db
      .update(videos)
      .set({ declaredSizeBytes: SIZE + 1 })
      .where(eq(videos.id, start.videoId));
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 100 })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    expect((await videoRow(start.videoId))?.state).toBe("failed");
    expect((await videoRow(first))?.replacedAt).toBeNull();
    expect(await view(lessonId)).toMatchObject({ videoState: "ready", durationSec: 600 });
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("a missing file fails the video; completing twice is refused", async () => {
    const lessonId = await makeLesson();
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!start.ok) throw new Error();
    const row = await videoRow(start.videoId);
    await video.remove(row!.providerRef);
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 100 })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    expect(await completeVideoUpload({ videoId: start.videoId, durationSec: 100 })).toEqual({
      ok: false,
      code: "invalid_state",
    });
  });

  it("publish needs a ready video; unpublish is always allowed", async () => {
    const lessonId = await makeLesson();
    expect(await setPublished({ lessonId, published: true })).toEqual({ ok: false, code: "no_video" });
    await upload(lessonId);
    expect(await setPublished({ lessonId, published: true })).toEqual({ ok: true });
    expect((await view(lessonId)).published).toBe(true);
    expect(await setPublished({ lessonId, published: false })).toEqual({ ok: true });
    expect((await view(lessonId)).published).toBe(false);
    expect(await setPublished({ lessonId: crypto.randomUUID(), published: true })).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("listLessons hides drafts unless asked", async () => {
    const lessonId = await makeLesson();
    expect((await listLessons(COURSE)).some((l) => l.id === lessonId)).toBe(false);
    expect((await listLessons(COURSE, { includeDraft: true })).some((l) => l.id === lessonId)).toBe(true);
  });

  it("moves lessons and keeps positions 1..n with no gaps or ties", async () => {
    const [a, b, c] = [await makeLesson(), await makeLesson(), await makeLesson()];
    expect(await moveLesson({ lessonId: c!, direction: "up" })).toEqual({ ok: true });
    const order = (await listLessons(COURSE, { includeDraft: true })).map((l) => l.id);
    expect(order.indexOf(c!)).toBeLessThan(order.indexOf(b!));
    expect(order.indexOf(b!)).toBeGreaterThan(order.indexOf(a!));
    await moveLesson({ lessonId: order[0]!, direction: "up" }); // past the top: no-op
    const positions = (await listLessons(COURSE, { includeDraft: true })).map((l) => l.position);
    expect(positions).toEqual(positions.map((_, i) => i + 1));
  });
});

const WEEK_SEC = 7 * 24 * 60 * 60;
const purgeKey = (id: string, ms: number) => `purge:${id}:${ms}`;

describe("replace and purge", () => {
  it("marks the old video replaced, queues one 7-day purge for that replacement, and the purge keeps the row as Expired", async () => {
    const lessonId = await makeLesson();
    const oldId = await upload(lessonId);
    const newId = await upload(lessonId, 300);
    const old = await videoRow(oldId);
    expect(old?.replacedAt).not.toBeNull();
    expect((await videoRow(newId))?.replacedAt).toBeNull();
    const ms = old!.replacedAt!.getTime();
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledWith(
      "video.purge",
      { videoId: oldId, replacedAtMs: ms },
      { delaySec: WEEK_SEC, singletonKey: purgeKey(oldId, ms) },
    );
    expect(await view(lessonId)).toMatchObject({ durationSec: 300 });

    const remove = vi.spyOn(video, "remove");
    await purgeVideo({ videoId: oldId, replacedAtMs: ms });
    expect((await videoRow(oldId))?.purgedAt).not.toBeNull(); // the row stays: history shows "Expired"
    expect(remove).toHaveBeenCalledTimes(1);
    await expect(purgeVideo({ videoId: oldId, replacedAtMs: ms })).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledTimes(1);
    remove.mockRestore();
  });

  it("never purges the live video, and drops a bad or old-shaped payload", async () => {
    const lessonId = await makeLesson();
    const liveId = await upload(lessonId);
    const remove = vi.spyOn(video, "remove");
    await purgeVideo({ videoId: liveId, replacedAtMs: Date.now() });
    expect((await videoRow(liveId))?.purgedAt).toBeNull();
    await expect(purgeVideo({ videoId: "nope" })).resolves.toBeUndefined();
    await expect(purgeVideo({ videoId: liveId })).resolves.toBeUndefined(); // payload without replacedAtMs
    expect(remove).not.toHaveBeenCalled();
    remove.mockRestore();
  });

  it("a purge queued for an earlier replacement does nothing (the timestamp no longer matches)", async () => {
    const lessonId = await makeLesson();
    const a = await upload(lessonId);
    await upload(lessonId); // A replaced at t0
    const t0 = (await videoRow(a))!.replacedAt!.getTime();
    expect(await makeVideoLive({ videoId: a })).toEqual({ ok: true }); // swap back
    await upload(lessonId); // replaces A again at t1
    const aRow = await videoRow(a);
    expect(aRow!.replacedAt!.getTime()).not.toBe(t0);
    const remove = vi.spyOn(video, "remove");
    await purgeVideo({ videoId: a, replacedAtMs: t0 }); // the day-0 job fires
    expect(remove).not.toHaveBeenCalled();
    expect((await videoRow(a))?.purgedAt).toBeNull();
    await purgeVideo({ videoId: a, replacedAtMs: aRow!.replacedAt!.getTime() }); // the job of the latest replacement
    expect(remove).toHaveBeenCalledTimes(1);
    expect((await videoRow(a))?.purgedAt).not.toBeNull();
    remove.mockRestore();
  });

  it("two completions at once leave exactly one current video", async () => {
    const lessonId = await makeLesson();
    await upload(lessonId);
    const a = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    const b = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!a.ok || !b.ok) throw new Error();
    const results = await Promise.all([
      completeVideoUpload({ videoId: a.videoId, durationSec: 100 }),
      completeVideoUpload({ videoId: b.videoId, durationSec: 200 }),
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
    const all = await db.select().from(videos).where(eq(videos.lessonId, lessonId));
    const live = all.filter((v) => v.state === "ready" && v.replacedAt === null);
    expect(live).toHaveLength(1);
    const lessonView = await view(lessonId);
    expect(lessonView.durationSec).toBe(live[0]!.durationSec);
  });
});

describe("playback access", () => {
  async function publishedLesson(opts: { preview?: boolean } = {}) {
    const lessonId = await makeLesson(opts);
    await upload(lessonId);
    await setPublished({ lessonId, published: true });
    return lessonId;
  }

  it("lets an anonymous visitor watch a preview, with no watermark, and tracks preview_played once", async () => {
    const lessonId = await publishedLesson({ preview: true });
    const res = await getPlayback({ lessonId, userId: null, ip });
    expect(res).toMatchObject({ ok: true, resumeSec: 0, watermarkId: null });
    expect(res.ok && res.url).toMatch(/^\/sample\/lecture\.mp4\?exp=\d+$/);
    // Who it is (the visitor cookie, D112) is resolved before the event goes out.
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));
    expect(track).toHaveBeenCalledWith(expect.not.objectContaining({ userId: expect.anything() }), "preview_played", {
      courseId: COURSE,
    });
  });

  it("returns every access code", async () => {
    const paid = await publishedLesson();
    const user = await makeUser();
    expect(await getPlayback({ lessonId: paid, userId: null, ip })).toEqual({ ok: false, code: "login_required" });
    expect(await getPlayback({ lessonId: paid, userId: user, ip })).toEqual({ ok: false, code: "not_entitled" });
    await grantAccess({ userId: user, courseSlug: COURSE, grantedBy: user });
    const ok = await getPlayback({ lessonId: paid, userId: user, ip });
    expect(ok.ok && ok.watermarkId).toMatch(WATERMARK_ID_PATTERN);

    const draft = await makeLesson();
    await upload(draft);
    expect(await getPlayback({ lessonId: draft, userId: user, ip })).toEqual({ ok: false, code: "not_found" });
    const noVideo = await makeLesson();
    await db.execute(sql`update lessons set published_at = now() where id = ${noVideo}`);
    expect(await getPlayback({ lessonId: noVideo, userId: user, ip })).toEqual({ ok: false, code: "unavailable" });
    expect(await getPlayback({ lessonId: crypto.randomUUID(), userId: user, ip })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await getPlayback({ lessonId: "junk", userId: user, ip })).toEqual({ ok: false, code: "not_found" });
  });

  it("gives the same watermark id on every playback", async () => {
    const lessonId = await publishedLesson({ preview: true });
    const user = await makeUser();
    const a = await getPlayback({ lessonId, userId: user, ip });
    const b = await getPlayback({ lessonId, userId: user, ip });
    expect(a.ok && b.ok && a.watermarkId).toBe(a.ok && b.ok && b.watermarkId);
  });

  it("rate-limits anonymous previews per IP", async () => {
    const lessonId = await publishedLesson({ preview: true });
    anonPlaybackLimiter.hit(`ip:${ip}`, Date.now()); // 1 used
    for (let i = 0; i < 29; i++) expect((await getPlayback({ lessonId, userId: null, ip })).ok).toBe(true);
    const res = await getPlayback({ lessonId, userId: null, ip });
    expect(res).toMatchObject({ ok: false, code: "rate_limited" });
  });
});

describe("progress", () => {
  async function entitledSetup(durationSec = 100) {
    const lessonId = await makeLesson();
    await upload(lessonId, durationSec);
    await setPublished({ lessonId, published: true });
    const user = await makeUser();
    await grantAccess({ userId: user, courseSlug: COURSE, grantedBy: user });
    return { lessonId, user };
  }

  it("saves a position, resumes from it, and clamps to the video length", async () => {
    const { lessonId, user } = await entitledSetup();
    expect(await saveProgress({ userId: user, lessonId, positionSec: 40 })).toEqual({ ok: true });
    expect((await listProgress(user, COURSE)).get(lessonId)).toEqual({ positionSec: 40, completed: false });
    const play = await getPlayback({ lessonId, userId: user, ip });
    expect(play.ok && play.resumeSec).toBe(40);
    await saveProgress({ userId: user, lessonId, positionSec: 5000 });
    expect((await listProgress(user, COURSE)).get(lessonId)?.positionSec).toBe(100);
    const near = await getPlayback({ lessonId, userId: user, ip });
    expect(near.ok && near.resumeSec).toBe(0); // within 5 s of the end
  });

  it("only writes the caller's own row", async () => {
    const { lessonId, user } = await entitledSetup();
    const other = await makeUser();
    await saveProgress({ userId: user, lessonId, positionSec: 10 });
    const rows = await db.select().from(lessonProgress).where(eq(lessonProgress.lessonId, lessonId));
    expect(rows.map((r) => r.userId)).toEqual([user]);
    expect(await saveProgress({ userId: other, lessonId, positionSec: 10 })).toEqual({
      ok: false,
      code: "not_entitled",
    });
  });

  it("completes once at 90%, never un-completes, and fires lesson_completed once", async () => {
    const { lessonId, user } = await entitledSetup();
    await saveProgress({ userId: user, lessonId, positionSec: 50 });
    expect(track).not.toHaveBeenCalled();
    await saveProgress({ userId: user, lessonId, positionSec: 92 });
    await saveProgress({ userId: user, lessonId, positionSec: 95 });
    await saveProgress({ userId: user, lessonId, positionSec: 10 });
    expect((await listProgress(user, COURSE)).get(lessonId)).toEqual({ positionSec: 10, completed: true });
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));
    // Sent under the learner's hashed analytics id, never the raw user id (D112).
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({ userId: expect.stringMatching(/^[a-f0-9]{32}$/) }),
      "lesson_completed",
      { courseId: COURSE, lessonId },
    );
    expect(track.mock.calls[0]![0]).not.toMatchObject({ userId: user });
  });

  it("refuses progress for a lesson the learner cannot access", async () => {
    const lessonId = await makeLesson();
    await upload(lessonId);
    const user = await makeUser();
    expect(await saveProgress({ userId: user, lessonId, positionSec: 1 })).toEqual({ ok: false, code: "not_found" });
    expect(await saveProgress({ userId: user, lessonId: "junk", positionSec: 1 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
  });

  it("limits saves to 10 a minute per learner", async () => {
    const { lessonId, user } = await entitledSetup();
    for (let i = 0; i < 10; i++) expect((await saveProgress({ userId: user, lessonId, positionSec: i })).ok).toBe(true);
    expect(await saveProgress({ userId: user, lessonId, positionSec: 11 })).toMatchObject({
      ok: false,
      code: "rate_limited",
    });
  });
});

describe("video history and make live", () => {
  it("lists newest first with live / previous (restorable 7 days) / expired labels", async () => {
    const lessonId = await makeLesson();
    const v1 = await upload(lessonId, 100);
    const v2 = await upload(lessonId, 200);
    const v3 = await upload(lessonId, 300);
    const r1 = (await videoRow(v1))!;
    await purgeVideo({ videoId: v1, replacedAtMs: r1.replacedAt!.getTime() });
    const res = await listVideoHistory({ lessonId });
    if (!res.ok) throw new Error();
    expect(res.versions.map((v) => [v.id, v.status])).toEqual([
      [v3, "live"],
      [v2, "previous"],
      [v1, "expired"],
    ]);
    const prev = res.versions[1]!;
    expect(prev.restorableUntil).toBe(
      new Date((await videoRow(v2))!.replacedAt!.getTime() + WEEK_SEC * 1000).toISOString(),
    );
    expect(res.versions[0]!.restorableUntil).toBeNull();
    expect(res.versions[2]!.restorableUntil).toBeNull();
    expect(res.versions[1]).toMatchObject({ durationSec: 200, sizeBytes: SIZE });
    expect(await listVideoHistory({ lessonId: "x" })).toEqual({ ok: false, code: "invalid_input" });
  });

  it("swaps live and previous, queues a fresh purge for the one that left, and nothing is lost", async () => {
    const lessonId = await makeLesson();
    const v1 = await upload(lessonId, 100);
    const v2 = await upload(lessonId, 200);
    enqueue.mockClear();
    expect(await makeVideoLive({ videoId: v1 })).toEqual({ ok: true });
    expect(await view(lessonId)).toMatchObject({ durationSec: 100 });
    const r1 = (await videoRow(v1))!;
    const r2 = (await videoRow(v2))!;
    expect(r1.replacedAt).toBeNull();
    expect(r2.replacedAt).not.toBeNull();
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledWith(
      "video.purge",
      { videoId: v2, replacedAtMs: r2.replacedAt!.getTime() },
      { delaySec: WEEK_SEC, singletonKey: purgeKey(v2, r2.replacedAt!.getTime()) },
    );
    expect(await makeVideoLive({ videoId: v2 })).toEqual({ ok: true }); // and back again
    expect(await view(lessonId)).toMatchObject({ durationSec: 200 });
  });

  it("refuses the live video, an expired one, an unfinished one and an unknown one", async () => {
    const lessonId = await makeLesson();
    const v1 = await upload(lessonId);
    const v2 = await upload(lessonId);
    expect(await makeVideoLive({ videoId: v2 })).toEqual({ ok: false, code: "invalid_state" });
    await purgeVideo({ videoId: v1, replacedAtMs: (await videoRow(v1))!.replacedAt!.getTime() });
    expect(await makeVideoLive({ videoId: v1 })).toEqual({ ok: false, code: "file_removed" });
    const start = await startVideoUpload({ lessonId, sizeBytes: SIZE });
    if (!start.ok) throw new Error();
    expect(await makeVideoLive({ videoId: start.videoId })).toEqual({ ok: false, code: "invalid_state" });
    expect(await makeVideoLive({ videoId: crypto.randomUUID() })).toEqual({ ok: false, code: "not_found" });
    expect(await makeVideoLive({ videoId: "nope" })).toEqual({ ok: false, code: "invalid_input" });
    expect(await view(lessonId)).toMatchObject({ videoState: "ready" });
  });

  it("8 swaps at once leave exactly one live video and one winner", async () => {
    const lessonId = await makeLesson();
    const v1 = await upload(lessonId);
    await upload(lessonId);
    const results = await Promise.all(Array.from({ length: 8 }, () => makeVideoLive({ videoId: v1 })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const res = await listVideoHistory({ lessonId });
    if (!res.ok) throw new Error();
    expect(res.versions.filter((v) => v.status === "live").map((v) => v.id)).toEqual([v1]);
  });

  it("a purge racing a swap never deletes a video that became live", async () => {
    for (let i = 0; i < 4; i++) {
      const lessonId = await makeLesson();
      const v1 = await upload(lessonId);
      await upload(lessonId);
      const ms = (await videoRow(v1))!.replacedAt!.getTime();
      const [swap] = await Promise.all([makeVideoLive({ videoId: v1 }), purgeVideo({ videoId: v1, replacedAtMs: ms })]);
      const row = (await videoRow(v1))!;
      if (swap.ok)
        expect(row.purgedAt).toBeNull(); // swapped first: the purge saw a new timestamp or the live video
      else expect(row.purgedAt).not.toBeNull(); // purged first: the swap was refused
    }
  });
});
