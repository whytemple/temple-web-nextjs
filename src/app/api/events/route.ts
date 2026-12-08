// Page views and call-to-action clicks from our own pages (D111): the one analytics call the browser makes.
// A route handler, not a server action (an exception to the usual rule, D111): server actions run one at a time, so a
// click event would delay the learner's real action behind it, and setting the visitor cookie in an action re-renders
// the page. Only fixed names are accepted (src/lib/analytics-names.ts), never free text, and nothing is sent back.
// Node runtime and never cached: POST handlers are not cached under Cache Components (see the webhook route).
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { isBot, trafficFrom } from "@/lib/analytics-context";
import { CTA_IDS, pageFor } from "@/lib/analytics-names";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { createLimiter } from "@/lib/limiter";
import { readLimited } from "@/lib/read-limited";
import { isVisitorId, newVisitorId, trackEvent, VISITOR_COOKIE, visitorCookieOptions } from "@/modules/auth/service";
import { courseExists } from "@/modules/catalog/service";

const MAX_BODY_BYTES = 2048;
// Events count against the analytics plan (D110), so they are capped. A learner sends a few a minute; a school or
// college network puts many learners behind one IP, hence the wider IP cap.
const perIp = createLimiter(600, 60_000);
const perVisitor = createLimiter(60, 60_000);

const tag = z.string().max(100).optional();
const eventBody = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("page"),
    path: z.string().min(1).max(512),
    referrer: z.string().max(1024).optional(),
    utmSource: tag,
    utmMedium: tag,
    utmCampaign: tag,
  }),
  z.object({ type: z.literal("cta"), cta: z.enum(CTA_IDS), path: z.string().min(1).max(512) }),
]);

const reply = (status = 204) => new Response(null, { status });

/** Our own pages only: Fetch Metadata where the browser sends it, else the Origin header against our host. */
function sameOrigin(h: Headers): boolean {
  const site = h.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request): Promise<Response> {
  const h = await headers();
  if (!sameOrigin(h)) return reply(403);
  if (Number(h.get("content-length") ?? 0) > MAX_BODY_BYTES) return reply(413);
  const ip = clientIp(h.get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS) ?? "local";
  if (!perIp.hit(ip, Date.now()).ok) return reply(429);

  const raw = await readLimited(req, MAX_BODY_BYTES);
  if (raw === null) return reply(413);
  let parsed;
  try {
    parsed = eventBody.safeParse(JSON.parse(raw));
  } catch {
    return reply(400);
  }
  if (!parsed.success) return reply(400);
  const input = parsed.data;

  // Crawlers that run JavaScript and admin screens are not learners: accepted and dropped.
  if (isBot(h.get("user-agent"))) return reply();
  const { page, courseSlug } = pageFor(input.path);
  if (page === "admin") return reply();

  // The visitor cookie is made here, on the first page view (D111), not in a server action (that would re-render).
  const jar = await cookies();
  const existing = jar.get(VISITOR_COOKIE)?.value;
  const visitorId = isVisitorId(existing) ? existing : newVisitorId();
  if (visitorId !== existing) jar.set(VISITOR_COOKIE, visitorId, visitorCookieOptions());
  if (!perVisitor.hit(visitorId, Date.now()).ok) return reply(429);

  if (input.type === "cta") {
    trackEvent("cta_clicked", { cta: input.cta, page }, { visitorId });
    return reply();
  }

  // A course id is sent only for a course that exists, so a typed-in URL never puts free text into analytics.
  const known =
    courseSlug !== undefined &&
    /^[a-z0-9-]{1,80}$/.test(courseSlug) &&
    (await courseExists(courseSlug).catch(() => false));
  trackEvent(
    "page_viewed",
    {
      page: page === "course" && !known ? "other" : page,
      ...(known ? { courseId: courseSlug } : {}),
      ...trafficFrom(input, h.get("x-forwarded-host") ?? h.get("host")),
    },
    { visitorId },
  );
  return reply();
}
