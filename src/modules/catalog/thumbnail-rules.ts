// Rules for a video's thumbnail (docs/specs/admin-redesign.md, R1). Pure functions and constants, no server code.
// The browser captures one frame when the admin uploads a video and sends it with the video; the service checks it again.
// A thumbnail is only ever shown to admins in this step, and it never blocks a video upload.

export const THUMBNAIL_MAX_BYTES = 300 * 1024; // 300 KB
/** How long the signed link to a thumbnail works. Admin pages are made per request, so this is never cached longer. */
export const THUMBNAIL_LINK_SEC = 3600;

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/webp": "webp" };
export const THUMBNAIL_CONTENT_TYPES = Object.keys(EXTENSIONS);

export type ThumbnailFileResult =
  | { ok: true; contentType: string; extension: string }
  | { ok: false; code: "invalid_input" | "file_type_not_allowed" | "file_too_large" };

/** Checks the picture the browser says it will upload. Only image/jpeg or image/webp, 1 byte to 300 KB. */
export function validateThumbnail(file: { contentType: string; sizeBytes: number }): ThumbnailFileResult {
  if (!Number.isInteger(file.sizeBytes) || file.sizeBytes < 1) return { ok: false, code: "invalid_input" };
  const contentType = file.contentType.trim().toLowerCase();
  const extension = EXTENSIONS[contentType];
  if (!extension) return { ok: false, code: "file_type_not_allowed" };
  if (file.sizeBytes > THUMBNAIL_MAX_BYTES) return { ok: false, code: "file_too_large" };
  return { ok: true, contentType, extension };
}

/** Where a thumbnail lives in storage: one folder per video, so a replaced video's picture is never overwritten. */
export const thumbnailKey = (videoId: string, extension: string): string => `thumbnails/${videoId}/thumb.${extension}`;

/**
 * Where a lesson's own (admin-chosen) thumbnail lives: one folder per lesson, one file per upload, so replacing it never
 * overwrites the file a learner's page may still be showing.
 */
export const lessonThumbnailKey = (lessonId: string, uploadId: string, extension: string): string =>
  `lesson-thumbnails/${lessonId}/${uploadId}.${extension}`;

/** True only for a key inside this lesson's own thumbnail folder (the "complete" call must not point at someone else's file). */
export function isLessonThumbnailKeyFor(lessonId: string, key: string): boolean {
  const prefix = `lesson-thumbnails/${lessonId}/`;
  return key.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpg|webp)$/.test(key.slice(prefix.length));
}

/** True only for this video's own thumbnail key (the "complete" call must not point at someone else's file). */
export function isThumbnailKeyFor(videoId: string, key: string): boolean {
  return (
    /^(jpg|webp)$/.test(key.slice(key.lastIndexOf(".") + 1)) &&
    key === thumbnailKey(videoId, key.slice(key.lastIndexOf(".") + 1))
  );
}

/** The content type to show a stored thumbnail with, from its key (undefined for anything else). */
export function thumbnailContentTypeOf(key: string): string | undefined {
  if (key.endsWith(".jpg")) return "image/jpeg";
  if (key.endsWith(".webp")) return "image/webp";
  return undefined;
}

// ----- Capture helpers (pure, so they are unit-tested; the browser code in components/admin/thumbnail-capture.ts uses them) -----

export const THUMBNAIL_WIDTH = 640;
export const THUMBNAIL_HEIGHT = 360;
/** A picture the admin picks is shrunk to this size in the browser (sharper than the captured frame, still under the size limit). */
export const CUSTOM_THUMBNAIL_WIDTH = 1280;
export const CUSTOM_THUMBNAIL_HEIGHT = 720;

/**
 * Which moment of the video to capture: about 10% in, at least 1 s and at most 10 s (the first second is often black),
 * but never past the middle of a very short video.
 */
export function thumbnailSeekSec(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.min(Math.max(1, durationSec * 0.1), 10, durationSec / 2);
}

/** The part of a source picture to copy so it fills the thumbnail without stretching (centred crop, like CSS `cover`). */
export function coverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { sx: number; sy: number; sw: number; sh: number } {
  if (srcW <= 0 || srcH <= 0) return { sx: 0, sy: 0, sw: srcW, sh: srcH };
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / dstRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}
