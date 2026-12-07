// Pure: turns a sample course (courses.ts) into the plain `CourseSummary` the pages use. No server code, so a client
// component (My Learning, which still runs on sample courses and the browser's demo store) can import it too.
import { COURSES, getCourse, lessonCount, type Course } from "./courses";
import type { CourseSummary } from "./types";

export const sampleSummary = (c: Course): CourseSummary => ({
  slug: c.slug,
  kind: "sample",
  state: "published",
  title: c.title,
  tagline: c.tagline,
  category: c.category,
  level: c.level,
  hours: c.hours,
  lessonCount: lessonCount(c),
  price: c.price,
  instructorName: c.instructor.name,
  riasecTypes: c.riasecTypes,
  skills: c.skills,
  coverUrl: null,
});

/** Every sample course as a summary, in courses.ts order (courses.ts now holds only sample courses). */
export const sampleSummaries = (): CourseSummary[] => COURSES.map(sampleSummary);

/** One sample course by slug (undefined for anything else, including a real course). */
export function sampleSummaryFor(slug: string): CourseSummary | undefined {
  const course = getCourse(slug);
  return course ? sampleSummary(course) : undefined;
}
