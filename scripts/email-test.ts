// Dev check of the real email adapter (D55). Sends ONE sample email of each template to the address you give, with
// made-up data (no real learner or lead), so you can see SES work and how the emails look.
//   npm run email:test -- you@example.com
// Needs EMAIL_PROVIDER=ses, EMAIL_FROM (a verified sender) and AWS keys in .env. While the SES account is in the
// sandbox, the TO address must be verified in SES as well. It never prints the address.
import { z } from "zod";
import { parseEnv } from "@/lib/env-schema";

const env = parseEnv();
if (env.NODE_ENV === "production") {
  console.error("email:test refuses to run in production");
  process.exit(1);
}
if (env.EMAIL_PROVIDER !== "ses") {
  console.error("Set EMAIL_PROVIDER=ses in .env first (it is", env.EMAIL_PROVIDER + ")");
  process.exit(1);
}

async function main() {
  const to = z.email().safeParse(process.argv[2]);
  if (!to.success) throw new Error("usage: npm run email:test -- you@example.com");
  const { email } = await import("@/integrations/email");

  await email.send("receipt", to.data, {
    orderId: "00000000-0000-4000-8000-000000000000",
    items: [{ title: "Sample course (test email)", amountPaise: 179900 }],
    totalPaise: 179900,
  });
  console.log("SENT  receipt");

  await email.send("callback_alert", to.data, {
    leadId: "00000000-0000-4000-8000-000000000000",
    reportId: null,
    source: "home",
    hasReport: false,
    phone: "+91 90000 00000",
    requestedAt: new Date().toISOString(),
    preferredTime: "morning",
    age: null,
    activity: null,
    topInterests: [],
  });
  console.log("SENT  callback_alert");
  console.log("\nCheck the inbox (and the spam folder). Both emails are samples, not real orders or leads.");
}

main().catch((err: unknown) => {
  // The adapter rethrows with the SES error name only (e.g. MessageRejected = an address is not verified yet).
  console.error("FAILED:", err instanceof Error ? `${err.name}: ${err.message}` : "unknown error");
  process.exit(1);
});
