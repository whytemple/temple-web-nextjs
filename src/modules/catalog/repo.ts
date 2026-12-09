// PRIVATE to modules/catalog: database access only. Rules live in rules.ts / lessons.ts / playback.ts. The few
// multi-step writes that must be atomic (create, move, promote a video) are here as single transactions.
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseContent, courses, lessonProgress, lessonResources, lessons, videos } from "./schema";
import { checkPublishable, leavesCourseWithoutLiveLesson } from "./course-rules";
import { assignPositions, isSameLessonSet, reorder } from "./rules";
import { thumbnailKey } from "./thumbnail-rules";

export type LessonRow = typeof lessons.$inferSelect;
export type VideoRow = typeof videos.$inferSelect;
export type ResourceRow = typeof lessonResources.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Serialises writers for one course, so two admins cannot give two lessons the same position. */
const lockCourse = (tx: Tx, courseSlug: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${courseSlug}))`);

export async function getLesson(lessonId: string): Promise<LessonRow | undefined> {
  const [row] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
  return row;
}

export async function getVideo(videoId: string): Promise<VideoRow | undefined> {
  const [row] = await db.select().from(videos).where(eq(videos.id, videoId));
  return row;
}

/** The lesson's current (live) video, if it has one. */
export async function getCurrentVideo(lesson: Pick<LessonRow, "currentVideoId">): Promise<VideoRow | undefined> {
  return lesson.currentVideoId ? getVideo(lesson.currentVideoId) : undefined;
}

/** Visible lessons only (never the ones in Trash), in order. Every learner-facing and admin list goes through here. */
export async function listLessonRows(courseSlug: string, includeDraft: boolean): Promise<LessonRow[]> {
  return db
    .select()
    .from(lessons)
    .where(
      and(
        eq(lessons.courseSlug, courseSlug),
        isNull(lessons.deletedAt),
        includeDraft ? undefined : sql`${lessons.publishedAt} is not null`,
      ),
    )
    .orderBy(asc(lessons.position), asc(lessons.id));
}

/** Lessons in Trash, most recently removed first. */
export async function listTrashedRows(courseSlug: string): Promise<LessonRow[]> {
  return db
    .select()
    .from(lessons)
    .where(and(eq(lessons.courseSlug, courseSlug), isNotNull(lessons.deletedAt)))
    .orderBy(desc(lessons.deletedAt), asc(lessons.id));
}

/** Every skill used on a visible lesson anywhere (the suggestion vocabulary), alphabetical. */
export async function listSkillsInUse(): Promise<string[]> {
  const res = await db.execute<{ skill: string }>(
    sql`select distinct unnest(skills) as skill from lessons where deleted_at is null order by skill`,
  );
  return res.rows.map((r) => r.skill);
}

/** Every video of these lessons, newest first (to show the state of an upload that is not live yet). */
export async function listVideosForLessons(lessonIds: string[]): Promise<VideoRow[]> {
  if (lessonIds.length === 0) return [];
  return db.select().from(videos).where(inArray(videos.lessonId, lessonIds)).orderBy(desc(videos.createdAt));
}

export type NewLesson = { title: string; description: string; skills: string[]; isPreview: boolean };

/**
 * Adds a draft lesson at the end of the course. The new position is one past the highest of ALL the course's lessons,
 * Trash included, so a restored lesson can never share a position with a newer one.
 */
export async function insertLessonAtEnd(courseSlug: string, lesson: NewLesson): Promise<string> {
  return db.transaction(async (tx) => {
    await lockCourse(tx, courseSlug);
    const [last] = await tx
      .select({ position: lessons.position })
      .from(lessons)
      .where(eq(lessons.courseSlug, courseSlug))
      .orderBy(desc(lessons.position))
      .limit(1);
    const [row] = await tx
      .insert(lessons)
      .values({ courseSlug, ...lesson, position: (last?.position ?? 0) + 1 })
      .returning({ id: lessons.id });
    return row!.id;
  });
}

/** Edits a visible lesson. A lesson in Trash cannot be edited (restore it first). */
export async function updateLessonFields(
  lessonId: string,
  fields: { title?: string; description?: string; skills?: string[]; isPreview?: boolean },
): Promise<boolean> {
  const updated = await db
    .update(lessons)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(lessons.id, lessonId), isNull(lessons.deletedAt)))
    .returning({ id: lessons.id });
  return updated.length > 0;
}

/**
 * Moves a visible lesson one step. Only visible lessons change places, and they trade the position numbers they
 * already hold: lessons in Trash keep theirs untouched, so a restore always returns to the same place. A move past
 * the end changes nothing.
 */
export async function moveLessonInCourse(lessonId: string, direction: "up" | "down"): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [lesson] = await tx
      .select({ courseSlug: lessons.courseSlug })
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), isNull(lessons.deletedAt)));
    if (!lesson) return false;
    await lockCourse(tx, lesson.courseSlug);
    const rows = await tx
      .select({ id: lessons.id, position: lessons.position })
      .from(lessons)
      .where(and(eq(lessons.courseSlug, lesson.courseSlug), isNull(lessons.deletedAt)))
      .orderBy(asc(lessons.position), asc(lessons.id));
    const next = reorder(
      rows.map((r) => r.id),
      lessonId,
      direction,
    );
    const slots = rows.map((r) => r.position); // the position numbers in use, ascending
    for (const [index, id] of next.entries()) {
      await tx
        .update(lessons)
        .set({ position: slots[index]! })
        .where(and(eq(lessons.id, id), sql`${lessons.position} <> ${slots[index]!}`));
    }
    return true;
  });
}

/**
 * Publishes only a visible lesson that has a ready current video, a description and at least one skill.
 * (Checked in this order, so an admin is told about the video first.)
 */
export async function publishLesson(
  lessonId: string,
  now: Date,
): Promise<"ok" | "not_found" | "no_video" | "incomplete"> {
  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson || lesson.deletedAt !== null) return "not_found";
  const current = await getCurrentVideo(lesson);
  if (!current || current.state !== "ready") return "no_video";
  if (lesson.description.trim() === "" || lesson.skills.length === 0) return "incomplete";
  await db
    .update(lessons)
    .set({ publishedAt: lesson.publishedAt ?? now, updatedAt: now })
    .where(eq(lessons.id, lessonId));
  return "ok";
}

export type LessonRemovalRefusal = "not_found" | "last_published_lesson";

/**
 * Under the course lock (the same one publishing a course takes): refuses when taking this lesson out of the live set
 * would leave a published course empty. Returns the lesson, or the reason. Must run inside the transaction, after the lock.
 */
async function lockedLessonForRemoval(
  tx: Tx,
  lessonId: string,
  courseSlug: string,
): Promise<{ lesson: LessonRow } | { refused: LessonRemovalRefusal }> {
  await lockCourse(tx, courseSlug);
  const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson || lesson.deletedAt !== null || lesson.courseSlug !== courseSlug) return { refused: "not_found" };
  const [course] = await tx.select({ state: courses.state }).from(courses).where(eq(courses.slug, courseSlug));
  if (course) {
    const [live] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(lessons)
      .where(and(eq(lessons.courseSlug, courseSlug), isNull(lessons.deletedAt), isNotNull(lessons.publishedAt)));
    if (leavesCourseWithoutLiveLesson(course.state, live?.count ?? 0, lesson.publishedAt !== null)) {
      return { refused: "last_published_lesson" };
    }
  }
  return { lesson };
}

/** The slug is read first only to know which course to lock; the lesson is read again under the lock. */
async function withLockedLesson<T>(
  lessonId: string,
  run: (tx: Tx, lesson: LessonRow) => Promise<T>,
): Promise<T | { refused: LessonRemovalRefusal }> {
  const first = await getLesson(lessonId);
  if (!first) return { refused: "not_found" };
  return db.transaction(async (tx) => {
    const locked = await lockedLessonForRemoval(tx, lessonId, first.courseSlug);
    if ("refused" in locked) return locked;
    return run(tx, locked.lesson);
  });
}

export async function unpublishLesson(lessonId: string): Promise<"ok" | LessonRemovalRefusal> {
  const outcome = await withLockedLesson(lessonId, async (tx, lesson) => {
    await tx.update(lessons).set({ publishedAt: null, updatedAt: new Date() }).where(eq(lessons.id, lesson.id));
    return "ok" as const;
  });
  return typeof outcome === "string" ? outcome : outcome.refused;
}

export async function insertVideo(row: typeof videos.$inferInsert): Promise<void> {
  await db.insert(videos).values(row);
}

export async function markVideoFailed(videoId: string): Promise<void> {
  await db
    .update(videos)
    .set({ state: "failed" })
    .where(and(eq(videos.id, videoId), eq(videos.state, "uploading")));
}

export type PromoteOutcome =
  | { ok: true; oldVideoId: string | null; replacedAtMs: number; fastStart: boolean }
  | { ok: false; reason: "not_found" | "not_uploading" };

/**
 * Makes a finished upload the lesson's current video. One transaction that LOCKS THE LESSON ROW first: two admins
 * finishing uploads for one lesson run one after the other, the later one wins, and the earlier one gets
 * `replaced_at` (so the purge job deletes it). A failed upload never reaches this function.
 */
export async function promoteVideo(
  videoId: string,
  ready: { sizeBytes: number; fastStart: boolean; durationSec: number; thumbnailKey?: string | null },
  now: Date,
): Promise<PromoteOutcome> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ lessonId: videos.lessonId }).from(videos).where(eq(videos.id, videoId));
    if (!found) return { ok: false, reason: "not_found" } as const;

    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, found.lessonId)).for("update");
    if (!lesson) return { ok: false, reason: "not_found" } as const;

    // Re-read under the lock: a double click on "complete" must not promote twice.
    const [video] = await tx.select().from(videos).where(eq(videos.id, videoId));
    if (!video || video.state !== "uploading") return { ok: false, reason: "not_uploading" } as const;

    await tx
      .update(videos)
      .set({
        state: "ready",
        sizeBytes: ready.sizeBytes,
        fastStart: ready.fastStart,
        durationSec: ready.durationSec,
        thumbnailKey: ready.thumbnailKey ?? null,
        readyAt: now,
      })
      .where(eq(videos.id, videoId));
    const oldVideoId = lesson.currentVideoId && lesson.currentVideoId !== videoId ? lesson.currentVideoId : null;
    if (oldVideoId) await tx.update(videos).set({ replacedAt: now }).where(eq(videos.id, oldVideoId));
    await tx.update(lessons).set({ currentVideoId: videoId, updatedAt: now }).where(eq(lessons.id, lesson.id));
    return { ok: true, oldVideoId, replacedAtMs: now.getTime(), fastStart: ready.fastStart } as const;
  });
}

export type SwapOutcome =
  | { ok: true; oldVideoId: string | null; replacedAtMs: number }
  | { ok: false; reason: "not_found" | "invalid_state" | "file_removed" };

/**
 * "Make this the live video": swaps a previous video back to current in ONE transaction that locks the lesson row
 * (the same lock `promoteVideo` and the purge take, so they run one after the other). The old current video becomes
 * previous with `replaced_at = now`; the chosen one gets `replaced_at = null`.
 */
export async function swapLiveVideo(videoId: string, now: Date): Promise<SwapOutcome> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ lessonId: videos.lessonId }).from(videos).where(eq(videos.id, videoId));
    if (!found) return { ok: false, reason: "not_found" } as const;
    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, found.lessonId)).for("update");
    if (!lesson || lesson.deletedAt) return { ok: false, reason: "not_found" } as const;

    // Re-read under the lock: a purge or another swap may have changed it a moment ago.
    const [chosen] = await tx.select().from(videos).where(eq(videos.id, videoId));
    if (!chosen) return { ok: false, reason: "not_found" } as const;
    if (chosen.purgedAt) return { ok: false, reason: "file_removed" } as const;
    if (chosen.state !== "ready" || lesson.currentVideoId === videoId)
      return { ok: false, reason: "invalid_state" } as const;

    const oldVideoId = lesson.currentVideoId;
    if (oldVideoId) await tx.update(videos).set({ replacedAt: now }).where(eq(videos.id, oldVideoId));
    await tx.update(videos).set({ replacedAt: null }).where(eq(videos.id, videoId));
    await tx.update(lessons).set({ currentVideoId: videoId, updatedAt: now }).where(eq(lessons.id, lesson.id));
    return { ok: true, oldVideoId, replacedAtMs: now.getTime() } as const;
  });
}

/**
 * The delayed purge of a replaced video. Locks the lesson row, then runs `removeFile` and sets `purged_at` only if the
 * video is STILL previous and its `replaced_at` is still the time this job was queued for. Anything else (swapped back,
 * replaced again, already purged, row gone) is a no-op and returns false. The row is kept: history shows "Expired".
 */
export async function purgeReplacedVideo(
  videoId: string,
  replacedAtMs: number,
  removeFile: (row: Pick<VideoRow, "providerRef" | "thumbnailKey">) => Promise<void>,
  now: Date,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ lessonId: videos.lessonId }).from(videos).where(eq(videos.id, videoId));
    if (!found) return false;
    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, found.lessonId)).for("update");
    const [row] = await tx.select().from(videos).where(eq(videos.id, videoId));
    if (!lesson || !row || row.purgedAt) return false;
    if (lesson.currentVideoId === row.id) return false; // never the live video
    if (!row.replacedAt || row.replacedAt.getTime() !== replacedAtMs) return false;
    await removeFile(row); // idempotent in the adapters; a real storage error throws, rolls back, and the job retries
    await tx.update(videos).set({ purgedAt: now, thumbnailKey: null }).where(eq(videos.id, row.id));
    return true;
  });
}

/** Ready uploads of a lesson, newest first (failed and unfinished uploads are not history). */
export async function listReadyVideos(lessonId: string): Promise<VideoRow[]> {
  return db
    .select()
    .from(videos)
    .where(and(eq(videos.lessonId, lessonId), eq(videos.state, "ready")))
    .orderBy(desc(videos.readyAt), desc(videos.createdAt));
}

export async function getProgress(userId: string, lessonId: string) {
  const [row] = await db
    .select()
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)));
  return row;
}

export async function listProgressForCourse(userId: string, courseSlug: string) {
  return db
    .select({
      lessonId: lessonProgress.lessonId,
      positionSec: lessonProgress.positionSec,
      completedAt: lessonProgress.completedAt,
      updatedAt: lessonProgress.updatedAt,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .where(and(eq(lessonProgress.userId, userId), eq(lessons.courseSlug, courseSlug), isNull(lessons.deletedAt)));
}

/** Saves the position. Never touches `completed_at` (an earlier completion is never cleared). */
export async function upsertPosition(userId: string, lessonId: string, positionSec: number, now: Date): Promise<void> {
  await db
    .insert(lessonProgress)
    .values({ userId, lessonId, positionSec, updatedAt: now })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: { positionSec, updatedAt: now },
    });
}

/** Sets `completed_at` only if it was empty. True means THIS call completed it (the first time). One statement, so racing saves cannot both win. */
export async function markCompletedOnce(userId: string, lessonId: string, now: Date): Promise<boolean> {
  const updated = await db
    .update(lessonProgress)
    .set({ completedAt: now, updatedAt: now }) // completing counts as touching it (resume opens the last-touched lesson)
    .where(
      and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId), isNull(lessonProgress.completedAt)),
    )
    .returning({ lessonId: lessonProgress.lessonId });
  return updated.length > 0;
}

/** Moves a visible lesson to Trash. Returns the removal time (the day-30 job is tied to it), or null if there is nothing to remove. */
export async function softDeleteLesson(
  lessonId: string,
  now: Date,
): Promise<{ ok: true; deletedAt: Date } | { ok: false; reason: LessonRemovalRefusal }> {
  const outcome = await withLockedLesson(lessonId, async (tx, lesson) => {
    await tx.update(lessons).set({ deletedAt: now, updatedAt: now }).where(eq(lessons.id, lesson.id));
    return { ok: true, deletedAt: now } as const;
  });
  return "refused" in outcome ? { ok: false, reason: outcome.refused } : outcome;
}

/** Brings a lesson back from Trash, to the position it had, exactly as it was. False if it was not in Trash. */
export async function restoreLessonRow(lessonId: string): Promise<boolean> {
  const updated = await db
    .update(lessons)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(and(eq(lessons.id, lessonId), isNotNull(lessons.deletedAt)))
    .returning({ id: lessons.id });
  return updated.length > 0;
}

/** Everything stored for a lesson, so the files can be removed after its rows are gone. */
export type LessonFiles = { videoRefs: string[]; resourceKeys: string[] };

export type EraseOutcome =
  { ok: true; files: LessonFiles } | { ok: false; reason: "not_found" | "not_in_trash" | "changed" };

/**
 * Erases a lesson that is in Trash: the lesson, its videos, resources and every learner's saved position go (cascade).
 * One transaction that locks the lesson row first. `expectedDeletedAt` is for the day-30 job: if the lesson was
 * restored (or restored and removed again) since the job was queued, the time no longer matches and nothing is erased.
 */
export async function eraseTrashedLesson(lessonId: string, expectedDeletedAt?: Date): Promise<EraseOutcome> {
  return db.transaction(async (tx) => {
    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, lessonId)).for("update");
    if (!lesson) return { ok: false, reason: "not_found" } as const;
    if (lesson.deletedAt === null) return { ok: false, reason: "not_in_trash" } as const;
    if (expectedDeletedAt && lesson.deletedAt.getTime() !== expectedDeletedAt.getTime()) {
      return { ok: false, reason: "changed" } as const;
    }
    const videoRows = await tx
      .select({ providerRef: videos.providerRef, thumbnailKey: videos.thumbnailKey })
      .from(videos)
      .where(and(eq(videos.lessonId, lessonId), isNull(videos.purgedAt)));
    const resourceRows = await tx
      .select({ storageKey: lessonResources.storageKey })
      .from(lessonResources)
      .where(eq(lessonResources.lessonId, lessonId));
    await tx.delete(lessons).where(eq(lessons.id, lessonId));
    return {
      ok: true,
      files: {
        videoRefs: videoRows.map((v) => v.providerRef),
        // Thumbnails live in the same private storage as lesson files, so the same job removes them.
        resourceKeys: [
          ...resourceRows.map((r) => r.storageKey),
          ...videoRows.flatMap((v) => (v.thumbnailKey ? [v.thumbnailKey] : [])),
          ...(lesson.customThumbnailKey ? [lesson.customThumbnailKey] : []),
        ],
      },
    } as const;
  });
}

// ----- Resources (docs/specs/course-content.md, section 4) -----

/** A resource with its lesson, for access checks. */
export async function getResourceWithLesson(
  resourceId: string,
): Promise<{ resource: ResourceRow; lesson: LessonRow } | undefined> {
  const [found] = await db
    .select({ resource: lessonResources, lesson: lessons })
    .from(lessonResources)
    .innerJoin(lessons, eq(lessons.id, lessonResources.lessonId))
    .where(eq(lessonResources.id, resourceId));
  return found;
}

export type NewResource = Pick<
  typeof lessonResources.$inferInsert,
  "id" | "title" | "fileName" | "contentType" | "declaredSizeBytes" | "storageKey"
>;

/**
 * Adds a resource row in state "uploading" at the end of the lesson. One transaction that LOCKS THE LESSON ROW: two
 * uploads started together cannot both squeeze past the limit. A failed resource does not count toward the limit.
 */
export async function insertResourceChecked(
  lessonId: string,
  resource: NewResource,
  max: number,
): Promise<"ok" | "not_found" | "too_many"> {
  return db.transaction(async (tx) => {
    const [lesson] = await tx
      .select({ id: lessons.id, deletedAt: lessons.deletedAt })
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .for("update");
    if (!lesson || lesson.deletedAt !== null) return "not_found" as const;
    const [counts] = await tx
      .select({
        active: sql<number>`count(*) filter (where ${lessonResources.state} <> 'failed')::int`,
        last: sql<number>`coalesce(max(${lessonResources.position}), 0)::int`,
      })
      .from(lessonResources)
      .where(eq(lessonResources.lessonId, lessonId));
    if ((counts?.active ?? 0) >= max) return "too_many" as const;
    await tx.insert(lessonResources).values({ ...resource, lessonId, position: (counts?.last ?? 0) + 1 });
    return "ok" as const;
  });
}

export async function markResourceReady(resourceId: string, sizeBytes: number, now: Date): Promise<boolean> {
  const updated = await db
    .update(lessonResources)
    .set({ state: "ready", sizeBytes, readyAt: now })
    .where(and(eq(lessonResources.id, resourceId), eq(lessonResources.state, "uploading")))
    .returning({ id: lessonResources.id });
  return updated.length > 0;
}

export async function markResourceFailed(resourceId: string): Promise<void> {
  await db
    .update(lessonResources)
    .set({ state: "failed" })
    .where(and(eq(lessonResources.id, resourceId), eq(lessonResources.state, "uploading")));
}

/** Resources of lessons that are not in Trash (a trashed lesson's files are untouched until it is erased or restored). */
const onVisibleLesson = () =>
  inArray(lessonResources.lessonId, db.select({ id: lessons.id }).from(lessons).where(isNull(lessons.deletedAt)));

export async function renameResourceRow(resourceId: string, title: string): Promise<boolean> {
  const updated = await db
    .update(lessonResources)
    .set({ title })
    .where(and(eq(lessonResources.id, resourceId), onVisibleLesson()))
    .returning({ id: lessonResources.id });
  return updated.length > 0;
}

/** Deletes the row and returns its storage key (so the file can be queued for removal), or null if there was none. */
export async function deleteResourceRow(resourceId: string): Promise<string | null> {
  const deleted = await db
    .delete(lessonResources)
    .where(and(eq(lessonResources.id, resourceId), onVisibleLesson()))
    .returning({ storageKey: lessonResources.storageKey });
  return deleted[0]?.storageKey ?? null;
}

/**
 * A course's resources in lesson order, then upload order. Learners get only ready files of published lessons; the
 * admin gets every state (to show uploading and failed ones). Lessons in Trash are never included.
 */
export async function listResourcesForCourse(courseSlug: string, admin: boolean): Promise<ResourceRow[]> {
  const rows = await db
    .select({ resource: lessonResources })
    .from(lessonResources)
    .innerJoin(lessons, eq(lessons.id, lessonResources.lessonId))
    .where(
      and(
        eq(lessons.courseSlug, courseSlug),
        isNull(lessons.deletedAt),
        admin ? undefined : and(isNotNull(lessons.publishedAt), eq(lessonResources.state, "ready")),
      ),
    )
    .orderBy(asc(lessons.position), asc(lessons.id), asc(lessonResources.position));
  return rows.map((r) => r.resource);
}

export type CourseContentRow = typeof courseContent.$inferSelect;

export async function getCourseContentRow(courseSlug: string): Promise<CourseContentRow | undefined> {
  const [row] = await db.select().from(courseContent).where(eq(courseContent.courseSlug, courseSlug));
  return row;
}

/** Creates or replaces the course page text (last save wins). */
export async function upsertCourseContent(
  courseSlug: string,
  text: { description: string; outcomes: string[] },
  now: Date,
): Promise<void> {
  await db
    .insert(courseContent)
    .values({ courseSlug, ...text, updatedAt: now })
    .onConflictDoUpdate({ target: courseContent.courseSlug, set: { ...text, updatedAt: now } });
}

// ---- Real courses (docs/specs/add-course.md) ----

export type CourseRow = typeof courses.$inferSelect;
export type CourseDetailsFields = Pick<
  typeof courses.$inferInsert,
  "title" | "tagline" | "category" | "level" | "price" | "instructorName" | "riasecTypes" | "priority"
>;

export async function getCourseRow(slug: string): Promise<CourseRow | undefined> {
  const [row] = await db.select().from(courses).where(eq(courses.slug, slug));
  return row;
}

/** The titles of these real courses, any state (unknown slugs are left out). */
export async function courseTitleRows(slugs: readonly string[]): Promise<{ slug: string; title: string }[]> {
  if (slugs.length === 0) return [];
  return db
    .select({ slug: courses.slug, title: courses.title })
    .from(courses)
    .where(inArray(courses.slug, [...slugs]));
}

/** Real courses, newest published first (drafts last, newest created first). */
export async function listCourseRows(includeDrafts: boolean): Promise<CourseRow[]> {
  return db
    .select()
    .from(courses)
    .where(includeDrafts ? undefined : eq(courses.state, "published"))
    .orderBy(sql`${courses.publishedAt} desc nulls last`, desc(courses.createdAt), asc(courses.slug));
}

/** Adds a draft course. False when the slug is already taken (the primary key decides, so two admins cannot both win). */
export async function insertCourseRow(slug: string, fields: CourseDetailsFields, now: Date): Promise<boolean> {
  const inserted = await db
    .insert(courses)
    .values({ slug, ...fields, listPrice: fields.price, state: "draft", createdAt: now, updatedAt: now })
    .onConflictDoNothing()
    .returning({ slug: courses.slug });
  return inserted.length > 0;
}

/** Edits the details of a course. The slug is the key and never changes. False when there is no such course. */
export async function updateCourseRow(
  slug: string,
  fields: CourseDetailsFields,
  now: Date,
): Promise<"ok" | "not_found" | "no_price"> {
  return db.transaction(async (tx) => {
    await lockCourse(tx, slug);
    const [course] = await tx.select({ state: courses.state }).from(courses).where(eq(courses.slug, slug));
    if (!course) return "not_found";
    // A live course keeps a price: dropping it to 0 would leave a course learners can see but nobody can buy.
    if (course.state === "published" && fields.price < 1) return "no_price";
    await tx
      .update(courses)
      .set({ ...fields, listPrice: fields.price, updatedAt: now })
      .where(eq(courses.slug, slug));
    return "ok";
  });
}

export type PublishOutcome = "ok" | "not_found" | "no_lessons" | "no_price" | "no_interest_tags";

/**
 * Publishes a course (idempotent), only if it has a price (1 rupee or more), a published lesson that is not in
 * Trash and at least one interest tag. The check and the change happen under the course lock, the same one lesson writes take, so a lesson cannot be
 * removed in between.
 */
export async function publishCourseRow(slug: string, now: Date): Promise<PublishOutcome> {
  return db.transaction(async (tx) => {
    await lockCourse(tx, slug);
    const [course] = await tx
      .select({ state: courses.state, price: courses.price, riasecTypes: courses.riasecTypes })
      .from(courses)
      .where(eq(courses.slug, slug));
    if (!course) return "not_found";
    if (course.state === "published") return "ok";
    const [live] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(lessons)
      .where(and(eq(lessons.courseSlug, slug), isNull(lessons.deletedAt), isNotNull(lessons.publishedAt)));
    const check = checkPublishable(course.price, live?.count ?? 0, course.riasecTypes.length);
    if (check !== "ok") return check;
    await tx
      .update(courses)
      .set({ state: "published", publishedAt: now, updatedAt: now })
      .where(eq(courses.slug, slug));
    return "ok";
  });
}

/**
 * Sets (or clears, with null) a course's cover and returns the key it had before. The old key is read under a row lock,
 * so two simultaneous replacements each get a different "previous" and no file is forgotten. Undefined when there is
 * no such course.
 */
/**
 * Sets (or clears, with null) the lesson's own thumbnail and returns the one it replaced, so the caller can erase that
 * file later. One transaction with the row locked, so two quick changes cannot both think they replaced the same key.
 * Undefined when the lesson does not exist or is in Trash.
 */
export async function setLessonThumbnail(
  lessonId: string,
  key: string | null,
  now: Date,
): Promise<{ previous: string | null; courseSlug: string } | undefined> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ key: lessons.customThumbnailKey, courseSlug: lessons.courseSlug, deletedAt: lessons.deletedAt })
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .for("update");
    if (!row || row.deletedAt !== null) return undefined;
    await tx.update(lessons).set({ customThumbnailKey: key, updatedAt: now }).where(eq(lessons.id, lessonId));
    return { previous: row.key, courseSlug: row.courseSlug };
  });
}

export async function setCourseCover(
  slug: string,
  coverKey: string | null,
  now: Date,
): Promise<{ previous: string | null } | undefined> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ coverKey: courses.coverKey })
      .from(courses)
      .where(eq(courses.slug, slug))
      .for("update");
    if (!row) return undefined;
    await tx.update(courses).set({ coverKey, updatedAt: now }).where(eq(courses.slug, slug));
    return { previous: row.coverKey };
  });
}

/** Back to draft (idempotent). False when there is no such course. */
export async function unpublishCourseRow(slug: string, now: Date): Promise<boolean> {
  const updated = await db
    .update(courses)
    .set({ state: "draft", publishedAt: null, updatedAt: now })
    .where(eq(courses.slug, slug))
    .returning({ slug: courses.slug });
  return updated.length > 0;
}

/** Published, visible lessons per course (a course with none is absent). */
export async function publishedLessonCountByCourse(slugs: string[]): Promise<Map<string, number>> {
  if (slugs.length === 0) return new Map();
  const rows = await db
    .select({ slug: lessons.courseSlug, count: sql<number>`count(*)::int` })
    .from(lessons)
    .where(and(inArray(lessons.courseSlug, slugs), isNull(lessons.deletedAt), isNotNull(lessons.publishedAt)))
    .groupBy(lessons.courseSlug);
  return new Map(rows.map((r) => [r.slug, r.count]));
}

/** The skill lists of the published, visible lessons of each course, in lesson order (for the computed course skills). */
export async function publishedLessonSkillsByCourse(slugs: string[]): Promise<Map<string, string[][]>> {
  const out = new Map<string, string[][]>();
  if (slugs.length === 0) return out;
  const rows = await db
    .select({ slug: lessons.courseSlug, skills: lessons.skills })
    .from(lessons)
    .where(and(inArray(lessons.courseSlug, slugs), isNull(lessons.deletedAt), isNotNull(lessons.publishedAt)))
    .orderBy(asc(lessons.courseSlug), asc(lessons.position), asc(lessons.id));
  for (const row of rows) out.set(row.slug, [...(out.get(row.slug) ?? []), row.skills]);
  return out;
}

/** Seconds of live video in the published, visible lessons of each course (a course with none is absent). */
export async function videoSecondsByCourse(slugs: string[]): Promise<Map<string, number>> {
  if (slugs.length === 0) return new Map();
  const rows = await db
    .select({ slug: lessons.courseSlug, seconds: sql<number>`coalesce(sum(${videos.durationSec}), 0)::int` })
    .from(lessons)
    .innerJoin(videos, eq(videos.id, lessons.currentVideoId))
    .where(and(inArray(lessons.courseSlug, slugs), isNull(lessons.deletedAt), isNotNull(lessons.publishedAt)))
    .groupBy(lessons.courseSlug);
  return new Map(rows.map((r) => [r.slug, r.seconds]));
}

// ----- Admin course page (docs/specs/admin-redesign.md) -----

/** A video with its lesson, for the admin preview. */
export async function getVideoWithLesson(videoId: string): Promise<{ video: VideoRow; lesson: LessonRow } | undefined> {
  const [found] = await db
    .select({ video: videos, lesson: lessons })
    .from(videos)
    .innerJoin(lessons, eq(lessons.id, videos.lessonId))
    .where(eq(videos.id, videoId));
  return found;
}

/** Files per lesson (uploading and ready; a failed upload is not a file). A lesson with none is absent. */
export async function fileCountsByLesson(lessonIds: string[]): Promise<Map<string, number>> {
  if (lessonIds.length === 0) return new Map();
  const rows = await db
    .select({ lessonId: lessonResources.lessonId, count: sql<number>`count(*)::int` })
    .from(lessonResources)
    .where(and(inArray(lessonResources.lessonId, lessonIds), sql`${lessonResources.state} <> 'failed'`))
    .groupBy(lessonResources.lessonId);
  return new Map(rows.map((r) => [r.lessonId, r.count]));
}

/** Ready videos whose file is still stored, per lesson (what Trash shows as "1 video"). One query for all lessons. */
export async function storedVideoCountsByLesson(lessonIds: string[]): Promise<Map<string, number>> {
  if (lessonIds.length === 0) return new Map();
  const rows = await db
    .select({ lessonId: videos.lessonId, count: sql<number>`count(*)::int` })
    .from(videos)
    .where(and(inArray(videos.lessonId, lessonIds), eq(videos.state, "ready"), isNull(videos.purgedAt)))
    .groupBy(videos.lessonId);
  return new Map(rows.map((r) => [r.lessonId, r.count]));
}

export type ReorderOutcome = "ok" | "stale";

/**
 * Drag and drop: gives the visible lessons the position numbers they already hold, in the new order, in ONE
 * transaction under the course lock. `stale` when `orderedIds` is not exactly the set of visible lessons right now
 * (another admin added or removed one since the page loaded): nothing changes, so a stale drag never loses a lesson.
 * Lessons in Trash keep their position numbers untouched.
 */
export async function reorderLessonsInCourse(courseSlug: string, orderedIds: string[]): Promise<ReorderOutcome> {
  return db.transaction(async (tx) => {
    await lockCourse(tx, courseSlug);
    const rows = await tx
      .select({ id: lessons.id, position: lessons.position })
      .from(lessons)
      .where(and(eq(lessons.courseSlug, courseSlug), isNull(lessons.deletedAt)))
      .orderBy(asc(lessons.position), asc(lessons.id));
    if (
      !isSameLessonSet(
        rows.map((r) => r.id),
        orderedIds,
      )
    )
      return "stale" as const;
    const next = assignPositions(
      rows.map((r) => r.position),
      orderedIds,
    );
    for (const row of rows) {
      const position = next.get(row.id)!;
      if (position !== row.position) await tx.update(lessons).set({ position }).where(eq(lessons.id, row.id));
    }
    return "ok" as const;
  });
}

export type CourseAdminStatRow = {
  slug: string;
  trashedCount: number;
  olderVideoCount: number;
  soonestTrashAt: Date | null;
  soonestReplacedAt: Date | null;
};

/**
 * Per course, for the admin list: lessons in Trash (and when the oldest was removed), and previous videos whose file is
 * still stored (and when the oldest was replaced). Two grouped queries for all courses, no N+1.
 */
export async function courseAdminStats(slugs: string[]): Promise<CourseAdminStatRow[]> {
  if (slugs.length === 0) return [];
  const trash = await db
    .select({
      slug: lessons.courseSlug,
      count: sql<number>`count(*)::int`,
      oldest: sql<Date>`min(${lessons.deletedAt})`,
    })
    .from(lessons)
    .where(and(inArray(lessons.courseSlug, slugs), isNotNull(lessons.deletedAt)))
    .groupBy(lessons.courseSlug);
  const older = await db
    .select({
      slug: lessons.courseSlug,
      count: sql<number>`count(*)::int`,
      oldest: sql<Date>`min(${videos.replacedAt})`,
    })
    .from(videos)
    .innerJoin(lessons, eq(lessons.id, videos.lessonId))
    .where(
      and(
        inArray(lessons.courseSlug, slugs),
        isNull(lessons.deletedAt),
        eq(videos.state, "ready"),
        isNull(videos.purgedAt),
        isNotNull(videos.replacedAt),
        sql`${videos.id} is distinct from ${lessons.currentVideoId}`,
      ),
    )
    .groupBy(lessons.courseSlug);
  return slugs.map((slug) => {
    const t = trash.find((r) => r.slug === slug);
    const o = older.find((r) => r.slug === slug);
    return {
      slug,
      trashedCount: t?.count ?? 0,
      olderVideoCount: o?.count ?? 0,
      soonestTrashAt: t?.oldest ? new Date(t.oldest) : null,
      soonestReplacedAt: o?.oldest ? new Date(o.oldest) : null,
    };
  });
}

/** Learners with saved progress, per lesson (a count only: no ids leave this function). A lesson with none is absent. */
export async function progressLearnersByLesson(lessonIds: string[]): Promise<Map<string, number>> {
  if (lessonIds.length === 0) return new Map();
  const rows = await db
    .select({ lessonId: lessonProgress.lessonId, count: sql<number>`count(*)::int` })
    .from(lessonProgress)
    .where(inArray(lessonProgress.lessonId, lessonIds))
    .groupBy(lessonProgress.lessonId);
  return new Map(rows.map((r) => [r.lessonId, r.count]));
}

/**
 * Abandoned uploads: a video or file still "uploading" long after its upload link expired (the tab was closed after the
 * PUT but before "complete", or the browser died mid-upload). Marks each one failed (a video also gets `purged_at`) and
 * returns what may be stored for them, so the caller can queue the file removal. One statement per table, guarded by
 * `state = 'uploading'`, so a "complete" that wins the race is never touched. A video's thumbnail is uploaded BEFORE the
 * video and its key is only saved at "complete", so both possible keys are returned (removing a missing file is fine).
 */
export async function failAbandonedUploads(cutoff: Date, now: Date): Promise<LessonFiles> {
  const failedVideos = await db
    .update(videos)
    .set({ state: "failed", purgedAt: now })
    .where(and(eq(videos.state, "uploading"), sql`${videos.createdAt} < ${cutoff}`))
    .returning({ id: videos.id, providerRef: videos.providerRef });
  const failedResources = await db
    .update(lessonResources)
    .set({ state: "failed" })
    .where(and(eq(lessonResources.state, "uploading"), sql`${lessonResources.createdAt} < ${cutoff}`))
    .returning({ storageKey: lessonResources.storageKey });
  return {
    videoRefs: failedVideos.map((v) => v.providerRef),
    resourceKeys: [
      ...failedResources.map((r) => r.storageKey),
      ...failedVideos.flatMap((v) => [thumbnailKey(v.id, "jpg"), thumbnailKey(v.id, "webp")]),
    ],
  };
}
