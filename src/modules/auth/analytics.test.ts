import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { track, jar, userAgent } = vi.hoisted(() => ({
  track: vi.fn(),
  jar: new Map<string, string>(),
  userAgent: { value: null as string | null },
}));
vi.mock("@/integrations/analytics", () => ({ analytics: { track } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined) }),
  headers: async () => new Headers(userAgent.value ? { "user-agent": userAgent.value } : {}),
}));

import { logger } from "@/lib/logger";
import { analyticsUserId, resolveActor, sendEvent, VISITOR_COOKIE } from "./analytics";

const VISITOR = "0123456789abcdef0123456789abcdef";
const nobody = async () => null;
const guest = async () => ({ userId: "guest-1", isGuest: true });
const learner = async () => ({ userId: "user-1", isGuest: false });
const ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";

beforeEach(() => {
  jar.clear();
  userAgent.value = null;
  track.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("resolveActor (D111)", () => {
  it("is the browser for an anonymous visitor, never the raw cookie, with coarse device context", async () => {
    jar.set(VISITOR_COOKIE, VISITOR);
    userAgent.value = ANDROID;
    const actor = await resolveActor({}, nobody);
    expect(actor).toEqual({
      deviceId: expect.stringMatching(/^[a-f0-9]{32}$/),
      deviceType: "mobile",
      os: "Android",
      visitorType: "anonymous",
    });
    expect(actor.deviceId).not.toBe(VISITOR);
  });

  it("keeps a guest as a device only (a guest id would cut the funnel at the report gate)", async () => {
    jar.set(VISITOR_COOKIE, VISITOR);
    const actor = await resolveActor({}, guest);
    expect(actor.userId).toBeUndefined();
    expect(actor.visitorType).toBe("guest");
  });

  it("adds the learner's hashed id when logged in, the same id every time", async () => {
    jar.set(VISITOR_COOKIE, VISITOR);
    const actor = await resolveActor({}, learner);
    expect(actor).toMatchObject({ visitorType: "learner", userId: analyticsUserId("user-1") });
    expect(actor.userId).not.toBe("user-1");
    expect(analyticsUserId("user-1")).toBe(analyticsUserId("user-1"));
    expect(actor.deviceId).toBe((await resolveActor({}, nobody)).deviceId);
  });

  it("takes a verified user id from the caller (webhook): no browser, so no device or user-agent context", async () => {
    userAgent.value = "Razorpay-Webhook/v1";
    const lookup = vi.fn(learner);
    expect(await resolveActor({ userId: "user-1" }, lookup)).toEqual({
      userId: analyticsUserId("user-1"),
      visitorType: "learner",
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("uses the visitor id the events endpoint has just set, and ignores a malformed cookie", async () => {
    jar.set(VISITOR_COOKIE, "not-ours");
    expect((await resolveActor({}, nobody)).deviceId).toBeUndefined();
    expect((await resolveActor({ visitorId: VISITOR }, nobody)).deviceId).toMatch(/^[a-f0-9]{32}$/);
  });

  it("survives a failing session lookup (counted as anonymous)", async () => {
    const actor = await resolveActor({}, () => Promise.reject(new Error("db down")));
    expect(actor).toEqual({ visitorType: "anonymous" });
  });
});

describe("sendEvent: analytics never hurts the learner's request", () => {
  it("sends the event with the resolved actor", async () => {
    jar.set(VISITOR_COOKIE, VISITOR);
    sendEvent(learner, "lead_created", { source: "home" });
    await vi.waitFor(() => expect(track).toHaveBeenCalledOnce());
    expect(track).toHaveBeenCalledWith(expect.objectContaining({ userId: analyticsUserId("user-1") }), "lead_created", {
      source: "home",
    });
  });

  it("returns at once, and logs (never throws) a failing analytics call", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    track.mockImplementation(() => {
      throw new Error("analytics down");
    });
    expect(sendEvent(nobody, "chat_retake", {})).toBeUndefined();
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("analytics event failed", { event: "chat_retake", errorName: "Error" }),
    );

    track.mockReset().mockRejectedValue(new Error("analytics down"));
    expect(() => sendEvent(nobody, "chat_retake", {})).not.toThrow();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
  });
});
