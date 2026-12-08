// Resource files on lessons: upload, rename, delete, list, and the learner's download link (docs/specs/course-content.md,
// section 4). The server action calls requireAdmin() before any admin function here; this file trusts that and checks
// inputs and rules only. Downloads are signed and expire in 5 minutes, need a login, and are never stored.
import { randomUUID } from "node:crypto";
import { storage } from "@/integrations/storage";
import { logger } from "@/lib/logger";
import { hasAccess } from "@/modules/commerce/service";
import { MAX_RESOURCES_PER_LESSON, RESOURCE_LINK_SEC } from "./content-rules";
import { trackVideo } from "./events";
import { queueFilePurge } from "./jobs";
import { FILE_PURGE_DELAY_SEC, resourceDownloadLimiter } from "./limits";
import * as repo from "./repo";
import { resourceKey, validateResourceFile } from "./resources";
import { decideResourceAccess } from "./rules";
import * as s from "./schemas";
import type { CatalogResult, ResourceDownloadResult, ResourceView } from "./types";

const UPLOAD_LINK_SEC = 3600; // same as video: the upload link lives an hour

const toView = (r: repo.ResourceRow): ResourceView => ({
  id: r.id,
  lessonId: r.lessonId,
  title: r.title,
  fileName: r.fileName,
  contentType: r.contentType,
  sizeBytes: r.sizeBytes,
  state: r.state,
  position: r.position,
});

/** Admin: every resource of the course's visible lessons, in every state. Learners: `listCourseResourcesForLearners`. */
export async function listCourseResources(courseSlug: string): Promise<ResourceView[]> {
  return (await repo.listResourcesForCourse(courseSlug, true)).map(toView);
}

/** What a learner may see listed: ready files of published lessons. Names only: a link comes from `getResourceDownload`. */
export async function listCourseResourcesForLearners(courseSlug: string): Promise<ResourceView[]> {
  return (await repo.listResourcesForCourse(courseSlug, false)).map(toView);
}

/**
 * Step 1 of an upload: check the file, ask storage for an upload link (type and exact size are signed into it), and
 * remember the resource as "uploading". The browser must send `contentType` exactly as returned.
 */
export async function startResourceUpload(
  input: unknown,
): Promise<CatalogResult<{ resourceId: string; uploadUrl: string; contentType: string; fileName: string }>> {
  const parsed = s.startResourceUploadInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const { lessonId, fileName, contentType, sizeBytes, title } = parsed.data;

  const checked = validateResourceFile({ fileName, contentType, sizeBytes });
  if (!checked.ok) return { ok: false, code: checked.code };

  const resourceId = randomUUID();
  const storageKey = resourceKey(resourceId, checked.fileName);
  const uploadUrl = await storage.uploadUrl({
    key: storageKey,
    contentType: checked.contentType,
    sizeBytes,
    expiresInSec: UPLOAD_LINK_SEC,
  });
  const outcome = await repo.insertResourceChecked(
    lessonId,
    {
      id: resourceId,
      title: title ?? checked.title,
      fileName: checked.fileName,
      contentType: checked.contentType,
      declaredSizeBytes: sizeBytes,
      storageKey,
    },
    MAX_RESOURCES_PER_LESSON,
  );
  if (outcome === "not_found") return { ok: false, code: "not_found" };
  if (outcome === "too_many") return { ok: false, code: "too_many_resources" };
  return { ok: true, resourceId, uploadUrl, contentType: checked.contentType, fileName: checked.fileName };
}

/**
 * Step 3 (after the browser PUT): check the file arrived with exactly the declared size, then make it ready. A missing
 * or wrong-sized file marks the resource failed. A storage hiccup leaves it "uploading" so "complete" can be pressed again.
 */
export async function completeResourceUpload(input: unknown): Promise<CatalogResult> {
  const parsed = s.completeResourceUploadInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const found = await repo.getResourceWithLesson(parsed.data.resourceId);
  if (!found || found.lesson.deletedAt !== null) return { ok: false, code: "not_found" };
  const { resource } = found;
  if (resource.state !== "uploading") return { ok: false, code: "invalid_state" };

  let stored;
  try {
    stored = await storage.head(resource.storageKey);
  } catch (err) {
    logger.error("resource head threw", {
      resourceId: resource.id,
      errorName: err instanceof Error ? err.name : "unknown",
    });
    return { ok: false, code: "upload_failed" };
  }
  if (!stored || stored.sizeBytes !== resource.declaredSizeBytes) {
    await repo.markResourceFailed(resource.id);
    logger.warn("resource upload failed the check", { resourceId: resource.id, lessonId: resource.lessonId });
    return { ok: false, code: "upload_failed" };
  }
  return (await repo.markResourceReady(resource.id, stored.sizeBytes, new Date()))
    ? { ok: true }
    : { ok: false, code: "invalid_state" };
}

export async function renameResource(input: unknown): Promise<CatalogResult> {
  const parsed = s.renameResourceInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return (await repo.renameResourceRow(parsed.data.resourceId, parsed.data.title))
    ? { ok: true }
    : { ok: false, code: "not_found" };
}

/** Removes the resource for learners at once; its file is erased by a queued job after 7 days (a safety window). */
export async function deleteResource(input: unknown): Promise<CatalogResult> {
  const parsed = s.deleteResourceInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const key = await repo.deleteResourceRow(parsed.data.resourceId);
  if (!key) return { ok: false, code: "not_found" };
  try {
    await queueFilePurge({ videoRefs: [], resourceKeys: [key] }, FILE_PURGE_DELAY_SEC);
  } catch (err) {
    // The row is gone; say which file is left so it can be removed by hand.
    logger.error("resource deleted but its file could not be queued for removal", {
      resourceKey: key,
      errorName: err instanceof Error ? err.name : "unknown",
    });
  }
  return { ok: true };
}

/**
 * A short-lived download link. Needs a login (even for a free preview lesson), then a free preview or an entitlement.
 * Rate-limited per learner after the access check. The link is never stored; the event carries ids only.
 */
export async function getResourceDownload(input: {
  resourceId: string;
  userId: string | null;
}): Promise<ResourceDownloadResult> {
  if (!s.resourceId.safeParse(input.resourceId).success) return { ok: false, code: "not_found" };
  const found = await repo.getResourceWithLesson(input.resourceId);
  const available =
    found !== undefined &&
    found.resource.state === "ready" &&
    found.lesson.publishedAt !== null &&
    found.lesson.deletedAt === null;
  const entitled =
    available && input.userId && !found.lesson.isPreview
      ? await hasAccess(input.userId, found.lesson.courseSlug)
      : false;
  const decision = decideResourceAccess({
    available,
    loggedIn: input.userId !== null,
    isPreview: found?.lesson.isPreview ?? false,
    entitled,
  });
  if (!decision.ok) return decision;
  const { resource, lesson } = found!;

  const limit = resourceDownloadLimiter.hit(`user:${input.userId}`, Date.now());
  if (!limit.ok) return { ok: false, code: "rate_limited", retryAfterSec: limit.retryAfterSec };

  const url = await storage.downloadUrl({
    key: resource.storageKey,
    fileName: resource.fileName,
    contentType: resource.contentType,
    expiresInSec: RESOURCE_LINK_SEC,
  });
  trackVideo("resource_downloaded", { courseId: lesson.courseSlug, lessonId: lesson.id }, { userId: input.userId! });
  return { ok: true, url, fileName: resource.fileName };
}
