// Coarse request context for analytics (D112): device type and OS from the user agent, and where a visit came from.
// Pure functions, server side. Output is always a fixed code or a pattern-checked tag: never the raw header or URL.
import type { Actor } from "@/integrations/analytics";
import type { TrafficSource } from "./analytics-names";

const SEARCH = /(^|\.)(google|bing|yahoo|duckduckgo|ecosia|yandex|baidu|brave)\./;
const SOCIAL =
  /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|youtube\.com|youtu\.be|whatsapp\.com|wa\.me|reddit\.com|pinterest\.com|quora\.com|t\.me|telegram\.org|snapchat\.com|sharechat\.com)$/;

/** Bots and test runners that execute JavaScript (others never send the page-view call). */
export const isBot = (userAgent: string | null | undefined) =>
  /bot|crawler|spider|headless|lighthouse|pagespeed|gtmetrix|pingdom/i.test(userAgent ?? "");

export function deviceContext(userAgent: string | null | undefined): Pick<Actor, "deviceType" | "os"> {
  const ua = userAgent ?? "";
  if (!ua) return {};
  const os: NonNullable<Actor["os"]> = /android/i.test(ua)
    ? "Android"
    : /iphone|ipad|ipod/i.test(ua)
      ? "iOS"
      : /\bCrOS\b/.test(ua)
        ? "Chrome OS"
        : /windows/i.test(ua)
          ? "Windows"
          : /macintosh|mac os x/i.test(ua)
            ? "Mac OS X"
            : /linux/i.test(ua)
              ? "Linux"
              : "Other";
  const deviceType = /ipad|tablet|android(?!.*mobile)/i.test(ua)
    ? "tablet"
    : /mobi|iphone|ipod|android/i.test(ua)
      ? "mobile"
      : "desktop";
  return { deviceType, os };
}

const UTM_MEDIUMS = new Set([
  "cpc",
  "paid",
  "paid_social",
  "social",
  "email",
  "sms",
  "whatsapp",
  "qr",
  "referral",
  "organic",
  "offline",
  "display",
  "partner",
]);

/**
 * A utm tag we keep: lowercase letters first, then letters, digits, `_` or `-`, at most 40, and no run of 7+ digits
 * (so a phone number can never slip in). Anything else is dropped, not cleaned up.
 */
export function utmTag(value: string | null | undefined): string | undefined {
  const tag = value?.trim().toLowerCase();
  if (!tag || !/^[a-z][a-z0-9_-]{0,39}$/.test(tag) || /\d{7,}/.test(tag)) return undefined;
  return tag;
}

export type Landing = { referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string };

/** Where this visit came from. `ownHost` is our own host, so a referrer from our own pages counts as internal. */
export function trafficFrom(
  landing: Landing,
  ownHost: string | null,
): { trafficSource: TrafficSource; utmSource?: string; utmMedium?: string; utmCampaign?: string } {
  const utmSource = utmTag(landing.utmSource);
  if (utmSource) {
    const medium = landing.utmMedium?.trim().toLowerCase();
    return {
      trafficSource: "campaign",
      utmSource,
      ...(medium ? { utmMedium: UTM_MEDIUMS.has(medium) ? medium : "other" } : {}),
      ...(utmTag(landing.utmCampaign) ? { utmCampaign: utmTag(landing.utmCampaign) } : {}),
    };
  }
  let host: string;
  try {
    host = new URL(landing.referrer ?? "").hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { trafficSource: "direct" };
  }
  if (!host) return { trafficSource: "direct" };
  const own = ownHost
    ?.toLowerCase()
    .replace(/^www\./, "")
    .replace(/:\d+$/, "");
  if (host === own) return { trafficSource: "internal" };
  if (SEARCH.test(host)) return { trafficSource: "search" };
  if (SOCIAL.test(host)) return { trafficSource: "social" };
  return { trafficSource: "other_site" };
}
