import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeEmail } from "./fake";

afterEach(() => vi.restoreAllMocks());

describe("fake email adapter", () => {
  it("never writes the address or a phone number to the log", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await fakeEmail.send("callback_alert", "team@example.com", {
      leadId: "lead-1",
      reportId: null,
      source: "home",
      hasReport: false,
      phone: "+919876543210",
      requestedAt: "2026-12-16T10:00:00.000Z",
      preferredTime: null,
      age: null,
      activity: null,
      topInterests: [],
    });
    const out = log.mock.calls.flat().join(" ");
    expect(out).toContain("callback_alert");
    expect(out).not.toContain("team@example.com");
    expect(out).not.toContain("9876543210");
  });
});
