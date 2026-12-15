"use server";

// Server action for the profile page (E11-S3). Thin: zod -> login -> limit -> chat's name check -> auth's save. The
// learner is always the logged-in user (never an id from the form). Name and email are never logged.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guardAction } from "@/lib/guard-action";
import { createLimiter } from "@/lib/limiter";
import type { AvatarFileCode } from "@/modules/auth/avatar-rules";
import {
  completeAvatarUpload,
  removeAvatar,
  requireUser,
  startAvatarUpload,
  updateProfile,
} from "@/modules/auth/service";
import { validateName } from "@/modules/chat/service";

const HOUR = 60 * 60 * 1000;
// Per learner. Stops the name check being used to probe the blocked-word list.
const saveLimiter = createLimiter(20, HOUR);

export type SaveProfileResult =
  | { ok: true; name: string; email: string | null }
  | {
      ok: false;
      code:
        | "invalid_input"
        | "name_invalid"
        | "name_abusive"
        | "name_blocked"
        | "email_invalid"
        | "rate_limited"
        | "unknown";
      retryAfterSec?: number;
    };

// Loose bounds here; the real checks (validateName, z.email) run on the trimmed values below.
const schema = z.object({ name: z.string().max(200), email: z.string().max(320) });
const MAX_EMAIL_LENGTH = 254;

export async function saveProfileAction(input: unknown): Promise<SaveProfileResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return guardAction<SaveProfileResult>(
    "profile.save",
    async () => {
      const session = await requireUser("/my-self/profile");
      const limit = saveLimiter.hit(session.userId, performance.now());
      if (!limit.ok) return { ok: false, code: "rate_limited", retryAfterSec: limit.retryAfterSec };

      const name = validateName(parsed.data.name);
      // "blocked" = a self-harm phrase: nothing is saved and the screen shows the helpline (as in the chat).
      // "abusive" = an abuse word: its own message, so the learner is not told to use "letters only" for a name that is.
      if (!name.ok) {
        const code =
          name.reason === "blocked" ? "name_blocked" : name.reason === "abusive" ? "name_abusive" : "name_invalid";
        return { ok: false, code };
      }

      const typed = parsed.data.email.trim().toLowerCase();
      if (typed && (typed.length > MAX_EMAIL_LENGTH || !z.email().safeParse(typed).success)) {
        return { ok: false, code: "email_invalid" };
      }
      const email = typed || null; // empty clears it

      const saved = await updateProfile(session.userId, { name: name.value, email });
      if (!saved.ok) return { ok: false, code: "invalid_input" };
      return { ok: true, name: name.value, email };
    },
    { ok: false, code: "unknown" },
  );
}

// ---- Profile picture -----------------------------------------------------------------------------------------------
// Three calls, as for a course cover: start (checks the file, returns a signed upload link), the browser PUTs the file
// to private storage, then complete (checks it arrived and makes it the picture). The owner is always the logged-in
// user. Each upload link costs storage traffic, so starts are limited per learner.

export type AvatarActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; code: AvatarFileCode | "upload_failed" | "rate_limited" | "unknown"; retryAfterSec?: number };

// Per learner. A picture is chosen a handful of times, never dozens.
const avatarLimiter = createLimiter(10, HOUR);

const startAvatarSchema = z.object({
  contentType: z.string().max(100),
  sizeBytes: z.number().int().min(1).max(100_000_000),
});
const completeAvatarSchema = z.object({ key: z.string().min(1).max(200) });

export async function startAvatarUploadAction(
  input: unknown,
): Promise<AvatarActionResult<{ uploadUrl: string; contentType: string; key: string }>> {
  const parsed = startAvatarSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return guardAction<AvatarActionResult<{ uploadUrl: string; contentType: string; key: string }>>(
    "profile.avatar.start",
    async () => {
      const session = await requireUser("/my-self/profile");
      const limit = avatarLimiter.hit(session.userId, performance.now());
      if (!limit.ok) return { ok: false, code: "rate_limited", retryAfterSec: limit.retryAfterSec };
      return startAvatarUpload(session.userId, parsed.data);
    },
    { ok: false, code: "unknown" },
  );
}

export async function completeAvatarUploadAction(input: unknown): Promise<AvatarActionResult> {
  const parsed = completeAvatarSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return guardAction<AvatarActionResult>(
    "profile.avatar.complete",
    async () => {
      const session = await requireUser("/my-self/profile");
      const done = await completeAvatarUpload(session.userId, parsed.data.key);
      if (done.ok) revalidatePath("/my-self/profile");
      return done;
    },
    { ok: false, code: "unknown" },
  );
}

export async function removeAvatarAction(): Promise<AvatarActionResult> {
  return guardAction<AvatarActionResult>(
    "profile.avatar.remove",
    async () => {
      const session = await requireUser("/my-self/profile");
      const done = await removeAvatar(session.userId);
      if (done.ok) revalidatePath("/my-self/profile");
      return done;
    },
    { ok: false, code: "unknown" },
  );
}
