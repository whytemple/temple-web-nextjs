// Fixed names for page views and call-to-action clicks (D111). Shared by the browser (the `data-cta` tags) and the
// server (/api/events accepts only these values), so analytics never carries free text. Safe to import anywhere.

/** Learner-facing pages, by route. Admin pages are never counted. */
export const PAGE_NAMES = ["home", "discover", "report", "courses", "course", "login", "my_learning", "other"] as const;
export type PageName = (typeof PAGE_NAMES)[number];

/** How a visit arrived: `campaign` when the link had a utm_source, else from the referrer's site. */
export const TRAFFIC_SOURCES = ["direct", "internal", "search", "social", "campaign", "other_site"] as const;
export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

/** The page a path belongs to, plus the course slug on a course page (checked against the catalog by the server). */
export function pageFor(pathname: string): { page: PageName | "admin"; courseSlug?: string } {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { page: "home" };
  if (path === "/discover") return { page: "discover" };
  if (path === "/discover/report") return { page: "report" };
  if (path === "/learn") return { page: "courses" };
  const course = /^\/learn\/([^/]+)$/.exec(path);
  if (course) return { page: "course", courseSlug: course[1] };
  if (path === "/login") return { page: "login" };
  if (path === "/my-self") return { page: "my_learning" };
  if (path === "/admin" || path.startsWith("/admin/")) return { page: "admin" };
  return { page: "other" };
}

/**
 * Every tracked call-to-action. To track another button: add an id here, then spread `cta("the_id")` on the element.
 * Name them `<where>_<what>`; the page it was on is added by the server, so one id can sit on several pages.
 */
export const CTA_IDS = [
  // Header (desktop and mobile menu share an id)
  "nav_discover",
  "nav_courses",
  "nav_my_learning",
  "nav_login",
  // Home
  "home_hero_start",
  "home_hero_browse",
  "home_chat_reply",
  "home_chat_start",
  "home_courses_all",
  "home_coach_book",
  "home_faq_ask",
  "home_closing_start",
  // Courses and buying
  "catalog_discover",
  "course_buy",
  "bundle_buy",
  "course_unlock",
  // Quiz (the quiz starts by itself on /discover; this is the "Try again" shown when that failed)
  "discover_retry",
  "quiz_see_report",
  "quiz_retake",
  // Report and My Learning
  "report_course_open",
  "report_courses_all",
  "my_report_open",
  "my_learning_resume",
  "my_learning_browse",
  // Lesson player (player_buy: "Buy to unlock" on a locked lesson and on the "Up next" card)
  "player_buy",
  "player_login",
  "player_watch_preview",
] as const;
export type CtaId = (typeof CTA_IDS)[number];

/** Tags an element for click tracking: `<ButtonLink {...cta("home_hero_start")} />`. Works in server components too. */
export const cta = (id: CtaId) => ({ "data-cta": id });
