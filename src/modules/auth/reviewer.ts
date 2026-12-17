// PRIVATE to modules/auth. Reviewer login (D119, docs/specs/reviewer-login.md): one +91 number whose OTP is a fixed
// code, so a payment gateway reviewer can log in while real SMS is not live. Fails closed: both env vars must be set
// (env-schema checks they are valid, and that the number is not an admin).
import { env } from "@/lib/env";

type ReviewerEnv = { REVIEWER_PHONE?: string; REVIEWER_OTP?: string };

/** True only when both variables are set. */
export function reviewerEnabled(source: ReviewerEnv = env): boolean {
  return Boolean(source.REVIEWER_PHONE?.trim() && source.REVIEWER_OTP?.trim());
}

/** `phone` is already normalised (+91XXXXXXXXXX), as every caller in this module has it. */
export function isReviewerPhone(phone: string, source: ReviewerEnv = env): boolean {
  return reviewerEnabled(source) && phone === source.REVIEWER_PHONE?.trim();
}

/** What Better Auth keeps in `auth_verification.value`: the code, a colon and the wrong-attempt count. */
export function reviewerStoredValue(source: ReviewerEnv = env): string {
  return `${source.REVIEWER_OTP?.trim()}:0`;
}
