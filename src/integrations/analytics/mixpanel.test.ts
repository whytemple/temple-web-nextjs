import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { createMixpanelAnalytics, type MixpanelRegion } from "./mixpanel";

const ok = () => new Response(JSON.stringify({ status: 1, error: null }), { status: 200 });

function setup(region: MixpanelRegion = "us", reply: () => Promise<Response> | Response = ok) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => reply());
  const analytics = createMixpanelAnalytics({ token: "tok", region, fetch, now: () => 1_700_000_000_000 });
  return { analytics, fetch };
}

const sent = (fetch: ReturnType<typeof setup>["fetch"]) => {
  const [url, init] = fetch.mock.calls[0]!;
  return { url: String(url), init: init!, body: JSON.parse(String(init!.body)) as unknown[] };
};

const device = { deviceId: "dev-1" };

afterEach(() => vi.restoreAllMocks());

describe("mixpanel analytics", () => {
  it("posts one anonymous event to /track with the token, the device id, time and a dedup id", async () => {
    const { analytics, fetch } = setup();
    analytics.track(device, "chat_stage_completed", { stage: "interests", setVersion: "v1" });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const { url, init, body } = sent(fetch);
    expect(url).toBe("https://api.mixpanel.com/track?ip=0&verbose=1");
    expect(init.method).toBe("POST");
    expect(body).toEqual([
      {
        event: "chat_stage_completed",
        properties: {
          stage: "interests",
          setVersion: "v1",
          token: "tok",
          distinct_id: "$device:dev-1",
          $device_id: "dev-1",
          time: 1_700_000_000_000,
          $insert_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        },
      },
    ]);
  });

  it("sends a learner's event under the user id, with the device id that links their anonymous history", async () => {
    const { analytics, fetch } = setup();
    analytics.track({ deviceId: "dev-1", userId: "user-1" }, "otp_verified", { result: "ok", attempt: 1 });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch).body[0]).toMatchObject({
      properties: { distinct_id: "user-1", $user_id: "user-1", $device_id: "dev-1" },
    });
  });

  it("sends a server-only event (no browser) under the user id alone", async () => {
    const { analytics, fetch } = setup();
    analytics.track({ userId: "user-1" }, "lesson_completed", { courseId: "c", lessonId: "l" });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    const props = (sent(fetch).body[0] as { properties: Record<string, unknown> }).properties;
    expect(props).toMatchObject({ distinct_id: "user-1", $user_id: "user-1" });
    expect(props).not.toHaveProperty("$device_id");
  });

  it("adds the request context, and an event's own properties cannot replace the identity", async () => {
    const { analytics, fetch } = setup();
    const actor = { ...device, deviceType: "mobile", os: "Android", visitorType: "guest" } as const;
    const sneaky = { action: "pdf", distinct_id: "someone-else", token: "x" } as unknown as { action: "pdf" };
    analytics.track(actor, "report_action", sneaky);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(sent(fetch).body[0]).toMatchObject({
      properties: {
        deviceType: "mobile",
        $os: "Android",
        visitorType: "guest",
        distinct_id: "$device:dev-1",
        token: "tok",
      },
    });
  });

  it("drops an event that has neither a device nor a user (it would merge strangers into one profile)", async () => {
    const { analytics, fetch } = setup();
    analytics.track({}, "chat_retake", {});
    await new Promise((r) => setTimeout(r, 10));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends to the host of the project's region", async () => {
    for (const [region, host] of [
      ["in", "https://api-in.mixpanel.com"],
      ["eu", "https://api-eu.mixpanel.com"],
    ] as const) {
      const { analytics, fetch } = setup(region);
      analytics.track(device, "chat_retake", {});
      await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
      expect(sent(fetch).url.startsWith(`${host}/track?`)).toBe(true);
    }
  });

  it("returns at once without waiting for Mixpanel", () => {
    const { analytics } = setup("us", () => new Promise<Response>(() => {}));
    expect(analytics.track(device, "chat_retake", {})).toBeUndefined();
  });

  it("logs (never throws) when Mixpanel rejects the event or the network fails", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});

    const rejected = setup(
      "us",
      () => new Response(JSON.stringify({ status: 0, error: "Invalid token" }), { status: 200 }),
    );
    rejected.analytics.track(device, "chat_retake", {});
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("analytics event rejected", {
        event: "chat_retake",
        httpStatus: 200,
        detail: "Invalid token",
      }),
    );

    const down = setup("us", () => Promise.reject(new TypeError("fetch failed")));
    expect(() => down.analytics.track(device, "chat_retake", {})).not.toThrow();
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("analytics event failed", { event: "chat_retake", reason: "network" }),
    );
  });
});
