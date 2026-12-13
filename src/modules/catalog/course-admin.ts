// Real courses: create, edit, publish, and the read layer that answers for BOTH kinds of course (docs/specs/add-course.md,
// D98). Sample courses stay in courses.ts; real ones are rows in `courses`. Admin functions assume the caller already ran
// requireAdmin(). Readers get a plain `CourseSummary`, never an icon component or a storage key.
import { COURSES, SHOW_SAMPLE_COURSES } from "./courses";
import { sampleSummaries, sampleSummaryFor } from "./course-summary";
import { isValidSlug, roundHours, validateCourseDetails, type CourseLevel } from "./course-rules";
import { coverViewUrl } from "./course-cover";
import * as repo from "./repo";
import { courseSkillsFromLessons } from "./skills";
import * as s from "./schemas";
import type { CatalogResult, CourseFormResult, CourseSummary } from "./types";

const isSampleSlug = (slug: string): boolean => COURSES.some((c) => c.slug === slug);

const fromRow = (
  row: repo.CourseRow,
  seconds: number,
  lessonCount: number,
  lessonSkills: string[][],
  coverUrl: string | null,
): CourseSummary => ({
  slug: row.slug,
  kind: "real",
  state: row.state,
  title: row.title,
  tagline: row.tagline,
  category: row.category as CourseSummary["category"],
  level: row.level as CourseLevel,
  hours: roundHours(seconds),
  lessonCount,
  price: row.price,
  instructorName: row.instructorName,
  riasecTypes: row.riasecTypes as CourseSummary["riasecTypes"],
  priority: row.priority,
  publishedAt: row.publishedAt?.getTime() ?? 0,
  skills: courseSkillsFromLessons(lessonSkills),
  coverUrl,
});

/**
 * Every course the catalog may show: published real courses (newest first), then the sample courses when
 * `SHOW_SAMPLE_COURSES` is on (courses.ts; off now). Admins pass
 * `includeDrafts` to see drafts too (they come after the published real ones).
 */
export async function listCourses(opts: { includeDrafts?: boolean } = {}): Promise<CourseSummary[]> {
  const rows = await repo.listCourseRows(opts.includeDrafts ?? false);
  const slugs = rows.map((r) => r.slug);
  const [seconds, counts, skills] = await Promise.all([
    repo.videoSecondsByCourse(slugs),
    repo.publishedLessonCountByCourse(slugs),
    repo.publishedLessonSkillsByCourse(slugs),
  ]);
  const covers = await Promise.all(rows.map((r) => coverViewUrl(r.coverKey)));
  return [
    ...rows.map((r, i) =>
      fromRow(r, seconds.get(r.slug) ?? 0, counts.get(r.slug) ?? 0, skills.get(r.slug) ?? [], covers[i] ?? null),
    ),
    ...(SHOW_SAMPLE_COURSES ? sampleSummaries() : []),
  ];
}

/** One course by slug, drafts included (the caller decides who may see a draft), or undefined. */
export async function getCourseSummary(slug: string): Promise<CourseSummary | undefined> {
  const sample = sampleSummaryFor(slug); // static: no database call for a sample course
  if (sample) return sample;
  const row = await repo.getCourseRow(slug);
  if (row) {
    const [seconds, counts, skills] = await Promise.all([
      repo.videoSecondsByCourse([slug]),
      repo.publishedLessonCountByCourse([slug]),
      repo.publishedLessonSkillsByCourse([slug]),
    ]);
    return fromRow(
      row,
      seconds.get(slug) ?? 0,
      counts.get(slug) ?? 0,
      skills.get(slug) ?? [],
      await coverViewUrl(row.coverKey),
    );
  }
  return undefined;
}

/** True for any course that exists, in any state. */
export async function courseSlugExists(slug: string): Promise<boolean> {
  return (await getCourseSummary(slug)) !== undefined;
}

/** Creates a DRAFT course and returns its slug. The slug is final: it is never editable afterwards. */
export async function createCourse(input: unknown): Promise<CourseFormResult<{ slug: string }>> {
  const parsed = s.createCourseInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const { slug, ...rest } = parsed.data;
  const checked = validateCourseDetails(rest);
  if (!checked.ok) return { ok: false, code: "invalid_input", fields: checked.errors };
  if (!isValidSlug(slug)) return { ok: false, code: "invalid_input" };
  if (isSampleSlug(slug)) return { ok: false, code: "slug_taken" };
  const created = await repo.insertCourseRow(slug, checked.details, new Date());
  return created ? { ok: true, slug } : { ok: false, code: "slug_taken" };
}

/** Edits a real course's details (everything except the slug). Sample courses cannot be edited here. */
export async function updateCourse(input: unknown): Promise<CourseFormResult> {
  const parsed = s.updateCourseInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const { slug, ...rest } = parsed.data;
  const checked = validateCourseDetails(rest);
  if (!checked.ok) return { ok: false, code: "invalid_input", fields: checked.errors };
  const outcome = await repo.updateCourseRow(slug, checked.details, new Date());
  return outcome === "ok" ? { ok: true } : { ok: false, code: outcome };
}

/** Publishes a real course: needs a price of at least 1 rupee (`no_price`), at least one published lesson (`no_lessons`) and at least one interest tag (`no_interest_tags`). Publishing twice is fine. */
export async function publishCourse(input: unknown): Promise<CatalogResult> {
  const parsed = s.courseSlugInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  const outcome = await repo.publishCourseRow(parsed.data.slug, new Date());
  return outcome === "ok" ? { ok: true } : { ok: false, code: outcome };
}

/** Hides a real course from learners and the catalog. Nothing is deleted and buyers keep their access. */
export async function unpublishCourse(input: unknown): Promise<CatalogResult> {
  const parsed = s.courseSlugInput.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  return (await repo.unpublishCourseRow(parsed.data.slug, new Date()))
    ? { ok: true }
    : { ok: false, code: "not_found" };
}
