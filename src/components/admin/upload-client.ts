// Browser side of a direct-to-storage upload (used by the video uploader and the lesson dialog's resource files).
// The file never passes through our server: ask for a link, PUT the file (XHR, because fetch cannot report upload
// progress), then tell the server it is done so it can check the file.
import {
  completeCoverUploadAction,
  completeLessonThumbnailUploadAction,
  completeResourceUploadAction,
  deleteResourceAction,
  startCoverUploadAction,
  startLessonThumbnailUploadAction,
  startResourceUploadAction,
} from "@/modules/catalog/actions";
import { imageToThumbnail } from "./thumbnail-capture";
import { COVER_MAX_BYTES, validateCoverFile } from "@/modules/catalog/cover-rules";
import { validateResourceFile } from "@/modules/catalog/resources";
import type { CatalogErrorCode } from "@/modules/catalog/types";

const MAX_ATTEMPTS = 3; // a failed or dropped PUT is retried on the same link (it lives an hour)

export function putWithProgress(
  url: string,
  file: Blob,
  contentType: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
) {
  return new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType); // must match what was signed into the link
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.onabort = () => resolve(false);
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

const RESOURCE_ERROR: Partial<Record<CatalogErrorCode, string>> = {
  invalid_input: "This file cannot be used.",
  file_type_not_allowed: "This file type is not allowed. Use PDF, Word, Excel, PowerPoint, ZIP, PNG, JPG or text.",
  file_too_large: "This file is over 50 MB.",
  too_many_resources: "A lesson can have at most 10 files.",
  not_found: "This lesson no longer exists. Refresh the page.",
  upload_failed: "The file did not arrive intact.",
  invalid_state: "This upload was already finished. Refresh the page.",
  unavailable: "Something went wrong on our side.",
};

/** What a retry may reuse: the resource row and link of an attempt whose file did not arrive. */
export type ResourceAttempt = { resourceId: string; uploadUrl: string; contentType: string };
export type ResourceUploadResult = { ok: true } | { ok: false; message: string; attempt?: ResourceAttempt };

/**
 * Uploads one resource file to a lesson. Pass `attempt` (from an earlier failure) to retry on the same row and link.
 * Never throws: a problem comes back as a plain-words message.
 */
export async function uploadResourceFile(input: {
  lessonId: string;
  file: File;
  attempt?: ResourceAttempt;
  onProgress: (fraction: number) => void;
}): Promise<ResourceUploadResult> {
  const { lessonId, file, onProgress } = input;
  try {
    let attempt = input.attempt;
    if (!attempt) {
      const checked = validateResourceFile({ fileName: file.name, contentType: file.type, sizeBytes: file.size });
      if (!checked.ok) return { ok: false, message: RESOURCE_ERROR[checked.code] ?? RESOURCE_ERROR.unavailable! };
      const start = await startResourceUploadAction({
        lessonId,
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
      });
      if (!start.ok) return { ok: false, message: RESOURCE_ERROR[start.code] ?? RESOURCE_ERROR.unavailable! };
      attempt = { resourceId: start.resourceId, uploadUrl: start.uploadUrl, contentType: start.contentType };
    }

    let sent = false;
    for (let n = 1; n <= MAX_ATTEMPTS && !sent; n++) {
      sent = await putWithProgress(attempt.uploadUrl, file, attempt.contentType, onProgress);
      if (!sent && n < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, 1000 * n)); // short back-off
    }
    if (!sent) return { ok: false, message: "The upload did not go through. Check the connection.", attempt };

    const done = await completeResourceUploadAction({ resourceId: attempt.resourceId });
    if (done.ok) return { ok: true };
    if (done.code === "upload_failed") {
      // The server marked this row failed (the file was missing or the wrong size): it cannot be reused. Clear it away
      // (best effort) so the retry starts a fresh row and no dead entry stays on the lesson card.
      await deleteResourceAction({ resourceId: attempt.resourceId }).catch(() => undefined);
      return { ok: false, message: RESOURCE_ERROR.upload_failed! };
    }
    return { ok: false, message: RESOURCE_ERROR[done.code] ?? RESOURCE_ERROR.unavailable!, attempt };
  } catch {
    return { ok: false, message: RESOURCE_ERROR.unavailable! };
  }
}

const COVER_ERROR: Partial<Record<CatalogErrorCode, string>> = {
  invalid_input: "This image cannot be used.",
  file_type_not_allowed: "Use a PNG, JPG or WebP image.",
  file_too_large: `The image is over ${COVER_MAX_BYTES / (1024 * 1024)} MB. Choose a smaller one.`,
  not_found: "This course no longer exists. Refresh the page.",
  upload_failed: "The image did not arrive intact. Try again.",
  unavailable: "Something went wrong on our side. Try again in a moment.",
};

/**
 * Uploads a cover image for a course (same three steps as a lesson file). The cover only changes when the server has
 * seen the file, so a failure leaves the current cover as it was. Never throws: a problem comes back in plain words.
 */
export async function uploadCoverFile(input: {
  slug: string;
  file: File;
  onProgress: (fraction: number) => void;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const { slug, file, onProgress } = input;
  try {
    const checked = validateCoverFile({ fileName: file.name, contentType: file.type, sizeBytes: file.size });
    if (!checked.ok) return { ok: false, message: COVER_ERROR[checked.code] ?? COVER_ERROR.unavailable! };
    const start = await startCoverUploadAction({
      slug,
      fileName: file.name,
      contentType: file.type,
      sizeBytes: file.size,
    });
    if (!start.ok) return { ok: false, message: COVER_ERROR[start.code] ?? COVER_ERROR.unavailable! };

    let sent = false;
    for (let n = 1; n <= MAX_ATTEMPTS && !sent; n++) {
      sent = await putWithProgress(start.uploadUrl, file, start.contentType, onProgress);
      if (!sent && n < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, 1000 * n));
    }
    if (!sent) return { ok: false, message: "The upload did not go through. Check the connection and try again." };

    const done = await completeCoverUploadAction({ slug, key: start.key });
    return done.ok ? { ok: true } : { ok: false, message: COVER_ERROR[done.code] ?? COVER_ERROR.unavailable! };
  } catch {
    return { ok: false, message: COVER_ERROR.unavailable! };
  }
}

const THUMBNAIL_ERROR: Partial<Record<CatalogErrorCode, string>> = {
  invalid_input: "This image cannot be used.",
  file_type_not_allowed: "Use a PNG, JPG or WebP image.",
  file_too_large: "The picture is too big. Choose a smaller one.",
  not_found: "This lesson no longer exists. Refresh the page.",
  upload_failed: "The picture did not arrive intact. Try again.",
  unavailable: "Something went wrong on our side. Try again in a moment.",
};

/**
 * Uploads a picture as a lesson's thumbnail. The browser first crops it to 16:9 and shrinks it (so any normal photo
 * fits), then the same three steps as a cover. The thumbnail only changes when the server has seen the file, so a
 * failure leaves the current one as it was. Never throws: a problem comes back in plain words.
 */
export async function uploadLessonThumbnail(input: {
  lessonId: string;
  file: File;
  onProgress: (fraction: number) => void;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const { lessonId, file, onProgress } = input;
  try {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      return { ok: false, message: THUMBNAIL_ERROR.file_type_not_allowed! };
    }
    const picture = await imageToThumbnail(file);
    if (!picture) return { ok: false, message: "This picture could not be read. Try a different one." };
    const start = await startLessonThumbnailUploadAction({
      lessonId,
      contentType: picture.type,
      sizeBytes: picture.size,
    });
    if (!start.ok) return { ok: false, message: THUMBNAIL_ERROR[start.code] ?? THUMBNAIL_ERROR.unavailable! };

    let sent = false;
    for (let n = 1; n <= MAX_ATTEMPTS && !sent; n++) {
      sent = await putWithProgress(start.uploadUrl, picture, start.contentType, onProgress);
      if (!sent && n < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, 1000 * n));
    }
    if (!sent) return { ok: false, message: "The upload did not go through. Check the connection and try again." };

    const done = await completeLessonThumbnailUploadAction({ lessonId, key: start.key });
    return done.ok ? { ok: true } : { ok: false, message: THUMBNAIL_ERROR[done.code] ?? THUMBNAIL_ERROR.unavailable! };
  } catch {
    return { ok: false, message: THUMBNAIL_ERROR.unavailable! };
  }
}
