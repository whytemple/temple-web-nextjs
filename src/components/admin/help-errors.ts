import type { ContentErrorCode, ContentRuleError } from "@/modules/content/types";

// Wording for the admin Help screens. The server owns the rules; these only say what went wrong.
export const RULE_TEXT: Record<ContentRuleError, string> = {
  bad_question: "Question: 5 to 200 characters on one line, with no < or >.",
  bad_answer: "Answer: 5 to 1500 characters, with no < or >.",
  bad_email: "Enter a valid email address, or leave it empty.",
  bad_phone: "Phone: 5 to 20 characters, digits, spaces and + - ( ) only.",
  bad_hours: "Hours: 2 to 100 characters on one line, with no < or >.",
  bad_note: "Note: 2 to 300 characters, with no < or >.",
};

export const CODE_TEXT: Record<ContentErrorCode, string> = {
  forbidden: "Only admins can change the help content.",
  invalid_input: "Please check what you typed and try again.",
  not_found: "That question no longer exists. Refresh the page.",
  rate_limited: "Too many changes. Wait a moment and try again.",
  unknown: "Something went wrong. Try again.",
};

export const textFor = (result: { code: ContentErrorCode; reason?: ContentRuleError }): string =>
  (result.reason && RULE_TEXT[result.reason]) || CODE_TEXT[result.code];
