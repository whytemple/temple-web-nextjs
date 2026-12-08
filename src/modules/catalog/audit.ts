// The audit trail of lesson and video changes (docs/specs/admin-redesign.md, hardening item 5). Ids and times only.
// Writing is best effort: a failed log write is reported in the server log and never undoes or blocks the change.
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { catalogAuditLog } from "./schema";

export const AUDIT_ACTIONS = [
  "lesson_removed",
  "lesson_restored",
  "lesson_deleted_forever",
  "video_replaced", // a new upload became the live video
  "video_made_live", // a previous version was made live again
  "thumbnail_changed", // the admin chose their own lesson thumbnail
  "thumbnail_reset", // the admin went back to the frame captured from the video
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditEntry = {
  id: string;
  at: string; // ISO
  actorId: string;
  action: AuditAction;
  courseSlug: string | null;
  lessonId: string | null;
  videoId: string | null;
};

/** Records one change. `actorId` is the admin's auth user id; without one (a job, a test) nothing is written. */
export async function recordAudit(
  actorId: string | undefined,
  action: AuditAction,
  target: { courseSlug?: string; lessonId?: string; videoId?: string },
): Promise<void> {
  if (!actorId) return;
  try {
    await db.insert(catalogAuditLog).values({
      actorId,
      action,
      courseSlug: target.courseSlug ?? null,
      lessonId: target.lessonId ?? null,
      videoId: target.videoId ?? null,
    });
  } catch (err) {
    logger.error("audit log write failed", { action, errorName: err instanceof Error ? err.name : "unknown" });
  }
}

/** The newest entries first (all of them, or one course's). */
export async function listAudit(opts: { courseSlug?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  const rows = await db
    .select()
    .from(catalogAuditLog)
    .where(opts.courseSlug ? eq(catalogAuditLog.courseSlug, opts.courseSlug) : undefined)
    .orderBy(desc(catalogAuditLog.createdAt))
    .limit(Math.min(opts.limit ?? 50, 500));
  return rows.map((r) => ({
    id: r.id,
    at: r.createdAt.toISOString(),
    actorId: r.actorId,
    action: r.action as AuditAction,
    courseSlug: r.courseSlug,
    lessonId: r.lessonId,
    videoId: r.videoId,
  }));
}
