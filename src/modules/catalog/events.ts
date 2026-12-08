// Analytics for video (preview_played, lesson_completed, resource_downloaded). Properties are ids only; never the
// watermark id, a URL, a name or a phone. Who it is comes from the request (D112); pass `as.userId` for the verified
// learner the caller already checked. Never waits, never throws (auth's trackEvent).
import type { EventMap, EventName } from "@/integrations/analytics";
import { trackEvent, type TrackAs } from "@/modules/auth/service";

export function trackVideo<E extends EventName>(event: E, props: EventMap[E], as?: TrackAs): void {
  trackEvent(event, props, as);
}
