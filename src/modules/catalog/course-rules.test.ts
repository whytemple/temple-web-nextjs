import { describe, expect, it } from "vitest";
import {
  checkPublishable,
  leavesCourseWithoutLiveLesson,
  COURSE_SLUG_MAX,
  initialsOf,
  isValidSlug,
  roundHours,
  suggestSlug,
  validateCourseDetails,
} from "./course-rules";

const good = {
  title: "Public Speaking Basics",
  tagline: "Speak clearly and calmly in front of any group.",
  category: "Communication",
  level: "Beginner",
  price: 999,
  instructorName: "Priya Sharma",
};

describe("isValidSlug", () => {
  it("accepts lower-case words joined by single hyphens", () => {
    expect(isValidSlug("public-speaking-101")).toBe(true);
    expect(isValidSlug("abc")).toBe(true);
  });
  it.each(["ab", "Public-Speaking", "-lead", "trail-", "double--hyphen", "has space", "under_score", "émile", ""])(
    "refuses %j",
    (slug) => expect(isValidSlug(slug)).toBe(false),
  );
  it("refuses more than 60 characters", () => {
    expect(isValidSlug("a".repeat(COURSE_SLUG_MAX))).toBe(true);
    expect(isValidSlug("a".repeat(COURSE_SLUG_MAX + 1))).toBe(false);
  });
});

describe("suggestSlug", () => {
  it("turns a title into a slug", () => {
    expect(suggestSlug("Public Speaking: the Basics!")).toBe("public-speaking-the-basics");
  });
  it("drops accents and edge hyphens", () => {
    expect(suggestSlug("  Café Résumé -- Guide ")).toBe("cafe-resume-guide");
  });
  it("cuts a long title at a word boundary within 60 characters", () => {
    const slug = suggestSlug("word ".repeat(30));
    expect(slug.length).toBeLessThanOrEqual(COURSE_SLUG_MAX);
    expect(isValidSlug(slug)).toBe(true);
    expect(slug.endsWith("-")).toBe(false);
  });
  it("gives an empty string when nothing usable is left", () => {
    expect(suggestSlug("!!! ???")).toBe("");
    expect(isValidSlug(suggestSlug("!!!"))).toBe(false);
  });
});

describe("initialsOf", () => {
  it("uses first and last word", () => {
    expect(initialsOf("Priya Sharma")).toBe("PS");
    expect(initialsOf("Dr. Anil Kumar Rao")).toBe("DR");
  });
  it("uses two letters of a single word and handles blanks", () => {
    expect(initialsOf("Madonna")).toBe("MA");
    expect(initialsOf("   ")).toBe("");
  });
});

describe("roundHours", () => {
  it("is 0 with no video time and at least half an hour otherwise", () => {
    expect(roundHours(0)).toBe(0);
    expect(roundHours(-5)).toBe(0);
    expect(roundHours(60)).toBe(0.5);
  });
  it("rounds to the nearest half hour", () => {
    expect(roundHours(3600)).toBe(1);
    expect(roundHours(3600 + 1000)).toBe(1.5); // 1h 17m is nearer 1.5 than 1
    expect(roundHours(3600 + 800)).toBe(1); // 1h 13m is nearer 1
    expect(roundHours(3 * 3600)).toBe(3);
  });
});

describe("validateCourseDetails", () => {
  it("accepts good details and cleans the text", () => {
    const res = validateCourseDetails({ ...good, title: "  Public   Speaking Basics ", riasecTypes: ["E", "S", "E"] });
    expect(res).toEqual({
      ok: true,
      details: { ...good, riasecTypes: ["E", "S"], priority: 50 },
    });
  });
  it("reports every bad field at once", () => {
    const res = validateCourseDetails({
      title: "ab",
      tagline: "",
      category: "Cooking",
      level: "Expert",
      price: -1,
      instructorName: "x",
    });
    expect(res).toEqual({
      ok: false,
      errors: {
        title: "too_short",
        tagline: "required",
        category: "invalid",
        level: "invalid",
        price: "invalid",
        instructorName: "too_short",
      },
    });
  });
  it("has one price: a list price in the input is ignored and never returned (D100)", () => {
    const res = validateCourseDetails({ ...good, price: 1999, listPrice: 1 } as typeof good);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.details).not.toHaveProperty("listPrice");
  });
  it("accepts a free course and refuses prices above the limit", () => {
    expect(validateCourseDetails({ ...good, price: 0 }).ok).toBe(true);
    expect(validateCourseDetails({ ...good, price: 100_001 }).ok).toBe(false);
  });
  it("checks text lengths", () => {
    expect(validateCourseDetails({ ...good, tagline: "x".repeat(161) })).toMatchObject({
      ok: false,
      errors: { tagline: "too_long" },
    });
    expect(validateCourseDetails({ ...good, title: 42 })).toMatchObject({ ok: false, errors: { title: "required" } });
  });
  it("allows at most three interest types, only the six letters", () => {
    expect(validateCourseDetails({ ...good, riasecTypes: ["R", "I", "A", "S"] })).toMatchObject({
      ok: false,
      errors: { riasecTypes: "too_long" },
    });
    expect(validateCourseDetails({ ...good, riasecTypes: ["X"] })).toMatchObject({
      ok: false,
      errors: { riasecTypes: "invalid" },
    });
    expect(validateCourseDetails({ ...good, riasecTypes: "E" })).toMatchObject({ ok: false });
    expect(validateCourseDetails({ ...good, riasecTypes: [] })).toMatchObject({ ok: true });
  });
});

describe("priority", () => {
  it("defaults to 50 and accepts whole numbers from 1 to 50", () => {
    expect(validateCourseDetails(good)).toMatchObject({ ok: true, details: { priority: 50 } });
    for (const priority of [1, 25, 50]) {
      expect(validateCourseDetails({ ...good, priority })).toMatchObject({ ok: true, details: { priority } });
    }
  });
  it.each([0, 51, -1, 2.5, Number.NaN, "7", null])("refuses %s", (priority) => {
    expect(validateCourseDetails({ ...good, priority })).toMatchObject({ ok: false, errors: { priority: "invalid" } });
  });
});

describe("checkPublishable", () => {
  it.each([
    [999, 1, 1, "ok"],
    [1, 5, 3, "ok"],
    [0, 1, 1, "no_price"],
    [-5, 1, 1, "no_price"],
    [9.5, 1, 1, "no_price"],
    [999, 0, 1, "no_lessons"],
    [0, 0, 0, "no_price"], // price is named first: "Set a price first"
    [999, 0, 0, "no_lessons"], // then lessons
    [999, 1, 0, "no_interest_tags"], // then the interest tags
  ])("price %s with %s published lessons and %s interest tags is %s", (price, lessons, tags, expected) => {
    expect(checkPublishable(price, lessons, tags)).toBe(expected);
  });
});

describe("leavesCourseWithoutLiveLesson", () => {
  it.each([
    ["published", 1, true, true],
    ["published", 2, true, false],
    ["published", 1, false, false], // lesson not live: nothing changes
    ["draft", 1, true, false],
    ["draft", 0, false, false],
  ] as const)("%s course, %s live lessons, lesson live %s -> %s", (state, count, live, expected) => {
    expect(leavesCourseWithoutLiveLesson(state, count, live)).toBe(expected);
  });
});
