import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CourseExperience } from "@/components/learn/course-experience";
import { RealCourse, RealCourseSkeleton } from "@/components/learn/real-course";
import { brand } from "@/config/brand";
import { env } from "@/lib/env";
import { getSession } from "@/modules/auth/service";
import { COURSES } from "@/modules/catalog/courses";
import { sampleSummaryFor } from "@/modules/catalog/course-summary";
import { bundlesForCourse, getCourseSummary } from "@/modules/catalog/service";
import { hasAccess, offerFor } from "@/modules/commerce/service";

// Everything on this page depends on the slug, so the shared App Shell (Partial Prefetching) would be an empty
// skeleton. Let navigation wait for the course instead; reading params outside Suspense also keeps notFound() a real 404.
export const instant = false;

// Only the sample courses are built ahead of time. A real course is a database row (D98), so its page is made on the
// first request for its slug.
export function generateStaticParams() {
  return COURSES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseSummary(slug);
  // A draft's name must not leak into the page title of a page that is not found for visitors.
  if (!course || course.state !== "published") return { title: "Course" };
  // The shared-link title and description (E2-S6); the image is this segment's opengraph-image.tsx.
  return {
    title: course.title,
    description: course.tagline,
    // A child's openGraph replaces the root's whole object, so the site name and type are repeated here.
    openGraph: {
      type: "website",
      siteName: brand.name,
      title: course.title,
      description: course.tagline,
      url: `/learn/${slug}`,
    },
    twitter: { card: "summary_large_image", title: course.title, description: course.tagline },
  };
}

// The bot-check site key for the checkout's OTP step (public; the test key outside production, as on /login).
const SITE_KEY = env.TURNSTILE_SITE_KEY ?? "1x00000000000000000000BB";

// Ownership is request-time data (session + entitlements), read inside Suspense (Cache Components). The fallback is the
// same page with `owned={null}`: no price or progress until it is known, so nobody sees the wrong state. The "with code"
// price is read here too: it is the offer bar's coupon (D108), shown only when the bar is live and the coupon works here.
async function CourseWithOwnership({ slug }: { slug: string }) {
  await connection(); // request time only: the offer check reads the clock (coupon end date)
  // The offer does not depend on the learner, so it is read alongside the ownership check and dropped if owned.
  const [owned, maybeOffer] = await Promise.all([
    getSession().then((session) => (session ? hasAccess(session.userId, slug) : false)),
    offerFor("course", slug),
  ]);
  const offer = owned ? null : maybeOffer;
  return (
    <CourseExperience slug={slug} owned={owned} offer={offer} bundles={bundlesForCourse(slug)} siteKey={SITE_KEY} />
  );
}

export default async function CoursePage({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  // A sample course reads no course data from the database, only the learner's ownership (inside Suspense).
  if (sampleSummaryFor(slug)) {
    return (
      <Suspense
        fallback={<CourseExperience slug={slug} owned={null} bundles={bundlesForCourse(slug)} siteKey={SITE_KEY} />}
      >
        <CourseWithOwnership slug={slug} />
      </Suspense>
    );
  }
  // Anything else is a real course (or nothing): it reads the database at request time, so inside Suspense. RealCourse
  // answers "not found" for an unknown slug and for a course that is not published (admins excepted). A published real
  // course is sold through the same checkout (docs/specs/payments.md, "Real courses").
  return (
    <Suspense fallback={<RealCourseSkeleton />}>
      <RealCourse slug={slug} siteKey={SITE_KEY} />
    </Suspense>
  );
}
