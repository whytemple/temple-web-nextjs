// Pure course ranking for the report (E5-S3, docs/specs/course-suggestions.md), split out so it can be unit-tested and
// imported without server config. `course-suggestions.ts` feeds it the real courses. The result carries only plain
// fields (no icon component), so it can be handed from a server page to a client component.
import type { RiasecType } from "./courses";

export type { RiasecType } from "./courses";
/**
 * What the report shows for a suggested course: the card text plus its cover. `coverUrl` is a short-lived signed link
 * (null when the course has no cover: the card then draws its category tile); `category` picks that tile's colour and icon.
 */
export type CourseSuggestion = {
  slug: string;
  title: string;
  tagline: string;
  category: string | null;
  coverUrl: string | null;
};

/** What the ranking needs to know about a course. */
export type RankableCourse = {
  slug: string;
  title: string;
  tagline: string;
  category?: string;
  coverUrl?: string | null;
  riasecTypes: readonly RiasecType[];
  /** The admin's priority, lower first. It only breaks ties between equal matches (and orders the fallback). */
  priority: number;
  /** When the course went live (epoch ms); newer first on a full tie. */
  publishedAt: number;
};

/** Points for a course tag that matches the learner's 1st, 2nd and 3rd interest. */
const RANK_POINTS = [3, 2, 1] as const;
/** Weight of a course's tag by its position: the admin's 1st tag counts most, then 2nd, then 3rd. */
const TAG_WEIGHTS = [3, 2, 1] as const;

const slim = ({ slug, title, tagline, category, coverUrl }: RankableCourse): CourseSuggestion => ({
  slug,
  title,
  tagline,
  category: category ?? null,
  coverUrl: coverUrl ?? null,
});

/** Lower priority first, then newer, then slug: a fixed order, so the list never shuffles between page loads. */
const byPriority = (a: RankableCourse, b: RankableCourse) =>
  a.priority - b.priority || b.publishedAt - a.publishedAt || a.slug.localeCompare(b.slug);

/**
 * Courses that suit the learner's top interests, best match first. `types` is the Holland code in rank order. A course
 * scores, for each of its tags found in the code, the LEARNER's rank points (3, 2, 1) times the tag's weight on the
 * course (3, 2, 1 by the admin's tick order, strongest first); the scores add up. Ties go to
 * the lower priority number, then the newer course. With no code (a flat profile) or no match, it falls back to the
 * first courses by priority and says so.
 */
export function rankCourses(
  candidates: readonly RankableCourse[],
  types: readonly RiasecType[],
  limit = 3,
): { courses: CourseSuggestion[]; fallback: boolean } {
  const points = (course: RankableCourse) =>
    course.riasecTypes.reduce((sum, type, position) => {
      const rank = types.indexOf(type);
      return rank === -1 ? sum : sum + (RANK_POINTS[rank] ?? 0) * (TAG_WEIGHTS[position] ?? 1);
    }, 0);
  const ranked = candidates
    .map((course) => ({ course, points: points(course) }))
    .filter((entry) => entry.points > 0)
    .sort((a, b) => b.points - a.points || byPriority(a.course, b.course))
    .slice(0, limit);
  if (ranked.length === 0)
    return { courses: [...candidates].sort(byPriority).slice(0, limit).map(slim), fallback: true };
  return { courses: ranked.map((entry) => slim(entry.course)), fallback: false };
}
