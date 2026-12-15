import { describe, expect, it } from "vitest";
import { REPORT_BUILD_MS, reportBuildMsLeft } from "./finishing";

const DONE = "2026-12-15T10:00:00.000Z";
const at = (ms: number) => new Date(new Date(DONE).getTime() + ms);

describe("reportBuildMsLeft", () => {
  it("counts down from the moment the quiz was scored", () => {
    expect(reportBuildMsLeft(DONE, at(0))).toBe(REPORT_BUILD_MS);
    expect(reportBuildMsLeft(DONE, at(2000))).toBe(REPORT_BUILD_MS - 2000);
  });
  it("is 0 once the window is over, and for a date it cannot read", () => {
    expect(reportBuildMsLeft(DONE, at(REPORT_BUILD_MS))).toBe(0);
    expect(reportBuildMsLeft(DONE, at(60_000))).toBe(0);
    expect(reportBuildMsLeft("nonsense", at(0))).toBe(0);
  });
  it("is 0 for a result dated in the future (a clock that is off must not trap anyone on the screen)", () => {
    expect(reportBuildMsLeft(DONE, at(-1000))).toBe(0);
  });
});
