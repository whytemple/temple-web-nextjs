// Seeds local/dev data. Never run against production. Safe to run twice: a course that already has lessons is skipped,
// an existing coupon or offer bar is left as it is.
//
// Offer bar (D108): the New Year coupon and the top bar that features it.
//
// Video (docs/specs/video.md, "Dev data"): one published lesson per SAMPLE course lesson (courses.ts), each with one ready
// FAKE video (the fake adapter plays public/sample/lecture.mp4), and every admin account gets access to every course,
// sample and real. Real courses (database rows, D98) get their lessons through the admin screens, not from this script.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { parseEnv } from "@/lib/env-schema";

const env = parseEnv();
if (env.NODE_ENV === "production") {
  console.error("seed: refusing to run in production");
  process.exit(1);
}

// The local offer bar (D108): the New Year coupon, 25% off any course or bundle until the end of 15 Jan 2027, India time
// (midnight IST = 18:30 UTC the day before), featured in the top bar. In production an admin makes both in /admin.
const NEW_YEAR = { code: "NEWYEAR26", kind: "percent", value: 25, endsAt: new Date("2027-01-15T18:30:00Z") } as const;
const NEW_YEAR_BAR = { leadText: "New Year offer:", highlight: "25% off every course" };

async function main() {
  // Loaded after the production check, so a production run never opens a database connection.
  const { db } = await import("@/lib/db");
  const { authUser } = await import("@/modules/auth/schema");
  const { COURSES } = await import("@/modules/catalog/courses");
  const { courses: realCourses } = await import("@/modules/catalog/schema");
  const { seedLessonsFor } = await import("@/modules/catalog/seed-data");
  const { lessons, videos } = await import("@/modules/catalog/schema");
  const { entitlements } = await import("@/modules/commerce/schema");
  const { coupons, offerBar } = await import("@/modules/commerce/schema");

  let createdLessons = 0;
  for (const course of COURSES) {
    const existing = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.courseSlug, course.slug))
      .limit(1);
    if (existing.length > 0) continue;
    const now = new Date();
    await db.transaction(async (tx) => {
      for (const row of seedLessonsFor(course)) {
        const lessonId = randomUUID();
        const videoId = randomUUID();
        await tx.insert(lessons).values({
          id: lessonId,
          courseSlug: course.slug,
          title: row.title,
          position: row.position,
          isPreview: row.isPreview,
          currentVideoId: videoId,
          publishedAt: now,
        });
        await tx.insert(videos).values({
          id: videoId,
          lessonId,
          provider: "fake",
          providerRef: `videos/${videoId}`,
          state: "ready",
          declaredSizeBytes: 1_000_000,
          sizeBytes: 1_000_000,
          durationSec: row.durationSec,
          fastStart: true,
          readyAt: now,
        });
        createdLessons++;
      }
    });
  }

  const admins = await db.select({ id: authUser.id }).from(authUser).where(eq(authUser.role, "admin"));
  const courseSlugs = [
    ...COURSES.map((c) => c.slug),
    ...(await db.select({ slug: realCourses.slug }).from(realCourses)).map((c) => c.slug),
  ];
  for (const admin of admins) {
    for (const slug of courseSlugs) {
      // The partial unique index keeps one active row per user and course, so re-running adds nothing.
      await db
        .insert(entitlements)
        .values({ userId: admin.id, courseSlug: slug, source: "manual", grantedBy: admin.id })
        .onConflictDoNothing();
    }
  }

  const added = await db.insert(coupons).values(NEW_YEAR).onConflictDoNothing().returning({ code: coupons.code });
  console.log(added.length ? `seed: coupon ${NEW_YEAR.code} added` : `seed: coupon ${NEW_YEAR.code} already there`);

  // Only when there is no bar yet: a bar you changed in /admin/coupons/bar is kept.
  const [coupon] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, NEW_YEAR.code));
  const bar = await db
    .insert(offerBar)
    .values({ id: 1, enabled: true, couponId: coupon!.id, ...NEW_YEAR_BAR })
    .onConflictDoNothing()
    .returning({ id: offerBar.id });
  console.log(bar.length ? "seed: offer bar added" : "seed: offer bar already there");
  // Help content (E11-S4): dummy FAQ and contact details, only into an EMPTY table / missing row, so edits made in
  // /admin/help are kept (and an admin who deleted every question does not get them back on the next seed).
  const { DEFAULT_CONTACT, DEFAULT_FAQ } = await import("@/modules/content/seed-data");
  const { faqItems, supportContact } = await import("@/modules/content/schema");
  const hasFaq = (await db.select({ id: faqItems.id }).from(faqItems).limit(1)).length > 0;
  if (!hasFaq) await db.insert(faqItems).values(DEFAULT_FAQ.map((f, i) => ({ ...f, position: i + 1 })));
  console.log(hasFaq ? "seed: FAQ already there" : `seed: ${DEFAULT_FAQ.length} FAQ items added`);
  const contact = await db
    .insert(supportContact)
    .values({ id: 1, ...DEFAULT_CONTACT })
    .onConflictDoNothing()
    .returning({ id: supportContact.id });
  console.log(contact.length ? "seed: support contact added" : "seed: support contact already there");
  console.log(`seed: ${createdLessons} lessons created, ${admins.length} admin account(s) have access to every course`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error("seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
