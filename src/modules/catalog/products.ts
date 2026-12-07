// Pure: what can be sold from the SAMPLE catalog (courses.ts). No server code, no database, so unit tests need neither.
// The lookup for both kinds of course (samples + the `courses` table) is sale.ts, public through catalog/service.ts.
import { BUNDLES, getBundle, getCourse, type Bundle } from "./courses";

export type { Bundle } from "./courses";

// ---- Products for sale (commerce, D86, D99) ------------------------------------------------------------------------
// Prices are read here on the server only; the browser never sends an amount. Commerce snapshots what it sold on the
// order, so it does not depend on these sample prices staying the same.

export type ProductKind = "course" | "bundle";

export type ProductForSale = {
  kind: ProductKind;
  slug: string;
  title: string;
  pricePaise: number;
  /** The courses this product unlocks. A single course unlocks itself. */
  courseSlugs: string[];
};

/** Catalog prices are whole rupees; money elsewhere is integer paise. */
export const toPaise = (rupees: number) => Math.round(rupees * 100);

/** A sample course or bundle with its server-side price in paise, or null if there is no such sample product. */
export function sampleProductForSale(kind: ProductKind, slug: string): ProductForSale | null {
  if (kind === "course") {
    const course = getCourse(slug);
    if (!course) return null;
    return {
      kind,
      slug,
      title: course.title,
      pricePaise: toPaise(course.price),
      courseSlugs: [slug],
    };
  }
  if (kind === "bundle") {
    const bundle = getBundle(slug);
    if (!bundle) return null;
    return {
      kind,
      slug,
      title: bundle.title,
      pricePaise: toPaise(bundle.price),
      courseSlugs: [...bundle.courseSlugs],
    };
  }
  return null;
}

/** Every bundle that contains this course, for the "Save with the bundle" card on the course page. */
export function bundlesForCourse(courseSlug: string): Bundle[] {
  return BUNDLES.filter((b) => b.courseSlugs.includes(courseSlug));
}

export function listBundles(): Bundle[] {
  return BUNDLES;
}

/** Sample course titles by slug; unknown slugs (including real courses) are left out. */
export function sampleCourseTitles(slugs: readonly string[]): Map<string, string> {
  const titles = new Map<string, string>();
  for (const slug of slugs) {
    const course = getCourse(slug);
    if (course) titles.set(slug, course.title);
  }
  return titles;
}
