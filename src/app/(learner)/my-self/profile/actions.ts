"use server";

// Server action for the profile page (E11-S3). Thin: zod -> login -> limit -> chat's name check -> auth's save. The
// learner is always the logged-in user (never an id from the form). Name and email are never logged.
import { z } from "zod";
import { guardAction } from "@/lib/guard-action";
import { createLimiter } from "@/lib/limiter";
import { requireUser, updateProfile } from "@/modules/auth/service";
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
