// Who an analytics event belongs to (D112). Auth owns "who is this": the browser (the first-party `visitor_id` cookie)
// and the learner (the session). Ids leave only as one-way hashes, and a GUEST is never a user in analytics (only a
// device), because a device links to the first learner id it is sent with: a guest id there would cut the funnel at the
// report gate. Analytics is a side effect: it never slows down, fails or retries the learner's request.
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { analytics, type Actor, type EventMap, type EventName } from "@/integrations/analytics";
import { deviceContext } from "@/lib/analytics-context";
import { logger } from "@/lib/logger";

/** A random id per browser, set by /api/events on the first page view (never by a server action: that re-renders). */
export const VISITOR_COOKIE = "visitor_id";
const VISITOR_ID = /^[a-f0-9]{32}$/;

export const isVisitorId = (value: unknown): value is string => typeof value === "string" && VISITOR_ID.test(value);
export const newVisitorId = () => randomBytes(16).toString("hex");
export const visitorCookieOptions = () =>
  ({
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 365 * 24 * 60 * 60,
    path: "/",
  }) as const;

const pseudonym = (kind: "device" | "user", id: string) =>
  createHash("sha256").update(`${kind}:${id}`).digest("hex").slice(0, 32);

/** The learner's analytics id: the same every time (so a data-deletion request can find it), meaningless on its own. */
export const analyticsUserId = (userId: string) => pseudonym("user", userId);

/**
 * Optional hints. `userId`: a VERIFIED learner the caller already knows (a guest never goes here), e.g. right after the
 * OTP check or in the payment webhook. `visitorId`: the cookie value /api/events has just set.
 */
export type TrackAs = { userId?: string; visitorId?: string };
type VisitorLookup = () => Promise<{ userId: string; isGuest: boolean } | null>;

export async function resolveActor(as: TrackAs, lookupVisitor: VisitorLookup): Promise<Actor> {
  const actor: Actor = {};
  let visitorId = as.visitorId;
  let userAgent: string | null = null;
  try {
    const [jar, h] = await Promise.all([cookies(), headers()]);
    visitorId ??= jar.get(VISITOR_COOKIE)?.value;
    userAgent = h.get("user-agent");
  } catch {
    // No request (worker, scripts): a server-only event.
  }
  // Device context only for our own browser: a webhook's user agent says nothing about the learner.
  if (isVisitorId(visitorId))
    Object.assign(actor, { deviceId: pseudonym("device", visitorId) }, deviceContext(userAgent));

  if (as.userId) {
    actor.userId = analyticsUserId(as.userId);
    actor.visitorType = "learner";
    return actor;
  }
  const visitor = await lookupVisitor().catch(() => null);
  if (visitor && !visitor.isGuest) actor.userId = analyticsUserId(visitor.userId);
  actor.visitorType = !visitor ? "anonymous" : visitor.isGuest ? "guest" : "learner";
  return actor;
}

/** Fire and forget: errors are logged (event name only) and swallowed, and nothing waits for the analytics tool. */
export function sendEvent<E extends EventName>(
  lookupVisitor: VisitorLookup,
  event: E,
  props: EventMap[E],
  as: TrackAs = {},
): void {
  const onError = (err: unknown) =>
    logger.warn("analytics event failed", { event, errorName: err instanceof Error ? err.name : "unknown" });
  try {
    void resolveActor(as, lookupVisitor)
      .then((actor) => analytics.track(actor, event, props))
      .catch(onError);
  } catch (err) {
    onError(err);
  }
}
