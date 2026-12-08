// Funnel events for the chat (docs/architecture/analytics.md). Who it is comes from the request (D111: the browser and,
// once verified, the learner), so callers pass only the event and its codes. Properties are stages, counts, seconds and
// fixed codes only: never a name, an answer value or any text (D18). Never waits, never throws (auth's trackEvent).
import type { EventMap, EventName } from "@/integrations/analytics";
import { trackEvent } from "@/modules/auth/service";

export function trackChat<E extends EventName>(event: E, props: EventMap[E]): void {
  trackEvent(event, props);
}

/** Whole seconds from `from` to `to`, never negative (clocks of two app instances can disagree a little). */
export function secondsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000));
}
