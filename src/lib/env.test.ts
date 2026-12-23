import { describe, expect, it } from "vitest";
import { parseEnv } from "./env-schema";

describe("parseEnv", () => {
  it("applies defaults and keeps providers on fake", () => {
    const env = parseEnv({ DATABASE_URL: "postgres://x" });
    expect(env.CHAT_INACTIVITY_MINUTES).toBe(30);
    expect(env.CHAT_RESUME_DAYS).toBe(30);
    expect(env.CHAT_STOP_COOLDOWN_MINUTES).toBe(30);
    expect(env.SMS_PROVIDER).toBe("fake");
    expect(env.NODE_ENV).toBe("development");
  });
  it("reads the optional SMS daily cap and rejects a bad one", () => {
    expect(parseEnv({ DATABASE_URL: "x" }).SMS_DAILY_CAP).toBeUndefined();
    expect(parseEnv({ DATABASE_URL: "x", SMS_DAILY_CAP: "500" }).SMS_DAILY_CAP).toBe(500);
    expect(() => parseEnv({ DATABASE_URL: "x", SMS_DAILY_CAP: "0" })).toThrow(/SMS_DAILY_CAP/);
  });
  it("fails fast with a readable message when required config is missing", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });
  it("needs auth keys in production only", () => {
    expect(() => parseEnv({ DATABASE_URL: "x" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", NODE_ENV: "production" })).toThrow(/AUTH_SECRET/);
  });
  it("needs the phone match key in production only, and refuses a short one (D107)", () => {
    const prod = {
      DATABASE_URL: "x",
      NODE_ENV: "production",
      AUTH_SECRET: "a".repeat(32),
      TURNSTILE_SITE_KEY: "s",
      TURNSTILE_SECRET_KEY: "t",
    };
    expect(() => parseEnv(prod)).toThrow(/PHONE_MATCH_KEY: required in production/);
    expect(() => parseEnv({ ...prod, PHONE_MATCH_KEY: "p".repeat(32) })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", PHONE_MATCH_KEY: "short" })).toThrow(/PHONE_MATCH_KEY/);
  });
  it("accepts a missing callback alert address, and rejects one that is not an email", () => {
    expect(() => parseEnv({ DATABASE_URL: "x" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", CALLBACK_ALERT_EMAIL: "team@example.com" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", CALLBACK_ALERT_EMAIL: "not-an-email" })).toThrow(/CALLBACK_ALERT_EMAIL/);
  });
  it("video s3 needs a bucket; CloudFront is all-three-or-none, and required in production", () => {
    const base = { DATABASE_URL: "x", VIDEO_PROVIDER: "s3" };
    expect(() => parseEnv(base)).toThrow(/VIDEO_BUCKET/);
    expect(parseEnv({ ...base, VIDEO_BUCKET: "b" }).AWS_REGION).toBe("ap-south-1");
    // dev: no CDN is fine (S3 presigned links), half a CDN is not
    expect(() => parseEnv({ ...base, VIDEO_BUCKET: "b", VIDEO_CDN_BASE_URL: "https://d1.cloudfront.net" })).toThrow(
      /CLOUDFRONT_KEY_PAIR_ID/,
    );
    const cdn = {
      VIDEO_CDN_BASE_URL: "https://d1.cloudfront.net",
      CLOUDFRONT_KEY_PAIR_ID: "K1",
      CLOUDFRONT_PRIVATE_KEY: "pem",
    };
    expect(() => parseEnv({ ...base, VIDEO_BUCKET: "b", ...cdn })).not.toThrow();
    // production: S3 without CloudFront is refused, so playback can never silently skip the CDN
    const prod = {
      ...base,
      VIDEO_BUCKET: "b",
      NODE_ENV: "production",
      AUTH_SECRET: "s".repeat(32),
      PHONE_MATCH_KEY: "p".repeat(32),
      TURNSTILE_SITE_KEY: "k",
      TURNSTILE_SECRET_KEY: "k",
    };
    expect(() => parseEnv(prod)).toThrow(/VIDEO_CDN_BASE_URL/);
    expect(() => parseEnv({ ...prod, ...cdn })).not.toThrow();
  });
  it("does not require video settings while the video provider is fake", () => {
    expect(() => parseEnv({ DATABASE_URL: "x", VIDEO_PROVIDER: "fake" })).not.toThrow();
  });
  it("storage s3 needs a bucket (its own or the video bucket); fake needs nothing", () => {
    expect(() => parseEnv({ DATABASE_URL: "x", STORAGE_PROVIDER: "fake" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", STORAGE_PROVIDER: "s3" })).toThrow(/STORAGE_BUCKET/);
    expect(() => parseEnv({ DATABASE_URL: "x", STORAGE_PROVIDER: "s3", STORAGE_BUCKET: "b" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", STORAGE_PROVIDER: "s3", VIDEO_BUCKET: "b" })).not.toThrow();
  });
  it("needs all three Razorpay keys only when payments run on Razorpay", () => {
    expect(() => parseEnv({ DATABASE_URL: "x" })).not.toThrow();
    expect(() => parseEnv({ DATABASE_URL: "x", PAYMENTS_PROVIDER: "razorpay" })).toThrow(/RAZORPAY_KEY_SECRET/);
    expect(() =>
      parseEnv({ DATABASE_URL: "x", PAYMENTS_PROVIDER: "razorpay", RAZORPAY_KEY_ID: "k", RAZORPAY_KEY_SECRET: "s" }),
    ).toThrow(/RAZORPAY_WEBHOOK_SECRET/);
    const env = parseEnv({
      DATABASE_URL: "x",
      PAYMENTS_PROVIDER: "razorpay",
      RAZORPAY_KEY_ID: "k",
      RAZORPAY_KEY_SECRET: "s",
      RAZORPAY_WEBHOOK_SECRET: "w",
    });
    expect(env.PAYMENTS_PROVIDER).toBe("razorpay");
  });
  it("email on SES needs a valid sender address; fake needs nothing (D55)", () => {
    expect(parseEnv({ DATABASE_URL: "x" }).EMAIL_PROVIDER).toBe("fake");
    expect(() => parseEnv({ DATABASE_URL: "x", EMAIL_PROVIDER: "ses" })).toThrow(/EMAIL_FROM/);
    expect(() => parseEnv({ DATABASE_URL: "x", EMAIL_PROVIDER: "ses", EMAIL_FROM: "not-an-email" })).toThrow(
      /EMAIL_FROM/,
    );
    expect(() => parseEnv({ DATABASE_URL: "x", EMAIL_REPLY_TO: "nope" })).toThrow(/EMAIL_REPLY_TO/);
    expect(() => parseEnv({ DATABASE_URL: "x", EMAIL_PROVIDER: "mailgun" })).toThrow(/EMAIL_PROVIDER/);
    const env = parseEnv({
      DATABASE_URL: "x",
      EMAIL_PROVIDER: "ses",
      EMAIL_FROM: "no-reply@example.com",
      EMAIL_REPLY_TO: "help@example.com",
    });
    expect(env.EMAIL_PROVIDER).toBe("ses");
    expect(env.EMAIL_FROM).toBe("no-reply@example.com");
  });
  it("rejects a non-numeric chat timeout", () => {
    expect(() => parseEnv({ DATABASE_URL: "x", CHAT_INACTIVITY_MINUTES: "soon" })).toThrow(/CHAT_INACTIVITY_MINUTES/);
  });
  it("reviewer login (D119): both or neither, a +91 number, 6 digits, never an admin", () => {
    const base = { DATABASE_URL: "x" };
    expect(parseEnv(base).REVIEWER_PHONE).toBeUndefined();
    expect(() => parseEnv({ ...base, REVIEWER_PHONE: "+919999900001", REVIEWER_OTP: "123456" })).not.toThrow();
    expect(() => parseEnv({ ...base, REVIEWER_PHONE: "+919999900001" })).toThrow(/REVIEWER_OTP/);
    expect(() => parseEnv({ ...base, REVIEWER_OTP: "123456" })).toThrow(/REVIEWER_PHONE/);
    expect(() => parseEnv({ ...base, REVIEWER_PHONE: "9999900001", REVIEWER_OTP: "123456" })).toThrow(/\+91 number/);
    expect(() => parseEnv({ ...base, REVIEWER_PHONE: "+919999900001", REVIEWER_OTP: "12345" })).toThrow(/6 digits/);
    expect(() =>
      parseEnv({
        ...base,
        REVIEWER_PHONE: "+919999900001",
        REVIEWER_OTP: "123456",
        ADMIN_PHONES: "+919876543210,+919999900001",
      }),
    ).toThrow(/ADMIN_PHONES/);
  });
});
