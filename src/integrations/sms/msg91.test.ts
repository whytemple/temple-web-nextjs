import { describe, expect, it, vi } from "vitest";
import { createMsg91Sms, toMsg91Mobile } from "./msg91";

const base = { authKey: "KEY-123", templateId: "tpl_1", otpVar: "otp", baseUrl: "https://control.msg91.com" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("toMsg91Mobile", () => {
  it("drops the plus", () => expect(toMsg91Mobile("+919876543210")).toBe("919876543210"));
  it("accepts the number without a plus", () => expect(toMsg91Mobile("919876543210")).toBe("919876543210"));
  it.each(["+14155550123", "+91123456789", "+9198765", "9876543210", ""])("refuses %s", (p) => {
    expect(() => toMsg91Mobile(p)).toThrow(/Indian mobile/);
  });
});

describe("msg91 sendOtp", () => {
  it("posts the Flow request with the authkey header and the code in the template variable", async () => {
    const fetchStub = vi.fn().mockResolvedValue(reply({ type: "success", message: "abc123" }));
    await createMsg91Sms({ ...base, fetch: fetchStub }).sendOtp("+919876543210", "482913");
    const [url, init] = fetchStub.mock.calls[0];
    expect(url).toBe("https://control.msg91.com/api/v5/flow");
    expect(init.method).toBe("POST");
    expect(init.headers.authkey).toBe("KEY-123");
    expect(init.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      template_id: "tpl_1",
      short_url: "0",
      recipients: [{ mobiles: "919876543210", otp: "482913" }],
    });
  });

  it("uses the configured variable name and tolerates a trailing slash in the base url", async () => {
    const fetchStub = vi.fn().mockResolvedValue(reply({ type: "success", message: "x" }));
    await createMsg91Sms({ ...base, otpVar: "OTP", baseUrl: "https://example.test/", fetch: fetchStub }).sendOtp(
      "+919876543210",
      "111111",
    );
    expect(fetchStub.mock.calls[0][0]).toBe("https://example.test/api/v5/flow");
    expect(JSON.parse(fetchStub.mock.calls[0][1].body).recipients[0].OTP).toBe("111111");
  });

  it("does not call MSG91 for a non-Indian number", async () => {
    const fetchStub = vi.fn();
    await expect(createMsg91Sms({ ...base, fetch: fetchStub }).sendOtp("+14155550123", "1")).rejects.toThrow();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("throws when MSG91 answers type=error, with its message", async () => {
    const fetchStub = vi.fn().mockResolvedValue(reply({ type: "error", message: "Template not found" }));
    await expect(createMsg91Sms({ ...base, fetch: fetchStub }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /Template not found/,
    );
  });

  it("throws on a non-2xx status, even with a success-looking body", async () => {
    const fetchStub = vi.fn().mockResolvedValue(reply({ type: "success" }, 500));
    await expect(createMsg91Sms({ ...base, fetch: fetchStub }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /HTTP 500/,
    );
  });

  it("throws on HTTP 401 (missing or bad authkey)", async () => {
    const fetchStub = vi.fn().mockResolvedValue(reply({ type: "error", message: "Auth Key missing" }, 401));
    await expect(createMsg91Sms({ ...base, fetch: fetchStub }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /HTTP 401.*Auth Key missing/,
    );
  });

  it("throws on a body that is not JSON, or has no success type", async () => {
    const html = vi.fn().mockResolvedValue(new Response("<html>", { status: 200 }));
    await expect(createMsg91Sms({ ...base, fetch: html }).sendOtp("+919876543210", "1")).rejects.toThrow(/send failed/);
    const empty = vi.fn().mockResolvedValue(reply({}));
    await expect(createMsg91Sms({ ...base, fetch: empty }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /send failed/,
    );
  });

  it("maps a timeout and a network failure to fixed messages", async () => {
    const timeout = vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "TimeoutError" }));
    await expect(createMsg91Sms({ ...base, fetch: timeout }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /timed out/,
    );
    const down = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(createMsg91Sms({ ...base, fetch: down }).sendOtp("+919876543210", "1")).rejects.toThrow(
      /network error/,
    );
  });

  it("never puts the number, the code or the authkey in an error", async () => {
    const echo = vi
      .fn()
      .mockResolvedValue(reply({ type: "error", message: "Mobile 919876543210 is in DND, otp 482913" }, 200));
    const err = await createMsg91Sms({ ...base, fetch: echo })
      .sendOtp("+919876543210", "482913")
      .catch((e: Error) => e);
    const text = String((err as Error).message);
    expect(text).not.toContain("9876543210");
    expect(text).not.toContain("482913");
    expect(text).not.toContain("KEY-123");
    const down = vi.fn().mockRejectedValue(new Error("request to 919876543210 with KEY-123 failed"));
    const err2 = await createMsg91Sms({ ...base, fetch: down })
      .sendOtp("+919876543210", "482913")
      .catch((e: Error) => e);
    expect((err2 as Error).message).not.toMatch(/9876543210|KEY-123/);
  });
});
