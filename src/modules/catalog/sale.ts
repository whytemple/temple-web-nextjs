// What can be sold, for BOTH kinds of course (docs/specs/payments.md, "Real courses"). Sample courses and bundles are
// static (products.ts, pure); a real course is a `courses` row (D98). Public through catalog/service.ts.
// Prices are read here on the server only; the browser never sends an amount.
import { BUNDLES, COURSES } from "./courses";
import { sampleCourseTitles, sampleProductForSale, toPaise, type ProductForSale, type ProductKind } from "./products";
import * as repo from "./repo";

/**
 * A course or bundle with its server-side price in paise, or null if it cannot be sold. Samples are checked first (no
 * database call). A real course is for sale only while published, at `courses.price` (the list price is never charged,
 * D100), and never at ₹0 (the gateway minimum is ₹1; a free course is not a Phase 1 product).
 * `includeDrafts` is for the admin only (a coupon or offer set up before launch); checkout never passes it.
 */
export async function getProductForSale(
  kind: ProductKind,
  slug: string,
  opts: { includeDrafts?: boolean } = {},
): Promise<ProductForSale | null> {
  const sample = sampleProductForSale(kind, slug);
  if (sample || kind !== "course") return sample;
  const row = await repo.getCourseRow(slug);
  if (!row || row.price < 1) return null;
  if (row.state !== "published" && !opts.includeDrafts) return null;
  return { kind, slug, title: row.title, pricePaise: toPaise(row.price), courseSlugs: [slug] };
}

/** True for a sample course or bundle (static demo content). Real courses are database rows and never samples. */
export function isSampleProduct(kind: ProductKind, slug: string): boolean {
  return sampleProductForSale(kind, slug) !== null;
}

/** Course titles by slug, sample or real (any state); unknown slugs are left out. */
export async function courseTitles(slugs: readonly string[]): Promise<Map<string, string>> {
  const titles = sampleCourseTitles(slugs);
  const rest = [...new Set(slugs.filter((slug) => !titles.has(slug)))];
  for (const row of await repo.courseTitleRows(rest)) titles.set(row.slug, row.title);
  return titles;
}

/** Product titles keyed "<kind>:<slug>", for the admin screens. Unknown products are left out. */
export async function productTitles(
  refs: readonly { kind: ProductKind; slug: string }[],
): Promise<Map<string, string>> {
  const courses = await courseTitles(refs.filter((r) => r.kind === "course").map((r) => r.slug));
  const out = new Map<string, string>();
  for (const r of refs) {
    const title = r.kind === "course" ? courses.get(r.slug) : sampleProductForSale(r.kind, r.slug)?.title;
    if (title) out.set(`${r.kind}:${r.slug}`, title);
  }
  return out;
}

export type ProductOption = { value: string; label: string };

/**
 * What a coupon or institution offer can be limited to, as "<kind>:<slug>" values for the admin forms: real courses
 * (drafts marked, so an admin can prepare a launch), then the sample courses and the bundles.
 */
export async function listProductOptions(): Promise<ProductOption[]> {
  const real = await repo.listCourseRows(true);
  return [
    ...real.map((c) => ({
      value: `course:${c.slug}`,
      label: c.state === "published" ? c.title : `${c.title} (draft)`,
    })),
    ...COURSES.map((c) => ({ value: `course:${c.slug}`, label: c.title })),
    ...BUNDLES.map((b) => ({ value: `bundle:${b.slug}`, label: `${b.title} (bundle)` })),
  ];
}
