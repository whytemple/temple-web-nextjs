import { SendEmailCommand, type SESv2Client } from "@aws-sdk/client-sesv2";
import { brand } from "@/config/brand";
import { renderEmail } from "./templates";
import type { EmailProvider } from "./types";

export type SesEmailOptions = {
  client: SESv2Client;
  /** A sender address SES has verified (the address itself, or its whole domain). */
  from: string;
  /** Where a reply goes, when it should not go to `from` (e.g. a support inbox). */
  replyTo?: string;
  /** Base URL for links in the emails. */
  appUrl: string;
};

/**
 * Amazon SES adapter (D55): renders our template and sends it with the SES v2 SendEmail call. Credentials come from the
 * SDK's own chain (.env locally, the task role on ECS), as for S3.
 *
 * A failure is rethrown with only the SES error name ("MessageRejected", "TooManyRequestsException"...). The original
 * message is dropped on purpose: SES puts the recipient address in it, and the queue stores a failed job's error in
 * the database. The job then logs the error name and the queue retries.
 */
export function createSesEmail({ client, from, replyTo, appUrl }: SesEmailOptions): EmailProvider {
  const fromHeader = `"${brand.name}" <${from}>`;
  return {
    async send(template, to, data) {
      const { subject, text, html } = renderEmail(template, data, { appUrl });
      try {
        await client.send(
          new SendEmailCommand({
            FromEmailAddress: fromHeader,
            Destination: { ToAddresses: [to] },
            ...(replyTo ? { ReplyToAddresses: [replyTo] } : {}),
            Content: {
              Simple: {
                Subject: { Data: subject, Charset: "UTF-8" },
                Body: { Text: { Data: text, Charset: "UTF-8" }, Html: { Data: html, Charset: "UTF-8" } },
              },
            },
          }),
        );
      } catch (err) {
        const name = err instanceof Error && err.name ? err.name : "UnknownError";
        const safe = new Error(`SES could not send the ${template} email (${name})`);
        safe.name = name;
        throw safe;
      }
    },
  };
}
