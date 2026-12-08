import type { CtaId, PageName, TrafficSource } from "@/lib/analytics-names";

/**
 * The only events Phase 1 sends (docs/architecture/analytics.md, D112). Properties must never hold names, phone numbers,
 * emails or free text: only fixed codes, counts, seconds and catalog ids (course slugs, product ids).
 */
export interface EventMap {
  /** A learner-facing page opened (D112). Sent by the browser through /api/events; admin pages are never counted. */
  page_viewed: {
    page: PageName;
    /** Course pages only, and only a slug that exists in the catalog. */
    courseId?: string;
    /** How this visit (browser tab) arrived, worked out on the server from the referrer and utm_source. */
    trafficSource: TrafficSource;
    /** Pattern-checked tags from the landing link (src/lib/analytics-context.ts), only when it had a utm_source. */
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  };
  /** A tagged call-to-action was tapped (`data-cta`, D112): one of the fixed ids in src/lib/analytics-names.ts. */
  cta_clicked: { cta: CtaId; page: PageName };
  chat_started: { source?: string };
  /** A visitor tapped Start and got a guest session (D80). A guest is only ever a device in analytics (D112). */
  guest_started: Record<string, never>;
  /** A guest finished the quiz and was shown the phone gate with the fixed sample report (D78). */
  report_gate_shown: Record<string, never>;
  /** A guest verified a phone and the quiz moved to the real learner (D80). `attempts` is a count. */
  guest_claimed: { attempts: number };
  otp_sent: { result: "ok" | "failed"; attempt: number };
  /** `isNewUser` is set on success only: true when this phone made a new account (a sign-up, not a log-in). */
  otp_verified: { result: "ok" | "failed"; attempt: number; isNewUser?: boolean };
  chat_step: {
    stage: string;
    messageNumber: number;
    inputType: "single" | "multi" | "likert" | "name";
    secondsTaken: number;
  };
  chat_exited: { lastStage: string; lastMessageNumber: number };
  chat_stage_completed: { stage: string; setVersion: string };
  chat_completed: { setVersion: string; hollandClose: boolean; flat: boolean; durationSeconds: number };
  /** `name_rejected` covers every name refusal (format, abuse word, self-harm phrase) so events never single out the sensitive case. */
  chat_invalid: { reason: "stage_invalid" | "name_rejected"; stage?: string };
  chat_retake: Record<string, never>;
  report_viewed: { scoresPresent: boolean; coursesSuggested: number };
  report_action: { action: "save" | "pdf" | "callback" | "courses" };
  /** A callback request was saved (a lead). Only the call that made it counts, so repeat taps are not counted twice. */
  lead_created: { source: "home" | "report" };
  preview_played: { courseId: string };
  /** `discount` is the KIND of code on the order, never the code itself. */
  checkout_started: { productId: string; amountPaise: number; discount: DiscountKind };
  payment_succeeded: { productId: string; amountPaise: number; gatewayResult: string; discount: DiscountKind };
  payment_failed: { productId: string; amountPaise: number; gatewayResult: string };
  lesson_completed: { courseId: string; lessonId: string };
  /** A learner got a download link for a lesson resource (D97). Ids only: never the file name or the link. */
  resource_downloaded: { courseId: string; lessonId: string };
}

export type EventName = keyof EventMap;
export type DiscountKind = "none" | "coupon" | "institution";

/**
 * Who did it, pseudonymous only (D112). Both ids are hashes made in modules/auth, never raw ids.
 * - `deviceId`: the browser (the first-party `visitor_id` cookie). Set on anything one of our pages caused.
 * - `userId`: a VERIFIED learner. Never set for anonymous visitors or guests, and the only id on events that have no
 *   browser behind them (the payment webhook).
 * An event with both tells the analytics tool that the device's earlier anonymous events belong to that learner.
 * The rest is coarse context from the user agent, only when the request came from a browser with our cookie.
 */
export type Actor = {
  deviceId?: string;
  userId?: string;
  deviceType?: "mobile" | "tablet" | "desktop";
  os?: "Android" | "iOS" | "Windows" | "Mac OS X" | "Linux" | "Chrome OS" | "Other";
  visitorType?: "anonymous" | "guest" | "learner";
};

export interface AnalyticsProvider {
  track<E extends EventName>(actor: Actor, event: E, props: EventMap[E]): void | Promise<void>;
}
