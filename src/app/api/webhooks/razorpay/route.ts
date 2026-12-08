// Razorpay webhook (docs/specs/payments.md). No session: the signature over the raw body is the authentication.
// Node runtime and never cached: Cache Components uses Node by default, and POST handlers are not cached, so this file
// exports no `runtime` or `dynamic` config (Next 16 refuses `runtime` with Cache Components).
// Responses carry fixed codes only. A 500 makes Razorpay retry; that is safe because applyPaymentEvent is idempotent.
import { InvalidSignatureError, payments } from "@/integrations/payments";
import { logger } from "@/lib/logger";
import { readLimited } from "@/lib/read-limited";
import { applyPaymentEvent } from "@/modules/commerce/service";

/** Razorpay sends small JSON bodies; anything far larger is not from them. */
const MAX_BODY_BYTES = 256 * 1024;

const json = (status: number, body: { code: string }) => Response.json(body, { status });

export async function POST(req: Request): Promise<Response> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return json(413, { code: "too_large" });
  // The raw body exactly as sent: the signature is over these bytes, so it is never parsed and re-serialised first.
  const raw = await readLimited(req, MAX_BODY_BYTES);
  if (raw === null) return json(413, { code: "too_large" });

  const headers: Record<string, string | undefined> = {};
  req.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  let event;
  try {
    event = payments.parseWebhook(raw, headers);
  } catch (err) {
    if (err instanceof InvalidSignatureError || err instanceof SyntaxError) {
      logger.warn("webhook refused: invalid signature");
      return json(400, { code: "invalid_signature" });
    }
    logger.error("webhook parse failed", { errorName: err instanceof Error ? err.name : "unknown" });
    return json(500, { code: "unknown" });
  }
  if (!event) return json(200, { code: "ignored" });

  try {
    await applyPaymentEvent(event);
  } catch (err) {
    logger.error("webhook apply failed", { eventType: event.type, error: err });
    return json(500, { code: "unknown" });
  }
  return json(200, { code: "ok" });
}
