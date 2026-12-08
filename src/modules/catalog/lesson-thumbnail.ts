// A lesson's own thumbnail (docs/specs/admin-redesign.md): the admin picks a picture instead of the frame captured from
// the video. Same three steps as a cover image: a signed upload link, the browser PUT, then "complete", which checks the
// file and only then switches the lesson over. The picture belongs to the LESSON, so it stays when the video is replaced.
// "Reset" goes back to the video's own frame, which is never touched. A replaced or removed picture is erased after the
// same safety window as covers. Admin functions assume the caller already ran requireAdmin().
import { randomUUID } from "node:crypto";
import { storage } from "@/integrations/storage";
import { logger } from "@/lib/logger";
import { recordAudit } from "./audit";
import { queueFilePurge } from "./jobs";
import { FILE_PURGE_DELAY_SEC } from "./limits";
import * as repo from "./repo";
import * as s from "./schemas";
import {
  THUMBNAIL_MAX_BYTES,
  isLessonThumbnailKeyFor,
  lessonThumbnailKey,
  thumbnailContentTypeOf,
  validateThumbnail,
} from "./thumbnail-rules";
import type { CatalogResult } from "./types";

const UPLOAD_LINK_SEC = 3600; // same as video and lesson files: the upload link lives an hour

/** Step 1: check the picture and give the browser a signed upload link (type and exact size are signed in). Nothing changes yet. */
export async function startLessonThumbnailUpload(
  input: unknown,
): Promise<CatalogResult<{ uploadUrl: string; contentType: string; key: string }>> {
  const parsed = s.startLessonThumbnailInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const { lessonId, contentType, sizeBytes } = parsed.data;
  const lesson = await repo.getLesson(lessonId);
  if (!lesson || lesson.deletedAt) return { ok: false, code: "not_found" };
  const checked = validateThumbnail({ contentType, sizeBytes });
  if (!checked.ok) return { ok: false, code: checked.code };

  const key = lessonThumbnailKey(lessonId, randomUUID(), checked.extension);
  const uploadUrl = await storage.uploadUrl({
    key,
    contentType: checked.contentType,
    sizeBytes,
    expiresInSec: UPLOAD_LINK_SEC,
  });
  return { ok: true, uploadUrl, contentType: checked.contentType, key };
}

/** Queues the erase of a replaced or removed picture. A failure is logged with the key so it can be removed by hand. */
async function queueThumbnailPurge(key: string): Promise<void> {
  try {
    await queueFilePurge({ videoRefs: [], resourceKeys: [key] }, FILE_PURGE_DELAY_SEC);
  } catch (err) {
    logger.error("lesson thumbnail replaced but its old file could not be queued for removal", {
      resourceKey: key,
      errorName: err instanceof Error ? err.name : "unknown",
    });
  }
}

/**
 * Step 3 (after the browser PUT): check the file is there, not empty and within the limit, then make it the lesson's
 * thumbnail. The key must sit in this lesson's own folder. The previous picture is erased after 7 days. Repeating the
 * call for the picture that is already set changes nothing.
 */
export async function completeLessonThumbnailUpload(input: unknown, actorId?: string): Promise<CatalogResult> {
  const parsed = s.completeLessonThumbnailInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const { lessonId, key } = parsed.data;
  if (!isLessonThumbnailKeyFor(lessonId, key) || !thumbnailContentTypeOf(key))
    return { ok: false, code: "invalid_input" };
  const lesson = await repo.getLesson(lessonId);
  if (!lesson || lesson.deletedAt) return { ok: false, code: "not_found" };
  if (lesson.customThumbnailKey === key) return { ok: true };

  let stored;
  try {
    stored = await storage.head(key);
  } catch (err) {
    logger.error("lesson thumbnail head threw", { lessonId, errorName: err instanceof Error ? err.name : "unknown" });
    return { ok: false, code: "upload_failed" };
  }
  if (!stored || stored.sizeBytes < 1) return { ok: false, code: "upload_failed" };
  if (stored.sizeBytes > THUMBNAIL_MAX_BYTES) {
    await storage.remove(key).catch(() => undefined); // never keep an oversized file
    return { ok: false, code: "file_too_large" };
  }
  const changed = await repo.setLessonThumbnail(lessonId, key, new Date());
  if (!changed) return { ok: false, code: "not_found" };
  if (changed.previous && changed.previous !== key) await queueThumbnailPurge(changed.previous);
  await recordAudit(actorId, "thumbnail_changed", { courseSlug: changed.courseSlug, lessonId });
  return { ok: true };
}

/** Back to the frame captured from the video. The removed picture is erased after 7 days. Repeating it is fine. */
export async function resetLessonThumbnail(input: unknown, actorId?: string): Promise<CatalogResult> {
  const parsed = s.lessonIdInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const changed = await repo.setLessonThumbnail(parsed.data.lessonId, null, new Date());
  if (!changed) return { ok: false, code: "not_found" };
  if (changed.previous) {
    await queueThumbnailPurge(changed.previous);
    await recordAudit(actorId, "thumbnail_reset", { courseSlug: changed.courseSlug, lessonId: parsed.data.lessonId });
  }
  return { ok: true };
}
