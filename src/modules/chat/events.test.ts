import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/auth/service", () => ({ trackEvent: vi.fn() }));

import { secondsBetween } from "./events";

// trackChat only hands over to auth's trackEvent; "never waits, never throws" is tested there (modules/auth/analytics.test.ts).

describe("secondsBetween", () => {
  it("rounds to whole seconds", () => {
    expect(secondsBetween(new Date(0), new Date(4400))).toBe(4);
    expect(secondsBetween(new Date(0), new Date(4600))).toBe(5);
  });

  it("is never negative", () => {
    expect(secondsBetween(new Date(5000), new Date(0))).toBe(0);
  });
});
