import { logger } from "@/lib/logger";
import type { EmailProvider } from "./types";

// Dev and ALLOW_FAKE_ADAPTERS deployments only: logs instead of sending. Goes through the logger so the address and
// the phone in the data (callback alerts) are redacted: personal data must never reach logs.
export const fakeEmail: EmailProvider = {
  async send(template, to, data) {
    logger.info("[fake email]", { template, email: to, data });
  },
};
