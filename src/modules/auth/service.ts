// PUBLIC interface of modules/auth. Other modules and pages import only this file (never auth.ts, repo.ts, schema.ts).
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { safeNextPath } from "./next-path";
import { env } from "@/lib/env";
import { maskPhone, normalizePhone } from "@/lib/phone";
import { USERS_PAGE_SIZE, pageCount, type UserFilters } from "./admin-users";
import { GUEST_TTL_DAYS } from "./limits";
import { avatarUrlFor } from "./avatar";
import { phoneMatchKey } from "./phone-key";
import {
  deleteGuestUsers,
  findGuestsCreatedBefore,
  findLinkedGuestIds,
  findBuyerContact,
  findProfileExtras,
  findNamesByUserIds,
  findContactEmailByUserId,
  setProfile,
  findPhoneByUserId,
  findUserIdByWatermarkId,
  findWatermarkId,
  getUserRole,
  listUsers,
  setBuyerContact,
  setUserName,
  setWatermarkIdIfEmpty,
  userCounts,
} from "./repo";
import { generateWatermarkId, WATERMARK_ID_PATTERN } from "./watermark";
import type { ActionResult, AdminUsersView, SessionView, VisitorView } from "./types";

export type {
  ActionResult,
  AdminUserRow,
  AdminUsersView,
  AuthErrorCode,
  Role,
  SessionView,
  VisitorView,
} from "./types";
export type { RoleFilter, UserFilters } from "./admin-users";
export { parseUserFilters } from "./admin-users";
export { maySkipLogin, safeNextPath } from "./next-path";

const MAX_NAME_LENGTH = 30;

type SessionUser = {
  id: string;
  name: string;
  role?: string | null;
  phoneNumber?: string | null;
  isAnonymous?: boolean | null;
};

// Memoised per request (React cache): the navbar, layout guard, page and its islands all ask who is logged in, and
// without this each of them queried the session table again. A new request always reads the session fresh.
const currentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? (session.user as SessionUser) : null;
});

/**
 * The logged-in learner, or null. A GUEST (anonymous user, D80) counts as logged out here, so every page, action and
 * navbar that asks "who is logged in?" treats a guest as nobody. Only the quiz uses getVisitor() instead.
 * Safe to call from server components, actions and route handlers.
 */
export async function getSession(): Promise<SessionView | null> {
  const user = await currentUser();
  if (!user || user.isAnonymous) return null;
  return {
    userId: user.id,
    role: user.role === "admin" ? "admin" : "learner",
    name: user.name,
    phoneMasked: user.phoneNumber ? maskPhone(user.phoneNumber) : "",
  };
}

/** A verified learner OR a guest, for the quiz only (D80). Everything that costs money or holds records uses getSession(). */
export async function getVisitor(): Promise<VisitorView | null> {
  const user = await currentUser();
  return user ? { userId: user.id, isGuest: Boolean(user.isAnonymous), name: user.name } : null;
}

function loginUrl(returnTo?: string): string {
  if (!returnTo) return "/login";
  const next = safeNextPath(returnTo, "");
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

/** Pages: redirects to /login (with a safe `?next=`) when nobody is logged in. */
export async function requireUser(returnTo?: string): Promise<SessionView> {
  const session = await getSession();
  if (!session) redirect(loginUrl(returnTo));
  return session;
}

/**
 * For the quiz (D80): a verified learner or a guest. With nobody there it sends the visitor to /discover, where the Start
 * button makes the guest (never made on page load). Never use this for buying, callbacks or video: those use requireUser().
 */
export async function requireLearnerOrGuest(): Promise<VisitorView> {
  const visitor = await getVisitor();
  if (!visitor) redirect("/discover");
  return visitor;
}

/** Admin pages: a logged-out visitor goes to the admin login page (email + password, with a link to the phone login). */
function adminLoginUrl(returnTo?: string): string {
  const next = returnTo ? safeNextPath(returnTo, "") : "";
  return next ? `/admin/login?next=${encodeURIComponent(next)}` : "/admin/login";
}

/** Pages: like requireUser (but to the admin login page), and sends non-admins home. */
export async function requireAdmin(returnTo?: string): Promise<SessionView> {
  const session = await getSession();
  if (!session) redirect(adminLoginUrl(returnTo));
  if (session.role !== "admin") redirect("/");
  return session;
}

/**
 * Saves the learner's name (used by chat after its own name check; the blocked-word list lives in chat).
 * Here only the basic bounds are enforced: 1 to 30 characters after trimming.
 */
export async function updateProfileName(userId: string, name: string): Promise<ActionResult> {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_NAME_LENGTH) return { ok: false, code: "invalid_input" };
  await setUserName(userId, trimmed);
  return { ok: true };
}

/**
 * Admin users list: a page of users plus the stat numbers. Checks the admin role itself (the admin layout
 * guard does not cover other callers). Admins see the full phone number (D116): they support learners by phone and
 * need to tell accounts apart. Every other reader gets the masked one.
 */
export async function listUsersForAdmin(filters: UserFilters): Promise<AdminUsersView> {
  await requireAdmin("/admin/users");
  const [{ rows, total }, stats] = await Promise.all([
    listUsers(filters, USERS_PAGE_SIZE, (filters.page - 1) * USERS_PAGE_SIZE),
    userCounts(new Date()),
  ]);
  return {
    rows: rows.map((row) => ({
      id: row.id,
      phone: row.phoneNumber ?? "",
      name: row.name,
      role: row.role === "admin" ? "admin" : "learner",
      joinedAt: row.createdAt.toISOString(),
    })),
    total,
    page: filters.page,
    pageCount: pageCount(total),
    stats,
  };
}

/**
 * The learner's raw phone number (E.164), for the one module that must call them: leads. It never goes to a browser or
 * a log. Null when the account has no phone (for example a future email-only login, D65).
 */
export async function getLearnerPhone(userId: string): Promise<string | null> {
  return findPhoneByUserId(userId);
}

function matchSecret(): string {
  if (!env.PHONE_MATCH_KEY) throw new Error("PHONE_MATCH_KEY is required");
  return env.PHONE_MATCH_KEY;
}

/**
 * The keys that lock institution codes to these mobile numbers (D107), one per number, in order. Each number is
 * normalised first, so `9876543210` and `+91 98765 43210` give one key. The caller has already checked the numbers: an
 * invalid one is a programming error and throws. Computed without the database; the numbers are never stored or logged.
 */
export function phoneKeys(numbers: readonly string[]): string[] {
  const secret = matchSecret();
  return numbers.map((raw) => {
    const e164 = normalizePhone(raw);
    if (!e164) throw new Error("phoneKeys: not a mobile number");
    return phoneMatchKey(secret, e164);
  });
}

/**
 * The key of this learner's own verified mobile (D107), to tell whether a locked code is theirs. Null when the account has
 * no phone (a future email-only login, D65): such a learner never matches a locked code.
 */
export async function learnerPhoneKey(userId: string): Promise<string | null> {
  const phone = await findPhoneByUserId(userId);
  return phone ? phoneMatchKey(matchSecret(), phone) : null;
}

/**
 * Profile names by user id, for the admin callback list (leads reads the name live and never copies it). PII: only call
 * it after an admin check, and never log or send the result to analytics. A learner who never gave a name has "".
 */
export async function getUserNames(userIds: string[]): Promise<Map<string, string>> {
  return findNamesByUserIds(userIds);
}

/**
 * Guests that verified a phone and became this learner (D80). The chat re-points its rows from each of them to `userId`
 * (lazily and idempotently), so the quiz survives whether they verified at the report gate or on /login.
 */
export async function linkedGuestIds(userId: string): Promise<string[]> {
  return findLinkedGuestIds(userId);
}

/**
 * Guests older than the guest lifetime (7 days, D80), oldest first, each with the learner it became (or null). The worker
 * lets the other modules claim the rows of a linked guest first, then deletes the guests.
 */
export async function expiredGuests(now: Date, limit = 200): Promise<{ id: string; linkedUserId: string | null }[]> {
  return findGuestsCreatedBefore(new Date(now.getTime() - GUEST_TTL_DAYS * 24 * 60 * 60 * 1000), limit);
}

/** Deletes guests only; a real user's id given by mistake deletes nothing. Returns how many were removed. */
export async function deleteGuests(ids: string[]): Promise<number> {
  return deleteGuestUsers(ids);
}

const WATERMARK_TRIES = 5;

/**
 * The learner's watermark id (`XXXX-XXXX`): created on the first call, the same one forever after. Pseudonymous: shown
 * only inside the player and on the learner's own account page. Never log it or send it to analytics.
 */
export async function getWatermarkId(userId: string): Promise<string> {
  const existing = await findWatermarkId(userId);
  if (existing) return existing;
  for (let i = 0; i < WATERMARK_TRIES; i++) {
    const result = await setWatermarkIdIfEmpty(userId, generateWatermarkId());
    if (result === "taken") continue; // rare collision with another learner's code: draw again
    const saved = await findWatermarkId(userId); // "set", or a racing call saved one first
    if (saved) return saved;
    throw new Error("getWatermarkId: user not found");
  }
  throw new Error("getWatermarkId: could not find a free code");
}

/** True when this user has the admin role (read fresh from the database, not from a session). */
export async function isAdminUser(userId: string): Promise<boolean> {
  return (await getUserRole(userId)) === "admin";
}

/** For the team to trace a leaked video back to an account (script or admin search). Never shown to learners. */
export async function findUserByWatermarkId(code: string): Promise<string | null> {
  const clean = code.trim().toUpperCase();
  if (!WATERMARK_ID_PATTERN.test(clean)) return null;
  return findUserIdByWatermarkId(clean);
}

/**
 * The learner's contact email (D55), for the one email a learner gets: the purchase receipt. PII: never log it or send it
 * to analytics. Null when they never gave one (the receipt is then skipped).
 */
export async function getLearnerContactEmail(userId: string): Promise<string | null> {
  return findContactEmailByUserId(userId);
}

export type BuyerContact = { name: string; email: string | null; phone: string | null };

/**
 * The buyer's own name, contact email and phone (D101), for the checkout ("Your details", the receipt line) and the
 * hosted checkout's prefill. PII: only ever sent to that same learner's browser; never log it or send it to analytics.
 */
export async function getBuyerContact(userId: string): Promise<BuyerContact> {
  return (await findBuyerContact(userId)) ?? { name: "", email: null, phone: null };
}

const MAX_EMAIL_LENGTH = 254;

/**
 * Saves the name and contact email given at checkout (D101). The caller has already run the name check (chat's
 * validateName) and normalised the email; here only the basic bounds are enforced again.
 */
export async function updateBuyerContact(
  userId: string,
  contact: { name: string; email: string },
): Promise<ActionResult> {
  const name = contact.name.trim();
  const email = contact.email.trim().toLowerCase();
  if (name.length < 1 || name.length > MAX_NAME_LENGTH) return { ok: false, code: "invalid_input" };
  if (email.length < 3 || email.length > MAX_EMAIL_LENGTH || !email.includes("@")) {
    return { ok: false, code: "invalid_input" };
  }
  await setBuyerContact(userId, name, email);
  return { ok: true };
}

export type ProfileView = {
  name: string;
  email: string | null;
  phoneMasked: string;
  /** A short-lived link to the profile picture, or null (the page then draws the initials). */
  avatarUrl: string | null;
  /** When the account was made (ISO date). */
  joinedAt: string | null;
};

export { completeAvatarUpload, removeAvatar, startAvatarUpload, type AvatarResult } from "./avatar";

/**
 * What the profile page shows (E11-S3): name, contact email, the MASKED phone (the raw number never leaves auth), the
 * picture link and the join date.
 */
export async function getProfileForEdit(userId: string): Promise<ProfileView> {
  const [contact, extras] = await Promise.all([findBuyerContact(userId), findProfileExtras(userId)]);
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? null,
    phoneMasked: contact?.phone ? maskPhone(contact.phone) : "",
    avatarUrl: await avatarUrlFor(extras?.image ?? null),
    joinedAt: extras?.createdAt.toISOString() ?? null,
  };
}

/**
 * Saves the name and contact email from the profile page (E11-S3). The caller has already run the name check (chat's
 * validateName); an empty email clears it (checkout asks for one again, D102). Only basic bounds are enforced here.
 */
export async function updateProfile(
  userId: string,
  profile: { name: string; email: string | null },
): Promise<ActionResult> {
  const name = profile.name.trim();
  if (name.length < 1 || name.length > MAX_NAME_LENGTH) return { ok: false, code: "invalid_input" };
  const email = profile.email === null ? null : profile.email.trim().toLowerCase();
  if (email !== null && (email.length < 3 || email.length > MAX_EMAIL_LENGTH || !email.includes("@"))) {
    return { ok: false, code: "invalid_input" };
  }
  await setProfile(userId, name, email);
  return { ok: true };
}
