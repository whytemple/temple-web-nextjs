"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Play } from "lucide-react";
import { usePassUi } from "@/components/pass/pass-ui-context";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/misc";
import { passCheckoutHref, passName, passPrices, rs } from "@/config/pass";
import { cn, formatHours, formatPrice } from "@/lib/format";
import type { CourseContentView, LessonView, ProgressView, ResourceView } from "@/modules/catalog/types";
import type { Offer } from "@/modules/commerce/types";
import { CourseTabs } from "./course-tabs";
import { LazyCheckoutModal } from "./lazy-checkout-modal";
import { InstructorByline } from "./instructor-byline";
import { LessonDetails } from "./lesson-details";
import { LessonNav, type NavTarget } from "./lesson-nav";
import { OfferHint } from "./offer-hint";
import { LessonRowThumb } from "./lesson-row-thumb";
import { RealPlayer } from "./real-player";

export type RealCourseInfo = {
  slug: string;
  title: string;
  category: string;
  level: string;
  hours: number;
  price: number;
  instructorName: string;
};

type Props = {
  course: RealCourseInfo;
  content: CourseContentView;
  lessons: LessonView[];
  resources: ResourceView[];
  loggedIn: boolean;
  owned: boolean;
  /** Published and priced: the checkout can sell it. False on a draft (only admins see one). */
  forSale: boolean;
  /** The offer bar's code, when it is a real coupon that works on this course: "Get it for ₹X with code Y". */
  offer: Offer | null;
  /** The bot-check site key for the checkout's OTP step (public, not a secret). */
  siteKey: string;
  progress: Record<string, ProgressView>;
  /** Where an owner resumes (the last-touched lesson, T4b). Null: no ticket or no progress, so the first lesson. */
  resumeLessonId: string | null;
};

/**
 * V5 course page for a REAL course. Lessons, access and progress arrive from the server (nothing here reads the
 * browser-only demo store). "Unlock full course" (and "Buy to unlock" on a locked lesson) opens the same checkout as a
 * sample course (docs/specs/payments.md, "Real courses"); after paying, the checkout refreshes the page and `owned`
 * arrives true.
 *
 * With the Phase 1B Pass screens on (PASS_UI, display only), the price and "Unlock full course" become Enroll, which goes
 * to the Pass checkout (P1B-Course board), and locked lessons say "Enroll to unlock".
 */
export function RealCourseExperience({
  course,
  content,
  lessons,
  resources,
  loggedIn,
  owned,
  forSale,
  offer,
  siteKey,
  progress,
  resumeLessonId,
}: Props) {
  const [buying, setBuying] = useState(false);
  const pass = usePassUi();
  const router = useRouter();
  const startBuying = useCallback(() => {
    if (pass) router.push(passCheckoutHref(course.slug));
    else setBuying(true);
  }, [pass, router, course.slug]);
  const [completed, setCompleted] = useState<Set<string>>(
    () =>
      new Set(
        Object.entries(progress)
          .filter(([, p]) => p.completed)
          .map(([id]) => id),
      ),
  );
  // Opens on the lesson the learner touched last (`resumeLessonId`, decided on the server); everyone else starts at lesson 1.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // True only when the "Up next" countdown (or Play now) moved us here: the new lesson then starts by itself.
  const [autoPlay, setAutoPlay] = useState(false);
  const go = useCallback((id: string, auto = false) => {
    setAutoPlay(auto);
    setSelectedId(id);
    // Keep the chosen lesson in the address (a reload or a shared link opens it). REPLACE, never push: one history entry
    // per click would make Back step through lessons instead of leaving the course.
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", id);
    window.history.replaceState(window.history.state, "", url);
  }, []);
  // Coming back from the login page: the link carries ?lesson=<id>, so the same lesson opens again (until another is picked).
  const wantedId = useSearchParams().get("lesson");
  // An id in the address that is not one of the lessons this viewer may see (unknown, removed, unpublished) is ignored.
  const resume = (owned && resumeLessonId ? lessons.find((l) => l.id === resumeLessonId) : undefined) ?? lessons[0];
  const lesson = lessons.find((l) => l.id === (selectedId ?? wantedId)) ?? resume;
  const index = lesson ? lessons.indexOf(lesson) : -1;
  const firstPreview = lessons.find((l) => l.isPreview) ?? lessons[0];
  const target = (l: LessonView | undefined): NavTarget =>
    l ? { title: l.title, locked: !owned && !l.isPreview } : null;
  const previousLesson = index > 0 ? lessons[index - 1] : undefined;
  const nextLesson = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : undefined;

  const onCompleted = useCallback((id: string) => setCompleted((prev) => new Set(prev).add(id)), []);

  const words = course.title.split(" ");
  const titleHead = words.slice(0, -1).join(" ");
  const titleTail = words[words.length - 1];
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const pct = lessons.length ? done / lessons.length : 0;
  const loginHref = `/login?next=${encodeURIComponent(`/learn/${course.slug}`)}`;
  /** Log in and come back to one lesson (same-site path, checked again by the login page). */
  const lessonLoginHref = (id: string) => `/login?next=${encodeURIComponent(`/learn/${course.slug}?lesson=${id}`)}`;

  const buy = !forSale ? (
    <Button disabled className="shrink-0" data-testid="buy-disabled">
      Not for sale yet
    </Button>
  ) : pass ? (
    <ButtonLink href={passCheckoutHref(course.slug)} className="shrink-0" data-testid="enroll-course">
      Enroll
    </ButtonLink>
  ) : (
    <Button onClick={startBuying} className="shrink-0" data-testid="buy-course">
      Unlock full course
    </Button>
  );
  const passNote = (
    <p className="text-[13px] leading-snug text-body" data-testid="pass-note">
      Included with{" "}
      <Link href="/pass" className="font-bold text-brand-600 underline-offset-2 hover:underline">
        {passName}
      </Link>
      : every course for {rs(passPrices.yearlyNewLearner)} your first year, or {rs(passPrices.monthly)}/month.
    </p>
  );

  if (!lesson) {
    return (
      <div className="mx-auto max-w-295 px-4.5 py-16 sm:px-6">
        <h1 className="font-display text-3xl font-normal text-ink">{course.title}</h1>
        <p className="mt-3 text-body">Lessons for this course are coming soon.</p>
      </div>
    );
  }

  return (
    <div>
      <section className="bg-paper">
        <div className="mx-auto flex max-w-295 flex-wrap items-end justify-between gap-x-10 gap-y-5 px-4.5 pt-[clamp(22px,3vw,34px)] sm:px-6">
          <div className="min-w-0 flex-[1_1_300px]">
            <nav aria-label="Breadcrumb" className="text-sm text-muted">
              <Link href="/learn" className="underline-offset-2 hover:text-brand-600 hover:underline">
                Courses
              </Link>{" "}
              / <span>{course.category}</span>
            </nav>
            <h1 className="mt-2.5 mb-1.5 font-display text-[clamp(30px,3.7vw,48px)] leading-[1.08] font-normal tracking-[-1.5px] text-ink">
              {titleHead} <span className="text-brand-600">{titleTail}</span>
            </h1>
            <p className="text-[15px] text-muted">
              {[`${lessons.length} lessons`, formatHours(course.hours), course.level, "Video course, watch anytime"]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <InstructorByline name={course.instructorName} lead="Taught by" className="mt-3" />
          </div>

          {owned ? (
            <div className="w-full max-w-95 min-w-60 flex-[0_1_380px]">
              <div className="mb-2 flex justify-between text-sm font-bold text-ink">
                <span>Course progress</span>
                <span>
                  {done}/{lessons.length} lessons · {Math.round(pct * 100)}%
                </span>
              </div>
              <ProgressBar value={pct} tone="brand" aria-label="Course progress" />
            </div>
          ) : (
            // Phones get the sticky bar at the bottom instead.
            <div className="hidden flex-col items-end gap-2 md:flex">
              <div className="flex flex-wrap items-center justify-end gap-x-3.5 gap-y-2.5">
                {!pass && (
                  <span className="font-display text-[32px] leading-none font-medium tracking-[-0.5px] text-ink">
                    {formatPrice(course.price)}
                  </span>
                )}
                {buy}
              </div>
              {pass ? <div className="max-w-80 text-right">{passNote}</div> : offer && <OfferHint offer={offer} />}
            </div>
          )}
        </div>
      </section>

      <main
        className={cn("mx-auto max-w-295 px-4.5 pt-[clamp(20px,2.4vw,28px)] pb-16 sm:px-6", !owned && "pb-32 md:pb-16")}
      >
        <div className="grid items-start gap-[clamp(24px,2.4vw,32px)] lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]">
          <div className="flex min-w-0 flex-col gap-4.5">
            <RealPlayer
              key={lesson.id}
              lesson={lesson}
              label={`Lesson ${index + 1} of ${lessons.length}`}
              loggedIn={loggedIn}
              owned={owned}
              loginHref={lessonLoginHref(lesson.id)}
              nextLoginHref={nextLesson ? lessonLoginHref(nextLesson.id) : loginHref}
              onBuy={forSale ? startBuying : undefined}
              onCompleted={onCompleted}
              next={target(nextLesson)}
              onNext={(auto) => nextLesson && go(nextLesson.id, auto)}
              autoPlay={autoPlay}
              onWatchPreview={() => go(firstPreview.id)}
            />

            <LessonNav
              previous={target(previousLesson)}
              next={target(nextLesson)}
              onPrevious={() => previousLesson && go(previousLesson.id)}
              onNext={() => nextLesson && go(nextLesson.id)}
            />
            {completed.has(lesson.id) && (
              <span className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-success-50 px-4 text-sm font-bold text-success sm:text-base">
                <Check className="size-4" strokeWidth={3} aria-hidden /> Completed
              </span>
            )}

            <LessonDetails
              key={`details-${lesson.id}`}
              lesson={lesson}
              resources={resources.filter((r) => r.lessonId === lesson.id)}
              loggedIn={loggedIn}
              owned={owned}
              loginHref={loginHref}
            />

            <CourseTabs
              content={content}
              lessons={lessons}
              resources={resources}
              loggedIn={loggedIn}
              owned={owned}
              loginHref={loginHref}
            />
          </div>

          <aside aria-label="Course content" className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-[28px] border border-line bg-white pb-2.5">
              <div className="flex items-baseline justify-between gap-2.5 px-6 pt-5 pb-2.5">
                <p className="font-display text-[22px] font-medium text-ink">Course content</p>
                <span className="text-sm font-bold text-muted">
                  {owned ? `${done}/${lessons.length} done` : `${lessons.length} lessons`}
                </span>
              </div>
              <ol
                className="scrollbar-thin px-2.5 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto"
                data-testid="lesson-list"
              >
                {lessons.map((l, i) => {
                  const isCurrent = l.id === lesson.id;
                  const isDone = completed.has(l.id);
                  const isLocked = !owned && !l.isPreview;
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => go(l.id)}
                        aria-current={isCurrent ? "true" : undefined}
                        data-testid="lesson-row"
                        data-locked={isLocked}
                        className={cn(
                          "flex min-h-14 w-full cursor-pointer items-center gap-2.5 rounded-2xl px-2.5 py-2.5 text-left transition-colors",
                          isCurrent ? "bg-brand-50" : "hover:bg-mist",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                            isDone
                              ? "bg-success-50 text-success"
                              : isCurrent
                                ? "bg-brand-600 text-white"
                                : "bg-mist text-muted",
                          )}
                        >
                          {isDone ? (
                            <Check className="size-3.5" strokeWidth={3} />
                          ) : isCurrent ? (
                            <Play className="size-3 fill-current" />
                          ) : (
                            i + 1
                          )}
                        </span>
                        <LessonRowThumb url={l.thumbnailUrl} durationSec={l.durationSec} locked={isLocked} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] leading-snug font-semibold text-ink">{l.title}</span>
                          <span className="block text-[13px] text-muted">
                            {isLocked
                              ? "Locked"
                              : l.isPreview && !owned
                                ? "Free preview"
                                : isDone
                                  ? "Completed"
                                  : "Video"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </aside>
        </div>
      </main>

      {/* Phones: the purchase card becomes a sticky bottom bar (design-system mobile rule). */}
      {!owned && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4.5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
          <div className="flex items-center justify-between gap-3">
            {pass ? (
              <span className="flex-1">{passNote}</span>
            ) : (
              <span className="flex flex-col leading-tight">
                <span className="font-display text-[22px] font-medium text-ink">{formatPrice(course.price)}</span>
              </span>
            )}
            {buy}
          </div>
          {!pass && offer && <OfferHint offer={offer} className="mt-2" />}
        </div>
      )}

      {/* Kept mounted after paying, so the success step stays on screen while the page refreshes to "owned". */}
      {!pass && (
        <LazyCheckoutModal
          product={buying ? { kind: "course", slug: course.slug } : null}
          onClose={() => setBuying(false)}
          siteKey={siteKey}
        />
      )}
    </div>
  );
}
