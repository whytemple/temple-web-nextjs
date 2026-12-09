// Help content rules. Pure functions: no database, no clock. Safe to import from client components (the admin forms check
// the same rules before they save). Everything is plain text: markup characters are refused, and React escapes the rest.
import {
  CONTACT_EMAIL_MAX,
  CONTACT_HOURS_MAX,
  CONTACT_NOTE_MAX,
  CONTACT_PHONE_MAX,
  FAQ_ANSWER_MAX,
  FAQ_ANSWER_MIN,
  FAQ_QUESTION_MAX,
  FAQ_QUESTION_MIN,
  type ContactInfo,
  type ContentRuleError,
  type FaqInput,
} from "./types";

// Control characters (C0, DEL, C1) and the Unicode line/paragraph separators, plus markup.
const ONE_LINE_BAD = /[\u0000-\u001f\u007f-\u009f\u2028\u2029<>]/;
// Same, but a line break and a tab are fine (answers can have paragraphs).
const MULTI_LINE_BAD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029<>]/;

const length = (text: string) => Array.from(text).length;

/** Trimmed, inner spaces collapsed. Null when not within [min, max] plain characters on one line. */
export function cleanOneLine(raw: string, min: number, max: number): string | null {
  if (ONE_LINE_BAD.test(raw)) return null;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const n = length(cleaned);
  return n >= min && n <= max ? cleaned : null;
}

/** Trimmed, line breaks kept (3 or more in a row become 2). Null when not within [min, max] plain characters. */
export function cleanMultiLine(raw: string, min: number, max: number): string | null {
  if (MULTI_LINE_BAD.test(raw)) return null;
  const cleaned = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const n = length(cleaned);
  return n >= min && n <= max ? cleaned : null;
}

export function validateFaq(input: FaqInput): { ok: true; faq: FaqInput } | { ok: false; reason: ContentRuleError } {
  const question = cleanOneLine(input.question, FAQ_QUESTION_MIN, FAQ_QUESTION_MAX);
  if (!question) return { ok: false, reason: "bad_question" };
  const answer = cleanMultiLine(input.answer, FAQ_ANSWER_MIN, FAQ_ANSWER_MAX);
  if (!answer) return { ok: false, reason: "bad_answer" };
  return { ok: true, faq: { question, answer } };
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const PHONE = /^[0-9+()\- ]+$/;

/** Empty (after trimming) means "not set": every contact field is optional. */
export function validateContact(
  input: ContactInfo,
): { ok: true; contact: ContactInfo } | { ok: false; reason: ContentRuleError } {
  const trimmed = (v: string | null) => (v ?? "").trim();

  const email = trimmed(input.email);
  if (email && (email.length > CONTACT_EMAIL_MAX || !EMAIL.test(email))) return { ok: false, reason: "bad_email" };

  const phone = trimmed(input.phone);
  if (phone && (phone.length > CONTACT_PHONE_MAX || !PHONE.test(phone) || phone.replace(/\D/g, "").length < 5)) {
    return { ok: false, reason: "bad_phone" };
  }

  const hoursRaw = trimmed(input.hours);
  const hours = hoursRaw ? cleanOneLine(hoursRaw, 2, CONTACT_HOURS_MAX) : "";
  if (hours === null) return { ok: false, reason: "bad_hours" };

  const noteRaw = trimmed(input.note);
  const note = noteRaw ? cleanMultiLine(noteRaw, 2, CONTACT_NOTE_MAX) : "";
  if (note === null) return { ok: false, reason: "bad_note" };

  return {
    ok: true,
    contact: { email: email || null, phone: phone || null, hours: hours || null, note: note || null },
  };
}

/** True when nothing is set, so the page can hide the whole block. */
export const contactIsEmpty = (c: ContactInfo | null) => !c || !(c.email || c.phone || c.hours || c.note);

/**
 * Moves `id` one place up or down in `ids` (the full order). At an end, or for an unknown id, the order is returned
 * unchanged. Returns a new array.
 */
export function moveId(ids: readonly string[], id: string, direction: "up" | "down"): string[] {
  const out = [...ids];
  const from = out.indexOf(id);
  if (from === -1) return out;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= out.length) return out;
  [out[from], out[to]] = [out[to]!, out[from]!];
  return out;
}
