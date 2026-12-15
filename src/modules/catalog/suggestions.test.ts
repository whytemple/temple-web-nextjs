import { describe, expect, it } from "vitest";
import { sampleSummaries } from "./course-summary";
import { rankCourses, type RankableCourse } from "./suggestions";

const candidates: RankableCourse[] = sampleSummaries();
const coursesForInterests = (types: Parameters<typeof rankCourses>[1], limit?: number) =>
  rankCourses(candidates, types, limit);

const course = (
  slug: string,
  riasecTypes: RankableCourse["riasecTypes"],
  priority = 50,
  publishedAt = 0,
): RankableCourse => ({ slug, title: slug, tagline: "t", riasecTypes, priority, publishedAt });
const slugs = (r: { courses: { slug: string }[] }) => r.courses.map((c) => c.slug);

describe("rankCourses", () => {
  it("puts the course that matches the learner's first interest on top", () => {
    const { courses, fallback } = coursesForInterests(["I", "C", "R"]);
    expect(fallback).toBe(false);
    expect(courses[0]!.slug).toBe("data-analytics-foundations"); // types I, C: 3 + 2 points
  });

  it("a course whose first tag matches beats one that lists the same interest second (learner E, I, A)", () => {
    const first = course("first-tag", ["E", "C"], 50, 1); // E first: 3 * 3 = 9
    const second = course("second-tag", ["C", "E"], 50, 2); // E second: 3 * 2 = 6, newer but must lose
    expect(slugs(rankCourses([second, first], ["E", "I", "A"]))).toEqual(["first-tag", "second-tag"]);
    expect(slugs(rankCourses([first, second], ["E", "I", "A"]))).toEqual(["first-tag", "second-tag"]);
  });

  it("tag order beats priority; priority only breaks an exact tie", () => {
    const a = course("a", ["E", "S"], 9); // learner E, S: 3*3 + 2*2 = 13
    const b = course("b", ["S", "E"], 1); // 2*3 + 3*2 = 12
    expect(slugs(rankCourses([a, b], ["E", "S", "C"]))).toEqual(["a", "b"]);
    const c = course("c", ["I"], 9);
    const d = course("d", ["I"], 1);
    expect(slugs(rankCourses([c, d], ["I"]))).toEqual(["d", "c"]);
  });

  it("more points beat a better priority", () => {
    const first = course("a-priority-1", ["E"], 1); // 3 * 3 = 9
    const second = course("b-priority-50", ["E", "S", "C"], 50); // E 9 + S 2*2 + C 1*1 = 14
    expect(slugs(rankCourses([first, second], ["E", "S", "C"]))).toEqual(["b-priority-50", "a-priority-1"]);
  });

  it("breaks an equal-points tie by the lower priority number", () => {
    const low = course("z-low", ["I"], 5);
    const high = course("a-high", ["I"], 20);
    expect(slugs(rankCourses([high, low], ["I"]))).toEqual(["z-low", "a-high"]);
  });

  it("breaks a full tie by the newer course, then by slug", () => {
    const old = course("a-old", ["I"], 10, 1000);
    const fresh = course("z-new", ["I"], 10, 2000);
    expect(slugs(rankCourses([old, fresh], ["I"]))).toEqual(["z-new", "a-old"]);
    const x = course("x", ["I"], 10, 5);
    const y = course("y", ["I"], 10, 5);
    expect(slugs(rankCourses([y, x], ["I"]))).toEqual(["x", "y"]);
  });

  it("puts a real course before a sample course on a tie (samples sit after priority 50)", () => {
    const real = course("real-course", ["I", "C"], 50, 1);
    const sample = candidates.find((c) => c.slug === "data-analytics-foundations")!; // I, C too
    expect(slugs(rankCourses([sample, real], ["I", "C"]))[0]).toBe("real-course");
  });

  it("returns at most `limit` courses, none with zero matching types", () => {
    const { courses } = coursesForInterests(["R", "I", "A"], 2);
    expect(courses).toHaveLength(2);
    const matching = new Set(
      candidates.filter((c) => c.riasecTypes.some((t) => ["R", "I", "A"].includes(t))).map((c) => c.slug),
    );
    for (const c of courses) expect(matching.has(c.slug)).toBe(true);
  });

  it("falls back to the first courses by priority for a flat profile (no code), and says so", () => {
    const list = [course("c", ["I"], 30), course("a", ["R"], 10), course("b", ["A"], 20), course("d", ["S"], 5)];
    const result = rankCourses(list, []);
    expect(result.fallback).toBe(true);
    expect(slugs(result)).toEqual(["d", "a", "b"]);
  });

  it("falls back too when no course matches the learner's code", () => {
    const result = rankCourses([course("a", ["R"], 2), course("b", ["A"], 1)], ["E", "C", "S"]);
    expect(result.fallback).toBe(true);
    expect(slugs(result)).toEqual(["b", "a"]);
  });

  it("hands out plain fields only (no icon component, price or priority) so a client component can take them", () => {
    const [first] = coursesForInterests(["I"]).courses;
    expect(Object.keys(first!).sort()).toEqual(["category", "coverUrl", "slug", "tagline", "title"]);
    expect(() => JSON.stringify(first)).not.toThrow();
  });

  it("gives every sample course at least one interest type", () => {
    for (const c of candidates) expect(c.riasecTypes.length).toBeGreaterThan(0);
  });
});
