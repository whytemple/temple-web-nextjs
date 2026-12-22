import { env } from "@/lib/env";
import { pickAdapter } from "../pick";
import { fakeSms } from "./fake";
import { createMsg91Sms } from "./msg91";
import type { SmsProvider } from "./types";

export type { SmsProvider } from "./types";
export const sms: SmsProvider = pickAdapter(
  "sms",
  env.SMS_PROVIDER,
  {
    fake: () => fakeSms,
    // The env schema makes the key and template id required when the provider is msg91.
    msg91: () =>
      createMsg91Sms({
        authKey: env.MSG91_AUTH_KEY!,
        templateId: env.MSG91_TEMPLATE_ID!,
        otpVar: env.MSG91_OTP_VAR,
        baseUrl: env.MSG91_BASE_URL,
      }),
  },
  env.NODE_ENV,
);
