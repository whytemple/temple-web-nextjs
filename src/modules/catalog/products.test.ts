import { describe, expect, it } from "vitest";
import { BUNDLES, COURSES } from "./courses";
import { bundlesForCourse, sampleCourseTitles, sampleProductForSale } from "./products";

describe("products for sale", () => {
  it("prices a course in paise and has it unlock itself", () => {
    const course = COURSES[0]!;
    expect(sampleProductForSale("course", course.slug)).toEqual({
      kind: "course",
      slug: course.slug,
      title: course.title,
      pricePaise: course.price * 100,
      courseSlugs: [course.slug],
    });
  });

  it("prices a bundle at its fixed price and lists every course it unlocks", () => {
    const bundle = BUNDLES[0]!;
    const product = sampleProductForSale("bundle", bundle.slug)!;
    expect(product.pricePaise).toBe(bundle.price * 100);
    expect(product.courseSlugs).toEqual(bundle.courseSlugs);
    expect(Number.isInteger(product.pricePaise)).toBe(true);
  });

  it("returns null for an unknown slug, or a slug of the other kind", () => {
    expect(sampleProductForSale("course", "no-such-course")).toBeNull();
    expect(sampleProductForSale("bundle", "no-such-bundle")).toBeNull();
    expect(sampleProductForSale("bundle", COURSES[0]!.slug)).toBeNull();
    expect(sampleProductForSale("course", BUNDLES[0]!.slug)).toBeNull();
  });

  it("finds the bundles that contain a course", () => {
    const bundle = BUNDLES[0]!;
    const slug = bundle.courseSlugs[0]!;
    expect(bundlesForCourse(slug).map((b) => b.slug)).toContain(bundle.slug);
    for (const b of bundlesForCourse(slug)) expect(b.courseSlugs).toContain(slug);
    expect(bundlesForCourse("no-such-course")).toEqual([]);
  });

  it("keeps sample bundles valid: real courses, no slug clash with a course, at least ₹1, cheaper than its courses bought one by one", () => {
    const courseSlugs = new Set(COURSES.map((c) => c.slug));
    for (const b of BUNDLES) {
      expect(courseSlugs.has(b.slug)).toBe(false);
      expect(b.courseSlugs.length).toBeGreaterThan(1);
      for (const slug of b.courseSlugs) expect(courseSlugs.has(slug)).toBe(true);
      expect(b.price).toBeGreaterThanOrEqual(1);
      const separately = b.courseSlugs.reduce((sum, slug) => sum + COURSES.find((c) => c.slug === slug)!.price, 0);
      expect(b.price).toBeLessThan(separately);
    }
  });

  it("gives course titles by slug, skipping unknown ones", () => {
    const titles = sampleCourseTitles([COURSES[0]!.slug, "no-such-course"]);
    expect(titles.get(COURSES[0]!.slug)).toBe(COURSES[0]!.title);
    expect(titles.has("no-such-course")).toBe(false);
  });
});
