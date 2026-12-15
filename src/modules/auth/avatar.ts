// A learner's profile picture (PRIVATE to modules/auth; the public functions are re-exported by service.ts). Same three
// steps as a course cover: get a signed upload link, the browser PUTs the file straight to private storage, then
// "complete" checks it arrived and makes it the picture. The storage key is kept in the user's existing `image` column
// (nothing else in the app writes it: login is by phone). Nothing is public: a picture is shown through a short-lived
// signed link. A file is never shown to anyone but through that link, and the key is always built here, never taken from
// the browser. Personal data: the picture is not logged and the key (which holds the user id) is never sent to a browser.
import { randomUUID } from "node:crypto";
import { storage } from "@/integrations/storage";
import { logger } from "@/lib/logger";
import {
  AVATAR_LINK_SEC,
  AVATAR_MAX_BYTES,
  avatarContentTypeOf,
  avatarKey,
  isAvatarKey,
  isAvatarKeyFor,
  validateAvatarFile,
  type AvatarFileCode,
} from "./avatar-rules";
import { findImageKey, setImageKey } from "./repo";

const UPLOAD_LINK_SEC = 900; // a small picture: the upload link lives 15 minutes

export type AvatarResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: AvatarFileCode | "upload_failed" | "unknown" };

/** Step 1: check the file's type and size, then give the browser a signed link for one PUT. Nothing is saved yet. */
export async function startAvatarUpload(
  userId: string,
  file: { contentType: string; sizeBytes: number },
): Promise<AvatarResult<{ uploadUrl: string; contentType: string; key: string }>> {
  const checked = validateAvatarFile(file);
  if (!checked.ok) return checked;
  const key = avatarKey(userId, randomUUID(), checked.extension);
  const uploadUrl = await storage.uploadUrl({
    key,
    contentType: checked.contentType,
    sizeBytes: file.sizeBytes,
    expiresInSec: UPLOAD_LINK_SEC,
  });
  return { ok: true, uploadUrl, contentType: checked.contentType, key };
}

async function removeQuietly(key: string): Promise<void> {
  try {
    await storage.remove(key);
  } catch (err) {
    // Not worth failing the learner's save: log without the key (it holds the user id) and move on.
    logger.warn("an old profile picture could not be removed", {
      errorName: err instanceof Error ? err.name : "unknown",
    });
  }
}

/**
 * Step 3 (after the browser PUT): the key must sit in this learner's own folder, the file must be there, not empty and
 * within the limit. Then it becomes the picture and the previous file is erased. Repeating it changes nothing.
 */
export async function completeAvatarUpload(userId: string, key: string): Promise<AvatarResult> {
  if (!isAvatarKeyFor(userId, key)) return { ok: false, code: "invalid_input" };
  let stored;
  try {
    stored = await storage.head(key);
  } catch (err) {
    logger.error("avatar head threw", { errorName: err instanceof Error ? err.name : "unknown" });
    return { ok: false, code: "upload_failed" };
  }
  if (!stored || stored.sizeBytes < 1) return { ok: false, code: "upload_failed" };
  if (stored.sizeBytes > AVATAR_MAX_BYTES) {
    await removeQuietly(key); // never keep an oversized file
    return { ok: false, code: "file_too_large" };
  }
  const previous = await findImageKey(userId);
  if (previous === key) return { ok: true };
  await setImageKey(userId, key);
  if (isAvatarKey(previous)) await removeQuietly(previous);
  return { ok: true };
}

/** Back to the initials. The old file is erased. Repeating it is fine. */
export async function removeAvatar(userId: string): Promise<AvatarResult> {
  const previous = await findImageKey(userId);
  if (!previous) return { ok: true };
  await setImageKey(userId, null);
  if (isAvatarKey(previous)) await removeQuietly(previous);
  return { ok: true };
}

/** A short-lived link that shows the learner's picture, or null (no picture, or storage could not sign: initials show). */
export async function avatarUrlFor(imageKey: string | null): Promise<string | null> {
  const contentType = isAvatarKey(imageKey) ? avatarContentTypeOf(imageKey) : undefined;
  if (!imageKey || !contentType) return null;
  try {
    return await storage.viewUrl({ key: imageKey, contentType, expiresInSec: AVATAR_LINK_SEC });
  } catch (err) {
    logger.warn("avatar link could not be made", { errorName: err instanceof Error ? err.name : "unknown" });
    return null;
  }
}
