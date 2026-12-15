// Rules for a learner's profile picture. Pure functions and constants (no server code), so the profile screen checks the
// file before uploading and the server checks again: the browser is never trusted. The extension and the content type
// both come from our own table below, never from the file name the learner's device gave.

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB (the profile screen shrinks the picture first, so it is far less)
/** How long the signed link that shows a picture works. Pages that embed it are made per request. */
export const AVATAR_LINK_SEC = 3600;

/** What may be uploaded. SVG is not allowed: it can carry script. */
const EXTENSION_OF: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const TYPE_OF: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
export const AVATAR_CONTENT_TYPES = Object.keys(EXTENSION_OF);

export type AvatarFileCode = "invalid_input" | "file_type_not_allowed" | "file_too_large";
export type AvatarFileResult =
  { ok: true; contentType: string; extension: string } | { ok: false; code: AvatarFileCode };

/** Checks a picture before it is uploaded: a png, jpeg or webp, at most 2 MB and not empty. */
export function validateAvatarFile(file: { contentType: string; sizeBytes: number }): AvatarFileResult {
  if (!Number.isInteger(file.sizeBytes) || file.sizeBytes < 1) return { ok: false, code: "invalid_input" };
  const contentType = file.contentType.trim().toLowerCase();
  const extension = EXTENSION_OF[contentType];
  if (!extension) return { ok: false, code: "file_type_not_allowed" };
  if (file.sizeBytes > AVATAR_MAX_BYTES) return { ok: false, code: "file_too_large" };
  return { ok: true, contentType, extension };
}

/** Where a picture lives in storage: inside the learner's own folder, and every upload is a new file (nothing is overwritten). */
export const avatarKey = (userId: string, uploadId: string, extension: string): string =>
  `avatars/${userId}/${uploadId}.${extension}`;

/** True only for a key in this learner's own folder (the "complete" call must not point at someone else's file). */
export function isAvatarKeyFor(userId: string, key: string): boolean {
  return key.startsWith(`avatars/${userId}/`) && !key.includes("..") && key.length <= 200 && !!avatarContentTypeOf(key);
}

/** True for any key we made (used to tell our own picture from anything else found in the `image` column). */
export const isAvatarKey = (key: string | null | undefined): key is string =>
  !!key && key.startsWith("avatars/") && !key.includes("..");

/** The content type to show a stored picture with, from its key's extension (undefined for anything not allowed). */
export function avatarContentTypeOf(key: string): string | undefined {
  const dot = key.lastIndexOf(".");
  return dot <= 0 ? undefined : TYPE_OF[key.slice(dot + 1).toLowerCase()];
}
