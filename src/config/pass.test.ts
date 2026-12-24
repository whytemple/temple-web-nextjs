import { describe, expect, it } from "vitest";
import {
  gstInside,
  newLearnerSaving,
  parsePlan,
  passCheckoutHref,
  passName,
  perDay,
  perMonth,
  priceToday,
  rs,
  yearlySaving,
} from "./pass";
import { brand } from "./brand";

describe("pass display config", () => {
  it("names the Pass after the brand", () => {
    expect(passName).toBe(`${brand.name} Pass`);
  });

  it("prices each plan for new and returning learners", () => {
    expect(priceToday("yearly", true)).toBe(699);
    expect(priceToday("yearly", false)).toBe(999);
    expect(priceToday("monthly", true)).toBe(99);
    expect(priceToday("monthly", false)).toBe(99);
  });

  it("gives the new-learner saving only on yearly", () => {
    expect(newLearnerSaving("yearly", true)).toBe(300);
    expect(newLearnerSaving("yearly", false)).toBe(0);
    expect(newLearnerSaving("monthly", true)).toBe(0);
  });

  it("compares yearly with twelve monthly payments", () => {
    expect(yearlySaving(true)).toBe(489);
    expect(yearlySaving(false)).toBe(189);
  });

  it("spreads a yearly price per month and per day", () => {
    expect(perMonth(699)).toBe(58);
    expect(perMonth(999)).toBe(83);
    expect(perDay(699)).toBe(1.92);
    expect(perDay(999)).toBe(2.74);
  });

  it("finds the GST inside an inclusive price", () => {
    expect(gstInside(699)).toBe(106.63);
    expect(gstInside(99)).toBe(15.1);
  });

  it("formats rupees the Indian way", () => {
    expect(rs(1188)).toBe("₹1,188");
    expect(rs(1.92)).toBe("₹1.92");
  });

  it("reads only known plan names", () => {
    expect(parsePlan("monthly")).toBe("monthly");
    expect(parsePlan("yearly")).toBe("yearly");
    expect(parsePlan("weekly")).toBe("yearly");
    expect(parsePlan(null)).toBe("yearly");
  });

  it("builds the Pass checkout link", () => {
    expect(passCheckoutHref()).toBe("/pass/checkout");
    expect(passCheckoutHref("gd-mastery")).toBe("/pass/checkout?course=gd-mastery");
    expect(passCheckoutHref(undefined, "monthly")).toBe("/pass/checkout?plan=monthly");
  });
});
