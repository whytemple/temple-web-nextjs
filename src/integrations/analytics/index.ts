import { env } from "@/lib/env";
import { pickAdapter } from "../pick";
import { fakeAnalytics } from "./fake";
import { createMixpanelAnalytics } from "./mixpanel";
import type { AnalyticsProvider } from "./types";

export type { Actor, AnalyticsProvider, DiscountKind, EventMap, EventName } from "./types";
export const analytics: AnalyticsProvider = pickAdapter(
  "analytics",
  env.ANALYTICS_PROVIDER,
  {
    fake: () => fakeAnalytics,
    // The env schema makes the token and region required when the provider is mixpanel.
    mixpanel: () => createMixpanelAnalytics({ token: env.MIXPANEL_TOKEN!, region: env.MIXPANEL_REGION! }),
  },
  env.NODE_ENV,
);
