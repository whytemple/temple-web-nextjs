import { describe, expect, it } from "vitest";
import { resumeLessonId, type ResumeProgress } from "./resume-rules";

const L = ["a", "b", "c", "d"];
const p = (lessonId: string, updatedAtMs: number, completed = false): ResumeProgress => ({
  lessonId,
  completed,
  updatedAtMs,
});

describe("resumeLessonId", () => {
  it.each([
    ["no lessons", [], [], null],
    ["no progress: the first lesson", L, [], "a"],
    ["touched last, not finished: that lesson", L, [p("a", 1, true), p("c", 5), p("b", 3)], "c"],
    [
      "touched last is completed, a later one is unfinished: the next unfinished",
      L,
      [p("a", 1, true), p("b", 2, true)],
      "c",
    ],
    ["skips finished lessons after it", L, [p("b", 5, true), p("c", 2, true)], "d"],
    ["completed the very last lesson: stay on it", L, [p("d", 9, true), p("a", 1, true)], "d"],
    ["everything after it is finished: stay on it", L, [p("b", 9, true), p("c", 2, true), p("d", 3, true)], "b"],
    ["an earlier unfinished lesson does not pull it back", L, [p("a", 1), p("c", 9, true)], "d"],
    ["tie on time: the later lesson wins", L, [p("a", 5), p("b", 5)], "b"],
    ["progress on a lesson that is no longer visible is ignored", L, [p("zzz", 99), p("b", 2)], "b"],
    ["only invisible progress: the first lesson", L, [p("zzz", 99)], "a"],
  ] as const)("%s", (_name, lessons, progress, expected) => {
    expect(resumeLessonId(lessons, progress)).toBe(expected);
  });
});
