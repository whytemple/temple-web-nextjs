// Safe to import from client components: types and constants only, no server code.
import type { ActionResult as BaseActionResult } from "@/lib/action-result";

/** The UI owns all wording. Codes are the contract (docs/specs/auth.md, "UI contract"). */
export const AUTH_ERROR_CODES = [
  "invalid_input",
  "invalid_phone",
  "captcha_failed",
  "cooldown",
  "daily_limit",
  "ip_limit",
  "device_limit",
  "sms_cutoff",
  "send_failed",
  "bad_code",
  "bad_credentials",
  "expired",
  "locked",
  "unauthorized",
  "forbidden",
  "unknown",
] as const;
export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export type ActionResult<T extends object = object> = BaseActionResult<T, AuthErrorCode>;

export type Role = "learner" | "admin";

/** Plain and serialisable. Never carries the raw phone number. */
export type SessionView = {
  userId: string;
  role: Role;
  name: string; // empty until the learner gives it in the chat
  phoneMasked: string;
};

/** Who is on the page: a verified learner, or a guest (D80). A guest is NOT logged in for anything but the quiz. */
export type VisitorView = { userId: string; isGuest: boolean; name: string };

export type SendOtpOk = { resendAfterSec: number; expiresInSec: number };
export type VerifyOtpOk = { isNewUser: boolean; next: string };

/** One row of the admin users list. `phone` is the full number: only `listUsersForAdmin` (admin-checked) returns it. */
export type AdminUserRow = {
  id: string;
  phone: string; // PII. E.164, empty when the account has no phone
  name: string; // empty until the learner gives it in the chat
  role: Role;
  joinedAt: string; // ISO date
};

export type AdminUsersView = {
  rows: AdminUserRow[];
  total: number; // matching the filters
  page: number;
  pageCount: number;
  stats: { total: number; admins: number; named: number; newThisWeek: number };
};
