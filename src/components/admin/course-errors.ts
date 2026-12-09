import {
  COURSE_SLUG_MAX,
  COURSE_SLUG_MIN,
  COURSE_TAGLINE_MAX,
  COURSE_TAGLINE_MIN,
  COURSE_TITLE_MAX,
  COURSE_TITLE_MIN,
  INSTRUCTOR_NAME_MAX,
  INSTRUCTOR_NAME_MIN,
  MAX_PRIORITY,
  MAX_RIASEC_TYPES,
  MIN_PRIORITY,
  type CourseDetailsField,
  type CourseFieldError,
} from "@/modules/catalog/course-rules";
import type { CatalogErrorCode } from "@/modules/catalog/types";

/** Plain-words text for the codes the course actions return (the codes are the contract; the wording lives here). */
export const COURSE_ERROR_TEXT: Partial<Record<CatalogErrorCode, string>> = {
  invalid_input: "Check the details and try again.",
  not_found: "This course no longer exists. Refresh the page.",
  slug_taken: "That web address is already used by another course. Pick a different one.",
  no_lessons: "Publish at least one lesson first. A course needs one published lesson before learners can see it.",
  no_interest_tags:
    "Pick at least one interest first. Without one, no learner's career report would ever suggest this course.",
  no_price: "Set a price first. A live course needs a price of at least ₹1.",
  unavailable: "Something went wrong on our side. Try again in a moment.",
};

export const SLUG_ERROR_TEXT = `Use ${COURSE_SLUG_MIN} to ${COURSE_SLUG_MAX} lower-case letters, digits and single hyphens (for example public-speaking-101).`;

const LIMITS: Partial<Record<CourseDetailsField, { min: number; max: number }>> = {
  title: { min: COURSE_TITLE_MIN, max: COURSE_TITLE_MAX },
  tagline: { min: COURSE_TAGLINE_MIN, max: COURSE_TAGLINE_MAX },
  instructorName: { min: INSTRUCTOR_NAME_MIN, max: INSTRUCTOR_NAME_MAX },
};

const FIELD_NAME: Record<CourseDetailsField, string> = {
  title: "a title",
  tagline: "a short description",
  category: "a category",
  level: "a level",
  price: "a price",
  instructorName: "the instructor's name",
  riasecTypes: "interest types",
  priority: "a priority",
};

/** The sentence under a field for a rule code from `validateCourseDetails`. */
export function courseFieldText(field: CourseDetailsField, code: CourseFieldError): string {
  const limits = LIMITS[field];
  switch (code) {
    case "required":
      return `Enter ${FIELD_NAME[field]}.`;
    case "too_short":
      return `Use at least ${limits?.min ?? 1} characters.`;
    case "too_long":
      return field === "riasecTypes"
        ? `Pick at most ${MAX_RIASEC_TYPES} interest types.`
        : `Keep it to ${limits?.max ?? 100} characters or fewer.`;
    case "invalid":
      if (field === "priority") return `Enter a whole number from ${MIN_PRIORITY} to ${MAX_PRIORITY}.`;
      return field === "price" ? "Enter a whole number of rupees (0 or more)." : "Pick one of the choices.";
  }
}
