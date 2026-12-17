import { describe, expect, it, vi } from "vitest";

// reviewer.ts reads the real env by default; these tests pass their own, so the real one is not needed.
vi.mock("@/lib/env", () => ({ env: {} }));

import { isReviewerPhone, reviewerEnabled, reviewerStoredValue } from "./reviewer";

const on = { REVIEWER_PHONE: "+919999900001", REVIEWER_OTP: "123456" };

describe("reviewer login config", () => {
  it("is off unless both variables are set", () => {
    expect(reviewerEnabled({})).toBe(false);
    expect(reviewerEnabled({ REVIEWER_PHONE: on.REVIEWER_PHONE })).toBe(false);
    expect(reviewerEnabled({ REVIEWER_OTP: on.REVIEWER_OTP })).toBe(false);
    expect(reviewerEnabled({ REVIEWER_PHONE: "", REVIEWER_OTP: "" })).toBe(false);
    expect(reviewerEnabled(on)).toBe(true);
  });

  it("matches only the exact reviewer number", () => {
    expect(isReviewerPhone("+919999900001", on)).toBe(true);
    expect(isReviewerPhone("+919999900002", on)).toBe(false);
    expect(isReviewerPhone("+919999900001", {})).toBe(false);
  });

  it("stores the fixed code in Better Auth's code:attempts form", () => {
    expect(reviewerStoredValue(on)).toBe("123456:0");
  });
});
