// PRIVATE to modules/auth. The only file that configures Better Auth. Other modules use service.ts.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, anonymous, captcha, phoneNumber } from "better-auth/plugins";
import { sms } from "@/integrations/sms";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  ADMIN_SIGNIN_IP_PER_MIN,
  GUEST_IP_PER_HOUR,
  IP_HOURLY_CAP,
  OTP_EXPIRES_SEC,
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  SESSION_SEC,
  smsDailyCap,
} from "./limits";
import { SEND_FAILED, THROTTLED } from "./errors";
import { normalizePhone } from "@/lib/phone";
import { linkGuest, reserveSend, reserveWindow, SMS_TOTAL_KEY } from "./repo";
import { isReviewerPhone, reviewerEnabled, reviewerStoredValue } from "./reviewer";
import { roleForPhone } from "./roles";
import { authAccount, authRateLimit, authSession, authUser, authVerification } from "./schema";

// D119: say it on every boot while the fixed-code login is on, so it is never left on by mistake. No number in the log.
if (reviewerEnabled() && process.env.NEXT_PHASE !== "phase-production-build") {
  logger.warn(
    "reviewer login is ON: one number accepts a fixed OTP (remove REVIEWER_PHONE and REVIEWER_OTP when done)",
  );
}

export const auth = betterAuth({
  baseURL: env.APP_URL,
  secret: env.AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: authUser,
      session: authSession,
      account: authAccount,
      verification: authVerification,
      rateLimit: authRateLimit,
    },
  }),

  session: { expiresIn: SESSION_SEC, updateAge: 24 * 60 * 60 },

  // Admin email + password (D77). Sign-up is OFF: accounts are made only by scripts/create-admin.ts, so nobody can
  // register themselves. Learners never have a password.
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: ADMIN_PASSWORD_MIN_LENGTH },

  user: {
    additionalFields: {
      // PII: optional real email. The built-in `email` column holds a placeholder (see getTempEmail).
      contactEmail: { type: "string", required: false, input: false },
    },
  },

  // Rate limits are per IP + path. Per-number rules (cooldown, daily cap, lock) live in repo.ts/limits.ts.
  rateLimit: {
    enabled: true, // off by default in development
    storage: "database",
    customRules: {
      // Real cap in production; loose in dev/test so repeated manual and Playwright logins from one IP still work.
      "/phone-number/send-otp": { window: 60 * 60, max: env.NODE_ENV === "production" ? IP_HOURLY_CAP : 100 },
      "/phone-number/verify": { window: 60, max: 20 },
      "/sign-in/email": { window: 60, max: env.NODE_ENV === "production" ? ADMIN_SIGNIN_IP_PER_MIN : 100 },
      "/sign-in/anonymous": { window: 60 * 60, max: env.NODE_ENV === "production" ? GUEST_IP_PER_HOUR : 100 },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Allow-listed numbers become admins at sign-up; verifyOtp re-syncs the role on every login.
        before: async (user) => {
          const { phoneNumber: phone, isAnonymous } = user as { phoneNumber?: string; isAnonymous?: boolean };
          // The anonymous plugin turns an empty name into "Anonymous"; a guest has NO name until the quiz asks for it,
          // or the quiz would skip its name step and "Anonymous" would be copied onto the real profile (D80).
          return { data: { ...user, role: roleForPhone(phone), ...(isAnonymous ? { name: "" } : {}) } };
        },
      },
    },
  },

  plugins: [
    phoneNumber({
      otpLength: OTP_LENGTH,
      expiresIn: OTP_EXPIRES_SEC,
      allowedAttempts: OTP_MAX_ATTEMPTS,
      // +91 only (D64 #1). actions.ts normalises first, so a valid number always equals its normal form.
      phoneNumberValidator: (phone) => normalizePhone(phone) === phone,
      // Runs after the bot check. Records the send against the per-number limits, then delivers the code.
      // Awaited on purpose: if the SMS provider fails, the learner sees `send_failed` (D64).
      sendOTP: async ({ phoneNumber: phone, code }, ctx) => {
        // D119: the reviewer number gets a fixed code and no SMS, no daily budget and no per-number limit. The plugin has just
        // stored a random code under this number; replace it with the fixed one, so its own verify, expiry and attempt
        // count keep working. The bot check and the IP and device limits already ran before this hook.
        if (isReviewerPhone(phone)) {
          const adapter = ctx?.context.internalAdapter;
          if (!adapter) throw APIError.from("INTERNAL_SERVER_ERROR", { code: SEND_FAILED, message: "send_failed" });
          // Better Auth 1.7.16+ stores the code under a namespaced key (the fix for GHSA-q747-mqgr-4gh7), not the bare number.
          const identifier = `phone-number-otp-${phone}`;
          await adapter.deleteVerificationByIdentifier(identifier);
          await adapter.createVerificationValue({
            identifier,
            value: reviewerStoredValue(),
            expiresAt: new Date(Date.now() + OTP_EXPIRES_SEC * 1000),
          });
          return;
        }
        // Spend cutoff first (D74): when the day's budget is used up, nobody gets a code, and the number's own count is not burned.
        const budget = await reserveWindow(SMS_TOTAL_KEY, smsDailyCap(env.NODE_ENV, env.SMS_DAILY_CAP), new Date());
        if (!budget.ok) {
          logger.warn("sms daily cap reached: no codes are sent until the window ends");
          throw APIError.from("TOO_MANY_REQUESTS", {
            code: THROTTLED,
            message: `sms_cutoff:${budget.retryAfterSec}`,
          });
        }
        const reserved = await reserveSend(phone, new Date());
        if (!reserved.ok) {
          throw APIError.from("TOO_MANY_REQUESTS", {
            code: THROTTLED,
            message: `${reserved.code}:${reserved.retryAfterSec}`,
          });
        }
        try {
          await sms.sendOtp(phone, code);
        } catch (err) {
          logger.error("sms send failed", { error: err }); // no phone number in the log
          throw APIError.from("INTERNAL_SERVER_ERROR", { code: SEND_FAILED, message: "send_failed" });
        }
      },
      signUpOnVerification: {
        // PII: placeholder only; `.invalid` is a reserved domain, so nothing is ever delivered.
        getTempEmail: (phone) => `${phone.replace("+", "")}@phone.invalid`,
        getTempName: () => "", // the name is collected in the chat (profile), not at login
      },
    }),
    // Guests (D80). The guest row is NOT deleted when it links (disableDeleteAnonymousUser): other modules re-point their
    // rows to the real user first, and the worker deletes old guests later. The name is "" like a new phone user.
    anonymous({
      generateName: () => "",
      disableDeleteAnonymousUser: true,
      onLinkAccount: async ({ anonymousUser, newUser }) => {
        await linkGuest(anonymousUser.user.id, newUser.user.id);
      },
    }),
    admin({ defaultRole: "learner", adminRoles: ["admin"] }),
    // Bot check on OTP send, the admin password sign-in and the guest sign-in. The default endpoint list does not cover phone OTP.
    captcha({
      provider: "cloudflare-turnstile",
      secretKey: env.TURNSTILE_SECRET_KEY ?? "",
      endpoints: ["/phone-number/send-otp", "/sign-in/email", "/sign-in/anonymous"],
    }),
    nextCookies(), // must be last: lets server actions set the session cookie
  ],
});

export type Auth = typeof auth;
