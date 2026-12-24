import { z } from "zod";
import { normalizePhone, parsePhoneList } from "./phone";

/**
 * Pure env schema + parser (no side effects), so it can be unit-tested without real env vars.
 * Provider switches default to `fake` so dev needs no keys.
 */
const provider = (real: string[], fallback = "fake") =>
  z.enum(["fake", ...real] as [string, ...string[]]).default(fallback);

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_URL: z.url().default("http://localhost:3000"),
    DATABASE_URL: z.string().min(1),

    // Auth (Better Auth + Turnstile bot check). Required in production only (see parseEnv).
    AUTH_SECRET: z.string().min(32).optional(),
    TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
    // Comma-separated +91 numbers that get the admin role when they log in (D64 #9)
    ADMIN_PHONES: z.string().optional(),
    // Reviewer login (D119, docs/specs/reviewer-login.md): ONE +91 number whose OTP is the fixed code below, so a payment
    // gateway reviewer can log in while real SMS is not live. On only when both are set. Remove both once SMS works.
    REVIEWER_PHONE: z.string().optional(),
    REVIEWER_OTP: z.string().optional(),

    // D107: the key of the HMAC that locks an institution code to a student's mobile (offer_codes.phone_key). Required in
    // production. NOT AUTH_SECRET on purpose: that one may be rotated after a leak, while rotating THIS key breaks every
    // locked code (we never stored the numbers, so we cannot rehash them). Never rotate it while list codes are live; if it
    // leaks: rotate, cancel the unused list codes and upload the lists again (docs/specs/institution-phone-lists.md).
    PHONE_MATCH_KEY: z.string().min(32).optional(),

    // Where the instant "new callback request" email goes (E6-S3). One team address for now (open question #4668).
    // Optional on purpose: the address is not decided yet. Without it the alert job fails loudly and is retried, and the
    // lead is still saved. Make it required in production once the client gives the address.
    CALLBACK_ALERT_EMAIL: z.email().optional(),

    // Most OTP SMS we send in a rolling day, all learners together (D74). Production defaults to 5000; elsewhere it is off.
    SMS_DAILY_CAP: z.coerce.number().int().positive().optional(),

    // How many of our proxies sit in front of the app and append to x-forwarded-for: 1 = ALB only, 2 = CloudFront + ALB.
    // The client IP for logged-out rate limits is read that many entries from the end (src/lib/client-ip.ts).
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),

    // Chat: inactivity before a session counts as lost (decision D58)
    CHAT_INACTIVITY_MINUTES: z.coerce.number().int().positive().default(30),

    // Chat: minutes before "Start again" is offered after a self-harm phrase ended the quiz (helpline stop)
    CHAT_STOP_COOLDOWN_MINUTES: z.coerce.number().int().positive().default(30),

    // Chat: days without an answer before an unfinished attempt can no longer be continued (decision D75)
    CHAT_RESUME_DAYS: z.coerce.number().int().positive().default(30),

    // Where the phone check sits (D78): "before_report" = anyone can take the quiz and the report is behind the phone gate;
    // "before_chat" = login first, as before. One value, so the position can follow the design.
    REPORT_GATE: z.enum(["before_report", "before_chat"]).default("before_report"),

    // Phase 1B "TEMPLE Pass" screens (P1B boards on the V5 canvas). Display only: "on" shows the Pass page, the Pass
    // checkout screens and Enroll in place of Buy now. There is no Pass backend yet, so the Pass cannot be paid for and
    // per-course buying is hidden while it is on. Keep "off" in production until the Pass backend ships.
    PASS_UI: z.enum(["off", "on"]).default("off"),

    // Integration adapters (src/integrations). Add vendor names as adapters land.
    SMS_PROVIDER: provider(["msg91"]),
    // MSG91 (Flow API). Required when SMS_PROVIDER=msg91. The sender id, entity (PE) id and DLT template id live in the
    // MSG91 panel on the template, not here. MSG91_OTP_VAR must match the template variable (##otp##) exactly: it is case-sensitive.
    MSG91_AUTH_KEY: z.string().min(1).optional(),
    MSG91_TEMPLATE_ID: z.string().min(1).optional(),
    MSG91_OTP_VAR: z.string().min(1).default("otp"),
    MSG91_BASE_URL: z.url().default("https://control.msg91.com"),
    PAYMENTS_PROVIDER: provider(["razorpay"]),
    // Razorpay (D92, D99). Required when PAYMENTS_PROVIDER=razorpay. None is NEXT_PUBLIC_: the key id reaches the
    // browser only inside the checkout params the server hands out; the two secrets never leave the server.
    RAZORPAY_KEY_ID: z.string().min(1).optional(),
    RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
    VIDEO_PROVIDER: provider(["s3"]),
    // Video on AWS (D95). Used when VIDEO_PROVIDER=s3. Credentials are not here on purpose: the AWS SDK reads
    // AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY from .env locally and the task role on ECS.
    AWS_REGION: z.string().min(1).default("ap-south-1"),
    VIDEO_BUCKET: z.string().min(1).optional(),
    // CloudFront in front of the bucket. All three together, or none (none = S3 presigned links, dev only).
    VIDEO_CDN_BASE_URL: z.url().optional(),
    CLOUDFRONT_KEY_PAIR_ID: z.string().min(1).optional(),
    // The private key PEM. In .env it is one line with "\n" for line breaks, or the whole PEM base64-encoded.
    CLOUDFRONT_PRIVATE_KEY: z.string().min(1).optional(),
    // Dev only (ignored in production): which MP4 the fake video adapter plays. Put a file in public/sample/.
    FAKE_VIDEO_SAMPLE_URL: z.string().startsWith("/").optional(),
    STORAGE_PROVIDER: provider(["s3"]),
    // Bucket for resource files. Optional: defaults to the video bucket (one private bucket, D95). Needed when STORAGE_PROVIDER=s3.
    STORAGE_BUCKET: z.string().min(1).optional(),
    EMAIL_PROVIDER: provider([]),
    ANALYTICS_PROVIDER: provider([]),
    QUEUE_PROVIDER: provider(["pgboss"], "pgboss"),
  })
  .superRefine((env, ctx) => {
    const reviewerPhone = env.REVIEWER_PHONE?.trim();
    const reviewerOtp = env.REVIEWER_OTP?.trim();
    if (reviewerPhone || reviewerOtp) {
      if (!reviewerPhone)
        ctx.addIssue({ code: "custom", path: ["REVIEWER_PHONE"], message: "required when REVIEWER_OTP is set" });
      else if (normalizePhone(reviewerPhone) !== reviewerPhone)
        ctx.addIssue({ code: "custom", path: ["REVIEWER_PHONE"], message: "must be a +91 number like +919876543210" });
      else if (parsePhoneList(env.ADMIN_PHONES).has(reviewerPhone))
        ctx.addIssue({ code: "custom", path: ["REVIEWER_PHONE"], message: "must not be in ADMIN_PHONES" });
      if (!reviewerOtp)
        ctx.addIssue({ code: "custom", path: ["REVIEWER_OTP"], message: "required when REVIEWER_PHONE is set" });
      else if (!/^\d{6}$/.test(reviewerOtp))
        ctx.addIssue({ code: "custom", path: ["REVIEWER_OTP"], message: "must be exactly 6 digits" });
    }
    if (env.VIDEO_PROVIDER === "s3") {
      if (!env.VIDEO_BUCKET)
        ctx.addIssue({ code: "custom", path: ["VIDEO_BUCKET"], message: "required when VIDEO_PROVIDER=s3" });
      const cdl = ["VIDEO_CDN_BASE_URL", "CLOUDFRONT_KEY_PAIR_ID", "CLOUDFRONT_PRIVATE_KEY"] as const;
      const set = cdl.filter((k) => env[k]);
      // Half a CloudFront setup is a mistake in every environment; none is allowed outside production only.
      if (set.length > 0 || env.NODE_ENV === "production") {
        for (const key of cdl) {
          if (!env[key]) {
            const why =
              env.NODE_ENV === "production"
                ? "required in production when VIDEO_PROVIDER=s3"
                : "set all three CloudFront variables or none";
            ctx.addIssue({ code: "custom", path: [key], message: why });
          }
        }
      }
    }
    if (env.STORAGE_PROVIDER === "s3" && !env.STORAGE_BUCKET && !env.VIDEO_BUCKET) {
      ctx.addIssue({
        code: "custom",
        path: ["STORAGE_BUCKET"],
        message: "required when STORAGE_PROVIDER=s3 (or set VIDEO_BUCKET)",
      });
    }
    if (env.SMS_PROVIDER === "msg91") {
      for (const key of ["MSG91_AUTH_KEY", "MSG91_TEMPLATE_ID"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: "required when SMS_PROVIDER=msg91" });
      }
    }
    if (env.PAYMENTS_PROVIDER === "razorpay") {
      for (const key of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"] as const) {
        if (!env[key])
          ctx.addIssue({ code: "custom", path: [key], message: "required when PAYMENTS_PROVIDER=razorpay" });
      }
    }
    if (env.NODE_ENV !== "production") return;
    for (const key of ["AUTH_SECRET", "PHONE_MATCH_KEY", "TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"] as const) {
      if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: "required in production" });
    }
  });

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment:\n${problems}\nSee .env.example.`);
  }
  return result.data;
}
