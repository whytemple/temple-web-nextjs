// Rules for a real course's details (docs/specs/add-course.md). Pure functions and constants, no server code: the admin
// dialogs (client) check with the same numbers the service uses, so the browser is never trusted but never surprised.
import { CATEGORIES, type CourseCategory, type RiasecType } from "./courses";

export const COURSE_SLUG_MIN = 3;
export const COURSE_SLUG_MAX = 60;
export const COURSE_TITLE_MIN = 3;
export const COURSE_TITLE_MAX = 80;
export const COURSE_TAGLINE_MIN = 10;
export const COURSE_TAGLINE_MAX = 160;
export const INSTRUCTOR_NAME_MIN = 2;
export const INSTRUCTOR_NAME_MAX = 60;
export const COURSE_PRICE_MAX = 100_000; // whole rupees
export const MAX_RIASEC_TYPES = 3;
/** Suggestion priority (docs/specs/course-suggestions.md): 1 is shown first. It only breaks ties between equal matches. */
export const MIN_PRIORITY = 1;
export const MAX_PRIORITY = 50;
export const DEFAULT_PRIORITY = 50;

export const COURSE_LEVELS = ["Beginner", "Intermediate"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];
export const RIASEC_TYPES: readonly RiasecType[] = ["R", "I", "A", "S", "E", "C"];
/** The standard names of Holland's six interest types, for the admin's "suits these interests" chips. */
export const RIASEC_LABELS: Record<RiasecType, string> = {
  R: "Realistic",
  I: "Investigative",
  A: "Artistic",
  S: "Social",
  E: "Enterprising",
  C: "Conventional",
};

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Letters, digits and single hyphens, 3 to 60 characters. Whether it is free is checked by the service. */
export function isValidSlug(slug: string): boolean {
  return slug.length >= COURSE_SLUG_MIN && slug.length <= COURSE_SLUG_MAX && SLUG_PATTERN.test(slug);
}

/** A starting slug for the Add course dialog: accents off, lower case, words joined by hyphens, cut at 60. */
export function suggestSlug(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= COURSE_SLUG_MAX) return slug;
  const cut = slug.slice(0, COURSE_SLUG_MAX);
  const lastHyphen = cut.lastIndexOf("-");
  return (lastHyphen >= COURSE_SLUG_MIN ? cut.slice(0, lastHyphen) : cut).replace(/-+$/g, "");
}

/** "Priya Sharma" -> "PS"; one word -> its first two letters; at most two characters, upper case. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const letters = words.length === 1 ? [...words[0]!].slice(0, 2) : [words[0]![0]!, words[words.length - 1]![0]!];
  return letters.join("").toUpperCase();
}

/** Course length from the lengths of its published lessons' videos: 0 when none, otherwise steps of half an hour, at least 0.5. */
export function roundHours(totalSec: number): number {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return 0;
  return Math.max(0.5, Math.round(totalSec / 1800) / 2);
}

export type CourseDetailsInput = {
  title: unknown;
  tagline: unknown;
  category: unknown;
  level: unknown;
  price: unknown;
  instructorName: unknown;
  riasecTypes?: unknown;
  priority?: unknown;
};

export type CourseDetails = {
  title: string;
  tagline: string;
  category: CourseCategory;
  level: CourseLevel;
  price: number;
  instructorName: string;
  riasecTypes: RiasecType[];
  priority: number;
};

export type CourseDetailsField = keyof CourseDetails;
export type CourseFieldError = "required" | "too_short" | "too_long" | "invalid";
export type CourseDetailsResult =
  { ok: true; details: CourseDetails } | { ok: false; errors: Partial<Record<CourseDetailsField, CourseFieldError>> };

function text(value: unknown, min: number, max: number): { value: string } | { error: CourseFieldError } {
  if (typeof value !== "string") return { error: "required" };
  const v = value.trim().replace(/\s+/g, " ");
  if (v.length === 0) return { error: "required" };
  if (v.length < min) return { error: "too_short" };
  if (v.length > max) return { error: "too_long" };
  return { value: v };
}

const isPriority = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= MIN_PRIORITY && n <= MAX_PRIORITY;

const isPrice = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= COURSE_PRICE_MAX;

/**
 * Cleans and checks every field of a course's details at once (so a dialog can show all errors together). Text is
 * trimmed with inner spaces collapsed; interest types are de-duplicated and capped at three, keeping the order.
 */
export function validateCourseDetails(input: CourseDetailsInput): CourseDetailsResult {
  const errors: Partial<Record<CourseDetailsField, CourseFieldError>> = {};

  const title = text(input.title, COURSE_TITLE_MIN, COURSE_TITLE_MAX);
  if ("error" in title) errors.title = title.error;
  const tagline = text(input.tagline, COURSE_TAGLINE_MIN, COURSE_TAGLINE_MAX);
  if ("error" in tagline) errors.tagline = tagline.error;
  const instructor = text(input.instructorName, INSTRUCTOR_NAME_MIN, INSTRUCTOR_NAME_MAX);
  if ("error" in instructor) errors.instructorName = instructor.error;

  const category = CATEGORIES.find((c) => c === input.category);
  if (!category) errors.category = "invalid";
  const level = COURSE_LEVELS.find((l) => l === input.level);
  if (!level) errors.level = "invalid";

  if (!isPrice(input.price)) errors.price = "invalid";

  let riasecTypes: RiasecType[] = [];
  if (input.riasecTypes !== undefined) {
    const list = input.riasecTypes;
    if (!Array.isArray(list) || list.some((t) => !RIASEC_TYPES.includes(t as RiasecType))) {
      errors.riasecTypes = "invalid";
    } else {
      riasecTypes = [...new Set(list as RiasecType[])];
      if (riasecTypes.length > MAX_RIASEC_TYPES) errors.riasecTypes = "too_long";
    }
  }

  const priority = input.priority === undefined ? DEFAULT_PRIORITY : input.priority;
  if (!isPriority(priority)) errors.priority = "invalid";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    details: {
      title: (title as { value: string }).value,
      tagline: (tagline as { value: string }).value,
      category: category!,
      level: level!,
      price: input.price as number,
      instructorName: (instructor as { value: string }).value,
      riasecTypes,
      priority: priority as number,
    },
  };
}

export type PublishCheck = "ok" | "no_price" | "no_lessons" | "no_interest_tags";

/**
 * Whether a course may go live: a price of at least 1 rupee, at least one published, non-trashed lesson, and at least one
 * interest tag (without one the report never suggests it: docs/specs/course-suggestions.md).
 */
export function checkPublishable(price: number, publishedLessons: number, interestTags: number): PublishCheck {
  if (!Number.isInteger(price) || price < 1) return "no_price";
  if (publishedLessons < 1) return "no_lessons";
  if (interestTags < 1) return "no_interest_tags";
  return "ok";
}

/**
 * True when taking `lesson` out of the live set (unpublish, trash) would leave a PUBLISHED course with no live lesson.
 * `publishedLessons` counts published, non-trashed lessons of the course right now, including `lesson` itself.
 * A draft course has no such rule, and a lesson that is not live changes nothing.
 */
export function leavesCourseWithoutLiveLesson(
  courseState: "draft" | "published",
  publishedLessons: number,
  lessonIsLive: boolean,
): boolean {
  return courseState === "published" && lessonIsLive && publishedLessons <= 1;
}
