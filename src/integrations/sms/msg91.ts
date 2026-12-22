// MSG91 adapter (Flow API). The only file that talks to MSG91. We generate and check the OTP ourselves; MSG91 only
// delivers the approved template with our code in one variable. Sender id, entity (PE) id and DLT template id are set
// on the template in the MSG91 panel, so they are not part of the request.
import type { SmsProvider } from "./types";

export type Msg91Config = {
  authKey: string;
  /** The MSG91 SMS template id (SMS > Templates), mapped to the DLT-approved text. */
  templateId: string;
  /** Template variable name for the code, without the ## marks. Case-sensitive. */
  otpVar: string;
  baseUrl: string;
  timeoutMs?: number;
  /** Defaults to global fetch; tests hand in a stub (no network). */
  fetch?: typeof fetch;
};

const DEFAULT_TIMEOUT_MS = 10_000;
// MSG91 wants the country code and no "+": 919876543210. We only send to India (D64: +91 numbers).
const MSG91_MOBILE = /^91[6-9]\d{9}$/;

/** `+919876543210` or `919876543210` -> `919876543210`; throws for anything that is not an Indian mobile. */
export function toMsg91Mobile(phone: string): string {
  const digits = phone.replace(/^\+/, "");
  if (!MSG91_MOBILE.test(digits)) throw new Error("msg91: not an Indian mobile number");
  return digits;
}

export function createMsg91Sms(config: Msg91Config): SmsProvider {
  const doFetch = config.fetch ?? fetch;
  const url = `${config.baseUrl.replace(/\/+$/, "")}/api/v5/flow`;
  return {
    async sendOtp(phone, code) {
      const mobiles = toMsg91Mobile(phone);
      const body = JSON.stringify({
        template_id: config.templateId,
        short_url: "0",
        recipients: [{ mobiles, [config.otpVar]: code }],
      });
      let res: Response;
      try {
        res = await doFetch(url, {
          method: "POST",
          headers: { authkey: config.authKey, accept: "application/json", "content-type": "application/json" },
          body,
          redirect: "error",
          signal: AbortSignal.timeout(config.timeoutMs ?? DEFAULT_TIMEOUT_MS),
        });
      } catch (err) {
        // Never pass the original error on: its message can echo the request. Only the kind is kept.
        const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        throw new Error(timedOut ? "msg91: request timed out" : "msg91: network error");
      }
      let json: unknown = null;
      try {
        json = await res.json();
      } catch {
        // not JSON: handled below
      }
      const parsed = json && typeof json === "object" ? (json as { type?: unknown; message?: unknown }) : {};
      if (res.ok && parsed.type === "success") return; // accepted by MSG91, NOT yet delivered
      // MSG91's own error text (e.g. "Auth Key missing") is kept, but it could echo the number or the code, so long
      // digit runs are redacted first (no personal data in logs).
      const reason =
        parsed.type === "error" && typeof parsed.message === "string"
          ? parsed.message.replace(/\d{4,}/g, "[redacted]").slice(0, 200)
          : "";
      throw new Error(`msg91: send failed (HTTP ${res.status})${reason ? `: ${reason}` : ""}`);
    },
  };
}
