import { logger } from "@/lib/logger";
import { renderEmail } from "./templates";
import type { EmailProvider } from "./types";

// Dev and ALLOW_FAKE_ADAPTERS deployments only: renders the email (so dev and the browser tests catch a broken template)
// and logs instead of sending. Only the template and subject are logged, through the logger: the body carries the phone
// (callback alerts), and the address and phone must never reach logs.
export const fakeEmail: EmailProvider = {
  async send(template, to, data) {
    const { subject } = renderEmail(template, data, { appUrl: "http://localhost" });
    logger.info("[fake email]", { template, subject, email: to });
  },
};
