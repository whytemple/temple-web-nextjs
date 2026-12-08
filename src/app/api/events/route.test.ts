import { beforeEach, describe, expect, it, vi } from "vitest";

const { trackEvent, courseExists, jar, reqHeaders } = vi.hoisted(() => ({
  trackEvent: vi.fn(),
  courseExists: vi.fn(async (slug: string) => slug === "data-basics"),
  jar: { values: new Map<string, string>(), set: vi.fn() },
  reqHeaders: { value: new Headers() },
}));
vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.value,
  cookies: async () => ({
    get: (name: string) => (jar.values.has(name) ? { value: jar.values.get(name) } : undefined),
    set: jar.set,
  }),
}));
vi.mock("@/modules/auth/service", async () => {
  const visitor = await import("@/modules/auth/analytics");
  return {
    trackEvent,
    VISITOR_COOKIE: visitor.VISITOR_COOKIE,
    isVisitorId: visitor.isVisitorId,
    newVisitorId: visitor.newVisitorId,
    visitorCookieOptions: visitor.visitorCookieOptions,
  };
});
vi.mock("@/modules/catalog/service", () => ({ courseExists }));
vi.mock("@/lib/env", () => ({ env: { TRUSTED_PROXY_HOPS: 1, NODE_ENV: "test" } }));
vi.mock("@/integrations/analytics", () => ({ analytics: { track: vi.fn() } }));

import { POST } from "./route";

const VISITOR = "0123456789abcdef0123456789abcdef";
const PHONE_UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";

function call(body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  reqHeaders.value = new Headers({
    "sec-fetch-site": "same-origin",
    host: "temple.example",
    "user-agent": PHONE_UA,
    "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 250)}`,
    ...headers,
  });
  return POST(new Request("http://temple.example/api/events", { method: "POST", body: text }));
}

beforeEach(() => {
  trackEvent.mockReset();
  jar.set.mockReset();
  jar.values.clear();
});

describe("POST /api/events (D111)", () => {
  it("records a page view with the traffic source, and makes the visitor cookie on the first one", async () => {
    const res = await call({ type: "page", path: "/", referrer: "https://www.google.com/" });
    expect(res.status).toBe(204);
    expect(jar.set).toHaveBeenCalledWith("visitor_id", expect.stringMatching(/^[a-f0-9]{32}$/), expect.anything());
    const visitorId = jar.set.mock.calls[0]![1];
    expect(trackEvent).toHaveBeenCalledWith("page_viewed", { page: "home", trafficSource: "search" }, { visitorId });
  });

  it("keeps an existing visitor cookie", async () => {
    jar.values.set("visitor_id", VISITOR);
    await call({ type: "page", path: "/learn" });
    expect(jar.set).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith(
      "page_viewed",
      { page: "courses", trafficSource: "direct" },
      { visitorId: VISITOR },
    );
  });

  it("sends a course id only for a course in the catalog", async () => {
    await call({ type: "page", path: "/learn/data-basics" });
    expect(trackEvent).toHaveBeenLastCalledWith(
      "page_viewed",
      expect.objectContaining({ page: "course", courseId: "data-basics" }),
      expect.anything(),
    );
    await call({ type: "page", path: "/learn/rahul-sharma-9876543210" });
    expect(trackEvent).toHaveBeenLastCalledWith(
      "page_viewed",
      { page: "other", trafficSource: "direct" },
      expect.anything(),
    );
  });

  it("records a tagged call-to-action with the page it was on", async () => {
    await call({ type: "cta", cta: "course_buy", path: "/learn/data-basics" });
    expect(trackEvent).toHaveBeenCalledWith("cta_clicked", { cta: "course_buy", page: "course" }, expect.anything());
  });

  it("refuses an unknown CTA id, junk, and an oversized body", async () => {
    expect((await call({ type: "cta", cta: "my name is Asha", path: "/" })).status).toBe(400);
    expect((await call("not json")).status).toBe(400);
    expect((await call({ type: "page", path: "/", referrer: "x".repeat(3000) })).status).toBe(413);
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("refuses calls from other sites", async () => {
    expect((await call({ type: "page", path: "/" }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("drops bots and admin screens without an event", async () => {
    expect((await call({ type: "page", path: "/" }, { "user-agent": "Googlebot/2.1" })).status).toBe(204);
    expect((await call({ type: "page", path: "/admin/users" })).status).toBe(204);
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("caps one visitor at 60 events a minute", async () => {
    jar.values.set("visitor_id", "fedcba9876543210fedcba9876543210");
    const statuses = [];
    for (let i = 0; i < 61; i++) statuses.push((await call({ type: "cta", cta: "nav_login", path: "/" })).status);
    expect(statuses.filter((s) => s === 204)).toHaveLength(60);
    expect(statuses.at(-1)).toBe(429);
  });
});
