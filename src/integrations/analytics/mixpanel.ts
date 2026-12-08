// Mixpanel adapter (D51, D110). The only file that talks to Mixpanel. Events go from our server over plain HTTP to the
// /track endpoint with the project token: no SDK, no secret, and nothing in the browser (ad blockers cannot drop them,
// and no Mixpanel script can see the page). Properties are only what EventMap allows: no personal data.
import { randomUUID } from "node:crypto";
import { logger } from "@/lib/logger";
import type { Actor, AnalyticsProvider } from "./types";

/** Ingestion host per data residency region. The region is fixed when the Mixpanel project is created. */
const HOSTS = {
  us: "https://api.mixpanel.com",
  eu: "https://api-eu.mixpanel.com",
  in: "https://api-in.mixpanel.com",
} as const;

export type MixpanelRegion = keyof typeof HOSTS;

export type MixpanelConfig = {
  token: string;
  region: MixpanelRegion;
  /** Defaults to the global fetch. Tests hand in a stub (no network). */
  fetch?: typeof fetch;
  /** Give up on one event after this long (default 3s), so a slow Mixpanel never piles up requests. */
  timeoutMs?: number;
  now?: () => number;
};

// ip=0: do not geolocate from the request IP. It is our server's IP, not the learner's, and we do not want location.
// verbose=1: Mixpanel answers { status: 1 } or { status: 0, error } instead of a bare "1" / "0".
const TRACK_QUERY = "?ip=0&verbose=1";

/**
 * Mixpanel's Simplified ID Merge (D111; the project must use it, see docs/architecture/analytics.md). An anonymous
 * event carries `$device_id` only; a learner's event carries `$user_id` (plus `$device_id` when a browser sent it).
 * The first event with both links the device's anonymous history to the learner, so one person = one funnel row.
 */
function identity(actor: Actor) {
  return {
    distinct_id: actor.userId ?? `$device:${actor.deviceId}`,
    ...(actor.deviceId ? { $device_id: actor.deviceId } : {}),
    ...(actor.userId ? { $user_id: actor.userId } : {}),
  };
}

/** Coarse request context, so every report can be split by device and login state. `$os` is Mixpanel's own name. */
function context(actor: Actor) {
  return {
    ...(actor.deviceType ? { deviceType: actor.deviceType } : {}),
    ...(actor.os ? { $os: actor.os } : {}),
    ...(actor.visitorType ? { visitorType: actor.visitorType } : {}),
  };
}

export function createMixpanelAnalytics(config: MixpanelConfig): AnalyticsProvider {
  const send = config.fetch ?? fetch;
  const url = `${HOSTS[config.region]}/track${TRACK_QUERY}`;
  const timeoutMs = config.timeoutMs ?? 3000;
  const now = config.now ?? Date.now;

  async function post(event: string, properties: Record<string, unknown>): Promise<void> {
    const res = await send(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify([{ event, properties }]),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = (await res.json().catch(() => null)) as { status?: number; error?: string } | null;
    if (!res.ok || body?.status !== 1) {
      // Mixpanel's own error text (e.g. a bad token) is kept short; event properties never hold personal data.
      logger.warn("analytics event rejected", {
        event,
        httpStatus: res.status,
        detail: String(body?.error ?? "").slice(0, 200),
      });
    }
  }

  return {
    // Fire and forget: analytics must never slow down or fail the learner's request, so nothing waits for Mixpanel
    // (callers may `await` this; it returns at once) and errors are logged, never thrown.
    track(actor, event, props) {
      // Nobody to count (no cookie and no learner, e.g. a browser that blocks cookies): an event without an id
      // would land on one shared "user" and spoil every funnel, so it is dropped.
      if (!actor.deviceId && !actor.userId) return;
      const properties = {
        ...props,
        ...context(actor),
        // Set after the event's own properties so they can never be overridden.
        token: config.token,
        ...identity(actor),
        time: now(),
        // Lets Mixpanel drop a duplicate if the same request is ever sent twice.
        $insert_id: randomUUID(),
      };
      post(event, properties).catch((err: unknown) =>
        logger.warn("analytics event failed", {
          event,
          reason: err instanceof Error && err.name === "TimeoutError" ? "timeout" : "network",
        }),
      );
    },
  };
}
