// Safe to import from client components: types and constants only.

export const FAQ_QUESTION_MIN = 5;
export const FAQ_QUESTION_MAX = 200;
export const FAQ_ANSWER_MIN = 5;
export const FAQ_ANSWER_MAX = 1500;
export const CONTACT_EMAIL_MAX = 254;
export const CONTACT_PHONE_MAX = 20;
export const CONTACT_HOURS_MAX = 100;
export const CONTACT_NOTE_MAX = 300;

export type FaqItem = { id: string; question: string; answer: string; position: number; visible: boolean };
export type FaqInput = { question: string; answer: string };

/** The team's contact details as shown to learners; every field is optional. */
export type ContactInfo = { email: string | null; phone: string | null; hours: string | null; note: string | null };

export const FAQ_RULE_ERRORS = ["bad_question", "bad_answer"] as const;
export const CONTACT_RULE_ERRORS = ["bad_email", "bad_phone", "bad_hours", "bad_note"] as const;
export type ContentRuleError = (typeof FAQ_RULE_ERRORS)[number] | (typeof CONTACT_RULE_ERRORS)[number];

export const CONTENT_ERROR_CODES = ["forbidden", "invalid_input", "not_found", "rate_limited", "unknown"] as const;
export type ContentErrorCode = (typeof CONTENT_ERROR_CODES)[number];

/** `reason` is set with `invalid_input` when a text rule failed, so the form can mark the right field. */
export type ContentResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: ContentErrorCode; reason?: ContentRuleError; retryAfterSec?: number };
