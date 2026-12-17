// Integration test for the reviewer login (D119): real Better Auth + real Postgres, only SMS and Next's cookies faked.
// Run with: npm run test:int
import { beforeEach, describe, expect, it, vi } from "vitest";

const { jar, sentCodes, nextHeaders } = vi.hoisted(() => {
  try {
    process.loadEnvFile();
  } catch {
    // no .env: rely on the real environment
  }
  process.env.ADMIN_PHONES = "9000000001";
  process.env.REVIEWER_PHONE = "+919999900001";
  process.env.REVIEWER_OTP = "424242";
  process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
  const jar = new Map<string, string>();
  return {
    jar,
    sentCodes: [] as { phone: string; code: string }[],
    nextHeaders: {
      headers: async () =>
        new Headers({
          cookie: [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; "),
          "x-forwarded-for": "203.0.113.5",
        }),
      cookies: async () => ({
        get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
        set: (name: string, value: string, opts?: { maxAge?: number }) => {
          if (value === "" || opts?.maxAge === 0) jar.delete(name);
          else jar.set(name, value);
        },
      }),
    },
  };
});

vi.mock("next/headers", () => nextHeaders);
vi.mock("next/headers.js", () => nextHeaders);
vi.mock("@/integrations/sms", () => ({
  sms: {
    sendOtp: vi.fn(async (phone: string, code: string) => {
      sentCodes.push({ phone, code });
    }),
  },
}));

import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { sendOtp, verifyOtp } from "./actions";
import { SMS_TOTAL_KEY } from "./repo";
import { authOtpThrottle } from "./schema";
import { getSession } from "./service";

const CAPTCHA = "XXXX.DUMMY.TOKEN.XXXX";
const REVIEWER = "9999900001";
const OTHER = "9876543210";
const FIXED = "424242";

beforeEach(async () => {
  jar.clear();
  sentCodes.length = 0;
  await db.execute(
    sql`truncate auth_user, auth_session, auth_account, auth_verification, auth_rate_limit, auth_otp_throttle cascade`,
  );
});

// The shared SMS spend counter has a row only after a real SMS send was counted against it.
const smsBudgetUsed = async () =>
  (await db.select().from(authOtpThrottle).where(eq(authOtpThrottle.phoneHash, SMS_TOTAL_KEY))).length;

describe("reviewer login", () => {
  it("logs in with the fixed code, sends no SMS and is a learner", async () => {
    expect((await sendOtp({ phone: REVIEWER, captchaToken: CAPTCHA })).ok).toBe(true);
    expect(sentCodes).toHaveLength(0);
    expect((await verifyOtp({ phone: REVIEWER, code: FIXED })).ok).toBe(true);
    const session = await getSession();
    expect(session?.role).toBe("learner");
    expect(await smsBudgetUsed()).toBe(0);
  });

  it("never lets the fixed code in for another number", async () => {
    expect((await sendOtp({ phone: OTHER, captchaToken: CAPTCHA })).ok).toBe(true);
    expect(sentCodes).toHaveLength(1); // a normal number still gets its SMS
    expect(sentCodes[0]!.code).not.toBe(FIXED);
    expect(await smsBudgetUsed()).toBe(1); // a normal number still spends the budget
    const result = await verifyOtp({ phone: OTHER, code: FIXED });
    expect(result.ok).toBe(false);
  });

  it("can ask for a code again at once, many times (no cooldown, no daily cap)", async () => {
    for (let i = 0; i < 8; i++) {
      expect((await sendOtp({ phone: REVIEWER, captchaToken: CAPTCHA })).ok).toBe(true);
    }
    expect((await verifyOtp({ phone: REVIEWER, code: FIXED })).ok).toBe(true);
  });

  it("is never locked by wrong codes, and a new send brings the fixed code back", async () => {
    expect((await sendOtp({ phone: REVIEWER, captchaToken: CAPTCHA })).ok).toBe(true);
    for (let i = 0; i < 7; i++) {
      const wrong = await verifyOtp({ phone: REVIEWER, code: "000000" });
      expect(wrong.ok).toBe(false);
      if (!wrong.ok) expect(wrong.code).not.toBe("locked");
    }
    expect((await sendOtp({ phone: REVIEWER, captchaToken: CAPTCHA })).ok).toBe(true);
    expect((await verifyOtp({ phone: REVIEWER, code: FIXED })).ok).toBe(true);
  });
});
