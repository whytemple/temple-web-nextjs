"use client";

// Page views and call-to-action clicks (D111), mounted once in the root layout. It renders nothing and never blocks a
// tap: each event is one small fire-and-forget POST to /api/events (keepalive, so a click that leaves the page still
// lands). Buttons opt in with `{...cta("id")}` (src/lib/analytics-names.ts): one delegated listener reads `data-cta`.
// The server works out who it is (visitor cookie, session) and keeps only fixed names: nothing typed is ever sent.
import { usePathname } from "next/navigation";
import { useEffect } from "react";

type Landing = { referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string };

// How this tab arrived, read once and sent with every page view, so each one can be split by traffic source.
let landing: Landing | null = null;
let lastPath: string | null = null;

function landingInfo(): Landing {
  if (!landing) {
    const q = new URLSearchParams(window.location.search);
    landing = {
      referrer: document.referrer || undefined,
      utmSource: q.get("utm_source") ?? undefined,
      utmMedium: q.get("utm_medium") ?? undefined,
      utmCampaign: q.get("utm_campaign") ?? undefined,
    };
  }
  return landing;
}

function post(payload: object): Promise<unknown> {
  try {
    return fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    return Promise.resolve(); // Analytics never gets in the learner's way.
  }
}

// The first call is the one that makes the visitor cookie. Later calls wait for it (at most 5 s), so a quick tap on a
// slow connection cannot race it and split one visitor into two.
let first: Promise<unknown> | null = null;
const FIRST_CALL_WAIT_MS = 5000;

function send(payload: object) {
  if (!first) {
    first = post(payload);
    return;
  }
  void Promise.race([first, new Promise((resolve) => setTimeout(resolve, FIRST_CALL_WAIT_MS))]).then(() =>
    post(payload),
  );
}

const tracked = (path: string) => !path.startsWith("/admin");

export function AnalyticsBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    // Once per path (React's dev double-run and re-renders do not count twice).
    if (!pathname || pathname === lastPath || !tracked(pathname)) return;
    lastPath = pathname;
    send({ type: "page", path: pathname, ...landingInfo() });
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target.closest("[data-cta]") : null;
      const id = target?.getAttribute("data-cta");
      if (id && tracked(window.location.pathname)) send({ type: "cta", cta: id, path: window.location.pathname });
    };
    // Capture phase: runs even when a button's own handler stops the event or navigates away.
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
