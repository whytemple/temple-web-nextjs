"use server";

// Server actions for video lessons (docs/specs/video.md). Thin: zod (in the service) -> session / requireAdmin -> service
// -> typed `{ ok, code }`. Expected failures never throw. The learner is always the session user, never an id from the
// browser. Admin actions call requireAdmin() first: it redirects a logged-out visitor to the admin login and a
// non-admin home, so the service is never reached.
import { headers } from "next/headers";
import { guardAction } from "@/lib/guard-action";
import { getSession, requireAdmin } from "@/modules/auth/service";
import * as catalog from "./service";
import * as s from "./schemas";
import type { CatalogResult, CourseFormResult, PlaybackResult, ResourceDownloadResult } from "./types";

const unexpected = { ok: false, code: "unavailable" } as const; // fixed fallback code for an unexpected failure

async function adminAction<T extends object>(name: string, run: (actorId: string) => Promise<CatalogResult<T>>) {
  return guardAction<CatalogResult<T>>(
    name,
    async () => {
      const session = await requireAdmin();
      return run(session.userId);
    },
    unexpected,
  );
}

export const createCourseAction = async (input: unknown) =>
  guardAction<CourseFormResult<{ slug: string }>>(
    "createCourse",
    async () => {
      await requireAdmin();
      return catalog.createCourse(input);
    },
    unexpected,
  );
export const updateCourseAction = async (input: unknown) =>
  guardAction<CourseFormResult>(
    "updateCourse",
    async () => {
      await requireAdmin();
      return catalog.updateCourse(input);
    },
    unexpected,
  );
export const publishCourseAction = async (input: unknown) =>
  adminAction("publishCourse", () => catalog.publishCourse(input));
export const unpublishCourseAction = async (input: unknown) =>
  adminAction("unpublishCourse", () => catalog.unpublishCourse(input));
export const startCoverUploadAction = async (input: unknown) =>
  adminAction("startCoverUpload", () => catalog.startCoverUpload(input));
export const completeCoverUploadAction = async (input: unknown) =>
  adminAction("completeCoverUpload", () => catalog.completeCoverUpload(input));
export const removeCoverAction = async (input: unknown) => adminAction("removeCover", () => catalog.removeCover(input));
export const startLessonThumbnailUploadAction = async (input: unknown) =>
  adminAction("startLessonThumbnailUpload", () => catalog.startLessonThumbnailUpload(input));
export const completeLessonThumbnailUploadAction = async (input: unknown) =>
  adminAction("completeLessonThumbnailUpload", (actor) => catalog.completeLessonThumbnailUpload(input, actor));
export const resetLessonThumbnailAction = async (input: unknown) =>
  adminAction("resetLessonThumbnail", (actor) => catalog.resetLessonThumbnail(input, actor));
export const createLessonAction = async (input: unknown) =>
  adminAction("createLesson", () => catalog.createLesson(input));
export const updateLessonAction = async (input: unknown) =>
  adminAction("updateLesson", () => catalog.updateLesson(input));
export const removeLessonAction = async (input: unknown) =>
  adminAction("removeLesson", (actor) => catalog.removeLesson(input, actor));
export const restoreLessonAction = async (input: unknown) =>
  adminAction("restoreLesson", (actor) => catalog.restoreLesson(input, actor));
export const deleteLessonForeverAction = async (input: unknown) =>
  adminAction("deleteLessonForever", (actor) => catalog.deleteLessonForever(input, actor));
export const startResourceUploadAction = async (input: unknown) =>
  adminAction("startResourceUpload", () => catalog.startResourceUpload(input));
export const completeResourceUploadAction = async (input: unknown) =>
  adminAction("completeResourceUpload", () => catalog.completeResourceUpload(input));
export const renameResourceAction = async (input: unknown) =>
  adminAction("renameResource", () => catalog.renameResource(input));
export const deleteResourceAction = async (input: unknown) =>
  adminAction("deleteResource", () => catalog.deleteResource(input));
export const setCourseContentAction = async (input: unknown) =>
  adminAction("setCourseContent", () => catalog.setCourseContent(input));
export const moveLessonAction = async (input: unknown) => adminAction("moveLesson", () => catalog.moveLesson(input));
export const reorderLessonsAction = async (input: unknown) =>
  adminAction("reorderLessons", () => catalog.reorderLessons(input));
/** The admin preview link for one video. The limit is per admin, so it needs the session as well as the guard. */
export const previewVideoAction = async (input: unknown) =>
  guardAction<CatalogResult<{ url: string; expiresAt: string }>>(
    "previewVideo",
    async () => {
      const session = await requireAdmin();
      return catalog.previewVideo(input, session.userId);
    },
    unexpected,
  );
export const setPublishedAction = async (input: unknown) =>
  adminAction("setPublished", () => catalog.setPublished(input));
export const startVideoUploadAction = async (input: unknown) =>
  adminAction("startVideoUpload", () => catalog.startVideoUpload(input));
export const makeVideoLiveAction = async (input: unknown) =>
  adminAction("makeVideoLive", (actor) => catalog.makeVideoLive(input, actor));
export const listVideoHistoryAction = async (input: unknown) =>
  adminAction("listVideoHistory", () => catalog.listVideoHistory(input));
export const completeVideoUploadAction = async (input: unknown) =>
  adminAction("completeVideoUpload", (actor) => catalog.completeVideoUpload(input, actor));

/**
 * A signed playback URL for a lesson. A visitor who is not logged in (a guest counts as logged out) can still get a
 * preview lesson. `anonymousId` is a random UUID the browser keeps for the preview_played event.
 */
export async function getPlaybackAction(input: unknown): Promise<PlaybackResult> {
  const parsed = s.getPlaybackInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "not_found" };
  return guardAction<PlaybackResult>(
    "getPlayback",
    async () => {
      const session = await getSession();
      const ip = (await headers()).get("x-forwarded-for") ?? "127.0.0.1";
      return catalog.getPlayback({
        lessonId: parsed.data.lessonId,
        userId: session?.userId ?? null,
        ip,
        anonymousId: parsed.data.anonymousId,
      });
    },
    { ok: false, code: "unavailable" },
  );
}

/**
 * A short-lived download link for a lesson resource. Always needs a login (even for a free preview lesson), then a free
 * preview or an entitlement. The learner is the session user, never an id from the browser.
 */
export async function getResourceDownloadAction(input: unknown): Promise<ResourceDownloadResult> {
  const parsed = s.getResourceDownloadInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "not_found" };
  return guardAction<ResourceDownloadResult>(
    "getResourceDownload",
    async () => {
      const session = await getSession();
      return catalog.getResourceDownload({ resourceId: parsed.data.resourceId, userId: session?.userId ?? null });
    },
    { ok: false, code: "unavailable" },
  );
}

/** Saves the learner's position. Needs a login: anonymous previews never call this. */
export async function saveProgressAction(input: unknown): Promise<CatalogResult> {
  const parsed = s.saveProgressInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return guardAction<CatalogResult>(
    "saveProgress",
    async () => {
      const session = await getSession();
      if (!session) return { ok: false, code: "login_required" };
      return catalog.saveProgress({ userId: session.userId, ...parsed.data });
    },
    unexpected,
  );
}
