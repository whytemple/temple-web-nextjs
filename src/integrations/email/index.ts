import { SESv2Client } from "@aws-sdk/client-sesv2";
import { env } from "@/lib/env";
import { pickAdapter } from "../pick";
import { fakeEmail } from "./fake";
import { createSesEmail } from "./ses";
import type { EmailProvider } from "./types";

export type { EmailProvider, EmailTemplates, TemplateName } from "./types";
export const email: EmailProvider = pickAdapter(
  "email",
  env.EMAIL_PROVIDER,
  {
    fake: () => fakeEmail,
    // env-schema guarantees EMAIL_FROM when EMAIL_PROVIDER=ses.
    ses: () =>
      createSesEmail({
        client: new SESv2Client({ region: env.AWS_REGION }),
        from: env.EMAIL_FROM as string,
        replyTo: env.EMAIL_REPLY_TO,
        appUrl: env.APP_URL,
      }),
  },
  env.NODE_ENV,
);
