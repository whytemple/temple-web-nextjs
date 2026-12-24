"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePassUi } from "@/components/pass/pass-ui-context";
import { PassStatusCard } from "@/components/pass/pass-sections";
import { ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/misc";
import { allLessons, COURSES, getCourse, SHOW_SAMPLE_COURSES, type Course } from "@/modules/catalog/courses";
import { sampleSummary } from "@/modules/catalog/course-summary";
import type { CourseSummary } from "@/modules/catalog/types";
import type { CourseLearning } from "@/modules/catalog/service";
import { useAppState } from "@/lib/store";
import { CourseCard } from "./course-card";

/** How many not-owned courses the "More courses" section shows. */
const MORE_LIMIT = 4;

/**
 * V5 My Learning (row 10). Owned courses come from the server (commerce entitlements); `ownedSlugs` is null while they
 * load. Owned REAL courses arrive as summaries in `realCourses` and are listed first (docs/specs/payments.md, "Real
 * courses"); their progress is on the server, shown on the course page. Sample-course progress stays in this browser.
 * `report` is the server-rendered report card.
 * With the Phase 1B Pass screens on (PASS_UI, display only) a Pass card sits in the header (the "no Pass yet" state: no
 * Pass backend yet) and the empty state talks about enrolling (P1B-MyLearning board).
 */
export function MyLearning({
  ownedSlugs,
  realCourses = [],
  learning = {},
  report,
  siteKey,
}: {
  ownedSlugs: string[] | null;
  /** The learner's owned real courses (any state: an unpublished one they bought is still theirs, D98). */
  realCourses?: CourseSummary[];
  /** Where the learner is in each owned real course (done of total, lesson to continue at), by slug. */
  learning?: Record<string, CourseLearning>;
  report?: ReactNode;
  /** Bot-check site key for the checkout's OTP step (D101), used by the course cards' Buy now. Public, not a secret. */
  siteKey: string;
}) {
  const state = useAppState();
  const pass = usePassUi();
  const hydrated = ownedSlugs !== null;
  const owned = ownedSlugs ?? [];
  const courses = owned.map(getCourse).filter((c): c is Course => !!c);
  const enrolled = [...realCourses, ...courses.map(sampleSummary)];
  const learningFor = (slug: string) => {
    const l = learning[slug];
    return l ? { done: l.done, total: l.total, resumeLessonId: l.resumeLessonId } : undefined;
  };
  const more = SHOW_SAMPLE_COURSES ? COURSES.filter((c) => !owned.includes(c.slug)).slice(0, MORE_LIMIT) : [];

  // "Continue learning": the first course that is started but not finished.
  const progressOf = (c: Course) => {
    const lessons = allLessons(c);
    const done = state.progress[c.slug] ?? [];
    return { lessons, done, next: lessons.findIndex((l) => !done.includes(l.id)) };
  };
  const ongoing = courses.map((c) => ({ course: c, ...progressOf(c) })).find((p) => p.done.length > 0 && p.next !== -1);

  return (
    <div>
      <section className="hero-glow border-b border-line">
        <div className="mx-auto max-w-7xl px-4.5 pt-14 pb-11 sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3.5 py-2 text-sm font-semibold text-brand-700">
            <i className="size-1.75 rounded-full bg-brand-600" aria-hidden /> My Learning
          </span>
          <h1 className="mt-4.5 font-display text-[clamp(34px,4.6vw,56px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
            Your courses, <span className="text-brand-600">all in one place.</span>
          </h1>

          {hydrated && ongoing && (
            <div className="mt-6.5 flex max-w-215 flex-wrap items-center gap-x-7 gap-y-4 rounded-[20px] border border-line bg-white px-5.5 py-4.5">
              <div className="min-w-55 flex-1">
                <p className="text-xs font-bold tracking-[1.4px] text-brand-600 uppercase">Continue learning</p>
                <p className="mt-1 mb-0.5 font-display text-2xl text-ink">{ongoing.course.title}</p>
                <p className="text-sm text-muted">
                  Lesson {ongoing.next + 1} of {ongoing.lessons.length} · pick up where you left off
                </p>
              </div>
              <div className="min-w-50 flex-1">
                <div className="mb-1.5 flex justify-between text-[13px] font-semibold text-muted">
                  <span>
                    {ongoing.done.length} of {ongoing.lessons.length} lessons
                  </span>
                  <span>{Math.round((ongoing.done.length / ongoing.lessons.length) * 100)}%</span>
                </div>
                <ProgressBar
                  value={ongoing.done.length / ongoing.lessons.length}
                  aria-label={`${ongoing.course.title} progress`}
                />
              </div>
              <ButtonLink href={`/learn/${ongoing.course.slug}`}>Resume</ButtonLink>
            </div>
          )}

          {pass && <PassStatusCard className="mt-4 max-w-215" />}

          {report && <div className="mt-4">{report}</div>}

          <nav aria-label="Account" className="mt-4 flex flex-wrap gap-x-6" data-testid="my-account-links">
            <Link
              href="/my-self/profile"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
            >
              Edit my profile
            </Link>
            <Link
              href="/help"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
            >
              Help and FAQ
            </Link>
          </nav>
        </div>
      </section>

      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4.5 pt-12 pb-14 sm:px-6">
          <h2 className="mb-5.5 font-display text-[clamp(26px,3vw,36px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
            Enrolled courses
          </h2>
          {!hydrated ? (
            <div className="h-48 animate-pulse rounded-[20px] bg-mist" aria-busy="true" />
          ) : enrolled.length === 0 ? (
            <div className="max-w-155 rounded-[20px] border border-line bg-paper p-8">
              <p className="mb-1.5 font-display text-[26px] text-ink">Nothing here yet</p>
              <p className="mb-4.5 text-base leading-relaxed text-body">
                {pass
                  ? "Courses you enroll in show up here with your progress. Start with your free career report, or watch the first lesson of any course."
                  : "Courses you buy appear here with every lesson unlocked. Each course lets you preview its first lessons for free."}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <ButtonLink href="/learn">Browse courses</ButtonLink>
                {pass && (
                  <ButtonLink href="/discover" variant="secondary">
                    See my report
                  </ButtonLink>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-4.5 sm:grid-cols-[repeat(auto-fill,minmax(270px,1fr))]">
              {enrolled.map((c) => (
                <CourseCard key={c.slug} course={c} owned siteKey={siteKey} learning={learningFor(c.slug)} />
              ))}
            </div>
          )}
        </div>
      </section>

      {hydrated && more.length > 0 && (
        <section className="border-b border-line bg-paper">
          <div className="mx-auto max-w-7xl px-4.5 pt-14 pb-16 sm:px-6">
            <div className="mb-5.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4.5">
              <div>
                <p className="text-[13px] font-bold tracking-[1.4px] text-brand-600 uppercase">Keep going</p>
                <h2 className="mt-2 font-display text-[clamp(26px,3vw,36px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
                  More courses to explore
                </h2>
              </div>
              <ButtonLink href="/learn" variant="secondary" size="sm">
                See all courses
              </ButtonLink>
            </div>
            <div className="grid gap-4.5 sm:grid-cols-[repeat(auto-fill,minmax(270px,1fr))]">
              {more.map((c) => (
                <CourseCard key={c.slug} course={sampleSummary(c)} owned={owned.includes(c.slug)} siteKey={siteKey} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
