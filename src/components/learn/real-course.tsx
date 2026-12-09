import { getSession } from "@/modules/auth/service";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  getCourseContent,
  getCourseSummary,
  listCourseResourcesForLearners,
  listLessons,
  lastTouchedLesson,
  listProgress,
} from "@/modules/catalog/service";
import { hasAccess, offerFor } from "@/modules/commerce/service";
import { RealCourseExperience } from "./real-course-experience";

/**
 * Course page for a REAL course (docs/specs/video.md): published lessons, the learner's access and saved progress come
 * from the database. All of it is request-time work, so the page wraps this component in <Suspense>.
 * A course that is not published (docs/specs/add-course.md, section 5): an admin sees it with a "Draft" strip; a learner
 * who has already bought it sees "not available right now" (their purchase is safe, it is not a lost page); everyone
 * else gets not found.
 * The course text comes from `getCourseContent` (the admin's text, or courses.ts until one is saved); the course object
 * itself holds an icon component, so only plain data is passed down.
 * A published course is sold through the same checkout as sample courses (docs/specs/payments.md, "Real courses").
 */
export async function RealCourse({
  slug,
  siteKey,
}: {
  slug: string;
  /** The bot-check site key for the checkout's OTP step (public, not a secret). */
  siteKey: string;
}) {
  const [course, session] = await Promise.all([getCourseSummary(slug), getSession()]);
  if (!course || course.kind !== "real") notFound();
  const unpublished = course.state !== "published";
  const isAdmin = session?.role === "admin";
  if (unpublished && !isAdmin) {
    if (session && (await hasAccess(session.userId, slug))) return <CourseUnavailable title={course.title} />;
    notFound();
  }

  const [lessons, resources, content] = await Promise.all([
    listLessons(slug),
    listCourseResourcesForLearners(slug),
    getCourseContent(slug),
  ]);
  if (!content) notFound();
  // For sale only while published and priced (docs/specs/payments.md, "Real courses"); checkout checks again on Pay.
  const forSale = !unpublished && course.price >= 1;
  await connection(); // request time only: the offer check reads the clock (coupon end date)
  // The offer does not depend on the learner, so it is read alongside the ownership check and dropped if owned.
  const [owned, maybeOffer] = await Promise.all([
    session ? hasAccess(session.userId, slug) : false,
    forSale ? offerFor("course", slug) : null,
  ]);
  const offer = owned ? null : maybeOffer;
  const [progress, resumeLessonId] = session
    ? await Promise.all([listProgress(session.userId, slug), owned ? lastTouchedLesson(session.userId, slug) : null])
    : [new Map(), null];

  return (
    <>
      {unpublished && <DraftStrip slug={slug} />}
      <RealCourseExperience
        course={{
          slug: course.slug,
          title: course.title,
          category: course.category,
          level: course.level,
          hours: course.hours,
          price: course.price,
          instructorName: course.instructorName,
        }}
        content={content}
        lessons={lessons}
        resources={resources}
        loggedIn={session !== null}
        owned={owned}
        forSale={forSale}
        offer={offer}
        siteKey={siteKey}
        progress={Object.fromEntries(progress)}
        resumeLessonId={resumeLessonId}
      />
    </>
  );
}

/** What shows while the lessons and access load (the static shell around it is already on screen). */
export function RealCourseSkeleton() {
  return (
    <div className="mx-auto max-w-295 px-4.5 py-10 sm:px-6" aria-busy="true" aria-label="Loading course">
      <div className="h-9 w-2/3 max-w-lg animate-pulse rounded-xl bg-mist motion-reduce:animate-none" />
      <div className="mt-6 aspect-video w-full animate-pulse rounded-[28px] bg-mist motion-reduce:animate-none" />
    </div>
  );
}

/** Shown to an admin above a course that learners cannot see yet. */
function DraftStrip({ slug }: { slug: string }) {
  return (
    <div className="border-b border-sun-200 bg-sun-100" role="note" data-testid="draft-strip">
      <p className="mx-auto flex max-w-295 flex-wrap items-center gap-x-3 gap-y-1 px-4.5 py-3 text-sm text-sun-700 sm:px-6">
        <strong className="font-bold">Draft: only admins can see this course.</strong>
        <Link
          href={`/admin/courses/${slug}`}
          className="min-h-11 content-center font-semibold underline underline-offset-2"
        >
          Open it in the admin to publish
        </Link>
      </p>
    </div>
  );
}

/** What a learner who already owns the course sees while it is unpublished: calm, and their purchase is safe. */
function CourseUnavailable({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-295 px-4.5 py-16 sm:px-6" data-testid="course-unavailable">
      <h1 className="font-display text-3xl font-normal text-ink">{title}</h1>
      <p className="mt-3 max-w-xl text-lg text-body">
        This course is not available right now. Your access is safe: it will be here again when the course is back.
      </p>
      <Link
        href="/learn"
        className="mt-6 inline-flex min-h-12 items-center rounded-full border-[1.5px] border-brand-600 bg-brand-600 px-5.5 font-bold text-white hover:border-brand-800 hover:bg-brand-800"
      >
        Browse other courses
      </Link>
    </div>
  );
}
