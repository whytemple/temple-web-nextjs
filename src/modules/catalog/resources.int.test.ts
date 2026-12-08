// Integration test: resource files on lessons (docs/specs/course-content.md, section 4): upload flow, limits, rename,
// delete, listing, and the learner's download access. Real catalog + commerce on real Postgres; the queue and
// analytics are stubbed, storage and video are the fakes. Run with: npm run test:int
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { enqueue, track } = vi.hoisted(() => ({ enqueue: vi.fn(async () => {}), track: vi.fn() }));
vi.mock("@/integrations/queue", () => ({ queue: { enqueue } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/auth/auth", () => ({ auth: {} }));

import { storage } from "@/integrations/storage";
import { db } from "@/lib/db";
import { grantAccess } from "@/modules/commerce/service";
import { COURSES } from "./courses";
import { FILES_PURGE_JOB } from "./jobs";
import { FILE_PURGE_DELAY_SEC } from "./limits";
import { lessonResources, lessons } from "./schema";
import {
  completeResourceUpload,
  completeVideoUpload,
  createLesson,
  deleteLessonForever,
  deleteResource,
  getResourceDownload,
  listCourseResources,
  listCourseResourcesForLearners,
  removeLesson,
  renameResource,
  restoreLesson,
  setPublished,
  startResourceUpload,
  startVideoUpload,
} from "./service";

const COURSE = COURSES[3]!.slug; // its own course, emptied below
const stamp = Date.now();
let counter = 0;
const DETAILS = { description: "A short lesson used by the tests.", skills: ["Testing"] };
const PDF = { fileName: "notes.pdf", contentType: "application/pdf", sizeBytes: 1234 };

async function makeUser() {
  const id = `res-test-${stamp}-${counter++}`;
  await db.execute(sql`insert into auth_user (id, name, email) values (${id}, 'Asha', ${id + "@phone.invalid"})`);
  return id;
}
async function makeLesson(opts: { preview?: boolean; published?: boolean } = {}) {
  const res = await createLesson({
    courseSlug: COURSE,
    title: `Lesson ${stamp}-${counter++}`,
    ...DETAILS,
    isPreview: opts.preview,
  });
  if (!res.ok) throw new Error(`createLesson failed: ${res.code}`);
  if (opts.published !== false) {
    const start = await startVideoUpload({ lessonId: res.lessonId, sizeBytes: 1_000_000 });
    if (!start.ok) throw new Error("start failed");
    await completeVideoUpload({ videoId: start.videoId, durationSec: 600 });
    await setPublished({ lessonId: res.lessonId, published: true });
  }
  return res.lessonId;
}
async function startOnly(lessonId: string, over: Partial<typeof PDF> & { title?: string } = {}) {
  const res = await startResourceUpload({ lessonId, ...PDF, ...over });
  if (!res.ok) throw new Error(`start failed: ${res.code}`);
  return res;
}
async function addResource(lessonId: string, over: Partial<typeof PDF> & { title?: string } = {}) {
  const started = await startOnly(lessonId, over);
  const done = await completeResourceUpload({ resourceId: started.resourceId });
  if (!done.ok) throw new Error(`complete failed: ${done.code}`);
  return started.resourceId;
}
const adminList = async () => listCourseResources(COURSE);
const learnerList = async () => listCourseResourcesForLearners(COURSE);

beforeAll(async () => {
  await db.delete(lessons).where(eq(lessons.courseSlug, COURSE));
});
beforeEach(() => {
  enqueue.mockClear();
  track.mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe("starting an upload", () => {
  it("refuses files that are not allowed, too big or malformed, and unknown or trashed lessons", async () => {
    const lessonId = await makeLesson({ published: false });
    const refused = (over: object) => startResourceUpload({ lessonId, ...PDF, ...over });
    expect(await refused({ fileName: "page.html", contentType: "text/html" })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(await refused({ fileName: "logo.svg", contentType: "image/svg+xml" })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(await refused({ fileName: "tool.exe", contentType: "" })).toEqual({
      ok: false,
      code: "file_type_not_allowed",
    });
    expect(await refused({ contentType: "image/png" })).toEqual({ ok: false, code: "file_type_not_allowed" }); // .pdf declared as png
    expect(await refused({ sizeBytes: 50 * 1024 * 1024 + 1 })).toEqual({ ok: false, code: "file_too_large" });
    expect(await refused({ sizeBytes: 0 })).toEqual({ ok: false, code: "invalid_input" });
    expect(await refused({ sizeBytes: 1.5 })).toEqual({ ok: false, code: "invalid_input" });
    expect(await refused({ title: "x".repeat(81) })).toEqual({ ok: false, code: "invalid_input" });
    expect(await refused({ lessonId: "nope" })).toEqual({ ok: false, code: "invalid_input" });
    expect(await refused({ lessonId: crypto.randomUUID() })).toEqual({ ok: false, code: "not_found" });
    await removeLesson({ lessonId });
    expect(await refused({})).toEqual({ ok: false, code: "not_found" });
    expect((await adminList()).filter((r) => r.lessonId === lessonId)).toHaveLength(0); // nothing was recorded
  });

  it("returns an upload link for the right key and type, records the resource as uploading, and cleans the file name", async () => {
    const lessonId = await makeLesson({ published: false });
    const res = await startResourceUpload({
      lessonId,
      fileName: "../../My Notes (v2).pdf",
      contentType: "",
      sizeBytes: 500,
    });
    if (!res.ok) throw new Error();
    expect(res.fileName).toBe("My Notes _v2_.pdf");
    expect(res.contentType).toBe("application/pdf"); // the browser must send this exact type
    expect(res.uploadUrl).toBe(`/api/dev/fake-resource/resources/${res.resourceId}/My Notes _v2_.pdf`);
    const row = (await adminList()).find((r) => r.id === res.resourceId)!;
    expect(row).toMatchObject({ state: "uploading", sizeBytes: null, title: "My Notes v2", lessonId });
  });

  it("allows 10 resources per lesson, does not count failed ones, and two uploads started together cannot both pass the limit", async () => {
    const lessonId = await makeLesson({ published: false });
    for (let i = 0; i < 6; i++) await startOnly(lessonId, { fileName: `f${i}.pdf` });
    // eight at once with four places left: exactly four win (without the lock on the lesson, more would slip through)
    const many = await Promise.all(
      Array.from({ length: 8 }, (_, i) => startResourceUpload({ lessonId, ...PDF, fileName: `race-${i}.pdf` })),
    );
    expect(many.filter((r) => r.ok)).toHaveLength(4);
    expect(many.filter((r) => !r.ok).every((r) => !r.ok && r.code === "too_many_resources")).toBe(true);
    expect((await adminList()).filter((r) => r.lessonId === lessonId)).toHaveLength(10);
    expect(await startResourceUpload({ lessonId, ...PDF, fileName: "eleventh.pdf" })).toEqual({
      ok: false,
      code: "too_many_resources",
    });

    // a failed upload frees its place
    const winner = many.find((r) => r.ok)!;
    if (!winner.ok) throw new Error();
    vi.spyOn(storage, "head").mockResolvedValueOnce(null);
    expect(await completeResourceUpload({ resourceId: winner.resourceId })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    expect(await startResourceUpload({ lessonId, ...PDF, fileName: "after-failure.pdf" })).toMatchObject({ ok: true });
  });

  it("numbers resources in upload order, and a new one goes after the highest even if an earlier one was deleted", async () => {
    const lessonId = await makeLesson({ published: false });
    const [a, b, c] = [await addResource(lessonId), await addResource(lessonId), await addResource(lessonId)];
    await deleteResource({ resourceId: b });
    const d = await addResource(lessonId);
    const positions = Object.fromEntries((await adminList()).map((r) => [r.id, r.position]));
    expect(positions[a]).toBeLessThan(positions[c]!);
    expect(positions[d]).toBeGreaterThan(positions[c]!);
  });
});

describe("completing an upload", () => {
  it("makes the resource ready with the stored size; a second 'complete' is invalid_state; the view never carries a storage key", async () => {
    const lessonId = await makeLesson({ published: false });
    const started = await startOnly(lessonId);
    expect(await completeResourceUpload({ resourceId: started.resourceId })).toEqual({ ok: true });
    const view = (await adminList()).find((r) => r.id === started.resourceId)!;
    expect(view).toMatchObject({ state: "ready", sizeBytes: PDF.sizeBytes });
    expect(Object.keys(view)).not.toContain("storageKey");
    expect(await completeResourceUpload({ resourceId: started.resourceId })).toEqual({
      ok: false,
      code: "invalid_state",
    });
    expect(await completeResourceUpload({ resourceId: crypto.randomUUID() })).toEqual({ ok: false, code: "not_found" });
    expect(await completeResourceUpload({ resourceId: "nope" })).toEqual({ ok: false, code: "invalid_input" });
  });

  it("marks a missing or wrong-sized file as failed", async () => {
    const lessonId = await makeLesson({ published: false });
    const missing = await startOnly(lessonId, { fileName: "missing.pdf" });
    vi.spyOn(storage, "head").mockResolvedValueOnce(null);
    expect(await completeResourceUpload({ resourceId: missing.resourceId })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    const wrong = await startOnly(lessonId, { fileName: "wrong.pdf" });
    vi.spyOn(storage, "head").mockResolvedValueOnce({ sizeBytes: PDF.sizeBytes + 1 });
    expect(await completeResourceUpload({ resourceId: wrong.resourceId })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    const states = Object.fromEntries((await adminList()).map((r) => [r.id, r.state]));
    expect(states[missing.resourceId]).toBe("failed");
    expect(states[wrong.resourceId]).toBe("failed");
  });

  it("a storage hiccup leaves it uploading so 'complete' can be pressed again", async () => {
    const lessonId = await makeLesson({ published: false });
    const started = await startOnly(lessonId);
    vi.spyOn(storage, "head").mockRejectedValueOnce(new Error("storage down"));
    expect(await completeResourceUpload({ resourceId: started.resourceId })).toEqual({
      ok: false,
      code: "upload_failed",
    });
    expect((await adminList()).find((r) => r.id === started.resourceId)!.state).toBe("uploading");
    expect(await completeResourceUpload({ resourceId: started.resourceId })).toEqual({ ok: true });
  });
});

describe("rename and delete", () => {
  it("renames with a trimmed title and refuses an empty or long one", async () => {
    const lessonId = await makeLesson({ published: false });
    const id = await addResource(lessonId);
    expect(await renameResource({ resourceId: id, title: "  Interview checklist  " })).toEqual({ ok: true });
    expect((await adminList()).find((r) => r.id === id)!.title).toBe("Interview checklist");
    expect(await renameResource({ resourceId: id, title: "   " })).toEqual({ ok: false, code: "invalid_input" });
    expect(await renameResource({ resourceId: id, title: "x".repeat(81) })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(await renameResource({ resourceId: crypto.randomUUID(), title: "x" })).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("delete removes it for learners at once and queues its file for erasure after 7 days; twice is not_found", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId);
    const key = `resources/${id}/notes.pdf`;
    expect((await learnerList()).map((r) => r.id)).toContain(id);
    enqueue.mockClear();
    expect(await deleteResource({ resourceId: id })).toEqual({ ok: true });
    expect((await learnerList()).map((r) => r.id)).not.toContain(id);
    expect((await adminList()).map((r) => r.id)).not.toContain(id);
    expect(enqueue).toHaveBeenCalledWith(
      FILES_PURGE_JOB,
      { files: [{ kind: "resource", key }] },
      { delaySec: FILE_PURGE_DELAY_SEC },
    );
    expect(await deleteResource({ resourceId: id })).toEqual({ ok: false, code: "not_found" });
  });

  it("a queue outage does not undo the delete", async () => {
    const lessonId = await makeLesson({ published: false });
    const id = await addResource(lessonId);
    enqueue.mockRejectedValueOnce(new Error("queue down"));
    expect(await deleteResource({ resourceId: id })).toEqual({ ok: true });
    expect((await adminList()).map((r) => r.id)).not.toContain(id);
  });

  it("a lesson in Trash keeps its resources untouched but nobody can change them; a restore brings them back", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId);
    await removeLesson({ lessonId });
    expect((await adminList()).map((r) => r.id)).not.toContain(id);
    expect((await learnerList()).map((r) => r.id)).not.toContain(id);
    expect(await renameResource({ resourceId: id, title: "x" })).toEqual({ ok: false, code: "not_found" });
    expect(await deleteResource({ resourceId: id })).toEqual({ ok: false, code: "not_found" });
    expect(await completeResourceUpload({ resourceId: id })).toEqual({ ok: false, code: "not_found" });
    expect(await db.select().from(lessonResources).where(eq(lessonResources.id, id))).toHaveLength(1);
    await restoreLesson({ lessonId });
    expect((await learnerList()).map((r) => r.id)).toContain(id);
  });

  it("erasing a lesson forever queues its resource files together with its video", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId);
    await removeLesson({ lessonId });
    enqueue.mockClear();
    expect(await deleteLessonForever({ lessonId })).toEqual({ ok: true });
    expect(await db.select().from(lessonResources).where(eq(lessonResources.id, id))).toHaveLength(0);
    const [, payload] = enqueue.mock.calls[0] as unknown as [string, { files: { kind: string; key?: string }[] }];
    expect(payload.files).toEqual(expect.arrayContaining([{ kind: "resource", key: `resources/${id}/notes.pdf` }]));
    expect(payload.files.some((f) => f.kind === "video")).toBe(true);
  });
});

describe("listing for learners", () => {
  it("shows only ready files of published lessons", async () => {
    const draft = await makeLesson({ published: false });
    const live = await makeLesson();
    const inDraft = await addResource(draft);
    const ready = await addResource(live);
    const uploading = (await startOnly(live, { fileName: "pending.pdf" })).resourceId;
    const ids = (await learnerList()).map((r) => r.id);
    expect(ids).toContain(ready);
    expect(ids).not.toContain(inDraft);
    expect(ids).not.toContain(uploading);
    const adminIds = (await adminList()).map((r) => r.id);
    expect(adminIds).toEqual(expect.arrayContaining([inDraft, ready, uploading])); // the admin sees every state
  });
});

describe("downloading", () => {
  it("a paid lesson: anonymous needs a login, a learner without access is refused, an entitled learner gets a link", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId, { fileName: "Interview checklist.pdf" });
    const nobody = await makeUser();
    const learner = await makeUser();
    await grantAccess({ userId: learner, courseSlug: COURSE, grantedBy: learner });

    expect(await getResourceDownload({ resourceId: id, userId: null })).toEqual({ ok: false, code: "login_required" });
    expect(await getResourceDownload({ resourceId: id, userId: nobody })).toEqual({ ok: false, code: "not_entitled" });
    const ok = await getResourceDownload({ resourceId: id, userId: learner });
    if (!ok.ok) throw new Error(ok.code);
    expect(ok.fileName).toBe("Interview checklist.pdf");
    const url = new URL(ok.url, "http://localhost");
    expect(decodeURIComponent(url.pathname)).toBe(`/api/dev/fake-resource/resources/${id}/Interview checklist.pdf`);
    expect(Number(url.searchParams.get("exp"))).toBeGreaterThan(Date.now() + 290_000); // about 5 minutes
    expect(Number(url.searchParams.get("exp"))).toBeLessThanOrEqual(Date.now() + 300_000);
  });

  it("a free preview lesson still needs a login, but not a purchase", async () => {
    const lessonId = await makeLesson({ preview: true });
    const id = await addResource(lessonId);
    const learner = await makeUser(); // logged in, no entitlement
    expect(await getResourceDownload({ resourceId: id, userId: null })).toEqual({ ok: false, code: "login_required" });
    expect(await getResourceDownload({ resourceId: id, userId: learner })).toMatchObject({ ok: true });
  });

  it("is not found when the lesson is a draft or in Trash, the file is not ready, or the id is unknown", async () => {
    const learner = await makeUser();
    await grantAccess({ userId: learner, courseSlug: COURSE, grantedBy: learner });
    const draft = await makeLesson({ published: false });
    const inDraft = await addResource(draft);
    expect(await getResourceDownload({ resourceId: inDraft, userId: learner })).toEqual({
      ok: false,
      code: "not_found",
    });

    const live = await makeLesson();
    const pending = (await startOnly(live)).resourceId;
    expect(await getResourceDownload({ resourceId: pending, userId: learner })).toEqual({
      ok: false,
      code: "not_found",
    });

    const gone = await makeLesson();
    const inTrash = await addResource(gone);
    await removeLesson({ lessonId: gone });
    expect(await getResourceDownload({ resourceId: inTrash, userId: learner })).toEqual({
      ok: false,
      code: "not_found",
    });

    expect(await getResourceDownload({ resourceId: crypto.randomUUID(), userId: learner })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await getResourceDownload({ resourceId: "nope", userId: learner })).toEqual({
      ok: false,
      code: "not_found",
    });
    // not found comes before asking anyone to log in
    expect(await getResourceDownload({ resourceId: inDraft, userId: null })).toEqual({ ok: false, code: "not_found" });
  });

  it("sends resource_downloaded with ids only, once per link, and nothing for a refused request", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId);
    const learner = await makeUser();
    await grantAccess({ userId: learner, courseSlug: COURSE, grantedBy: learner });
    await getResourceDownload({ resourceId: id, userId: null });
    expect(track).not.toHaveBeenCalled();
    await getResourceDownload({ resourceId: id, userId: learner });
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({ userId: expect.stringMatching(/^[a-f0-9]{32}$/) }),
      "resource_downloaded",
      { courseId: COURSE, lessonId },
    );
  });

  it("limits a learner to 60 links an hour", async () => {
    const lessonId = await makeLesson();
    const id = await addResource(lessonId);
    const learner = await makeUser();
    await grantAccess({ userId: learner, courseSlug: COURSE, grantedBy: learner });
    for (let i = 0; i < 60; i++)
      expect(await getResourceDownload({ resourceId: id, userId: learner })).toMatchObject({ ok: true });
    const refused = await getResourceDownload({ resourceId: id, userId: learner });
    expect(refused).toMatchObject({ ok: false, code: "rate_limited" });
    expect(refused.ok === false && refused.retryAfterSec).toBeGreaterThan(0);
    // another learner is not affected
    const other = await makeUser();
    await grantAccess({ userId: other, courseSlug: COURSE, grantedBy: other });
    expect(await getResourceDownload({ resourceId: id, userId: other })).toMatchObject({ ok: true });
  });
});
