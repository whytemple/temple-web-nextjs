import { logger } from "@/lib/logger";
import type { AnalyticsProvider } from "./types";

export const fakeAnalytics: AnalyticsProvider = {
  track(actor, event, props) {
    logger.debug("analytics event", { event, actor, props });
  },
};
