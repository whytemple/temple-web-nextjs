"use client";

import { useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { usePassUi } from "@/components/pass/pass-ui-context";
import { ProgressBar } from "@/components/ui/misc";
import { passCheckoutHref } from "@/config/pass";
import { getCourse } from "@/modules/catalog/courses";
import type { CourseSummary } from "@/modules/catalog/types";
import { cn, formatHours, formatPrice } from "@/lib/format";
import { useAppState } from "@/lib/store";
import { bandTone, categoryIcon } from "./category-style";
import { InstructorByline } from "./instructor-byline";
import { LazyCheckoutModal } from "./lazy-checkout-modal";
import { useSamplesForSale } from "./sales-context";

/**
 * A course card. The whole card opens the course page; "Buy now" opens the checkout (order step) right here instead.
 * The card is an `article` with a stretched link on the title (a button may not sit inside a link), and the Buy now
 * button sits above that link.
 *
 * A REAL course (database row) has Buy now too while it is for sale: published and priced at ₹1 or more
 * (docs/specs/payments.md, "Real courses"; the checkout checks again). Otherwise it shows "View course". Owned, it shows
 * "Enrolled" and "Open course"; on My Learning the server also passes `learning` (done of total and the lesson to continue
 * at), which adds the progress bar and turns the card into "Continue learning" (T4c). A real course's progress is on the
 * server, never from the browser demo store.
 *
 * With the Phase 1B Pass screens on (PASS_UI, display only), a course the learner does not own shows "Included in Pass"
 * and Enroll, which goes to the Pass checkout, instead of the price and Buy now (P1B-Courses board).
 */
export function CourseCard({
  course,
  siteKey,
  owned = false,
  learning,
  reason,
  className,
}: {
  course: CourseSummary;
  /** Bot-check site key for the checkout's OTP step (D101). Public, not a secret. */
  siteKey: string;
  /** From the server (commerce entitlements). */
  owned?: boolean;
  /** A real owned course on My Learning: where the learner is. Absent elsewhere. */
  learning?: { done: number; total: number; resumeLessonId: string | null };
  reason?: string;
  className?: string;
}) {
  const { progress } = useAppState(); // lesson progress of sample courses stays in this browser
  const [buying, setBuying] = useState(false);
  const slug = course.slug;
  const real = course.kind === "real";
  const isOwned = owned;
  const samplesOn = useSamplesForSale();
  const pass = usePassUi();
  // A sample course is for sale only where samples may be bought (T3a); a real one while published and priced.
  const forSale = real ? course.state === "published" && course.price >= 1 : samplesOn;
  // A real course not published any more (a learner who bought it keeps it, D98): dimmed, no way to continue.
  const unavailable = real && course.state !== "published";
  const continueHref =
    real && learning?.resumeLessonId && !unavailable
      ? `/learn/${slug}?lesson=${learning.resumeLessonId}`
      : `/learn/${slug}`;
  const total = learning ? learning.total : course.lessonCount;
  const done = learning ? learning.done : (progress[slug]?.length ?? 0);
  const Icon = getCourse(slug)?.icon ?? categoryIcon[course.category];
  const hours = formatHours(course.hours);

  return (
    <>
      <article
        className={cn(
          "group relative flex flex-col overflow-hidden rounded-[20px] border bg-paper text-ink transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-3 has-[a:focus-visible]:outline-brand-600",
          real ? "border-line" : "border-dashed border-line-strong",
          unavailable && "opacity-70",
          className,
        )}
      >
        <div
          className={cn(
            "relative isolate flex h-37.5 flex-col justify-between overflow-hidden p-3.5 sm:h-42",
            bandTone[course.category],
            // Sample courses: the band is faded and grey so the real ones stand out. Text stays full strength (contrast).
            !real && "opacity-60 grayscale",
          )}
        >
          {course.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage link: not an optimizable static asset
            <img
              src={course.coverUrl}
              alt=""
              className="absolute inset-0 -z-10 size-full object-cover"
              data-testid="course-cover"
            />
          ) : (
            <Icon
              className="absolute -right-3 -bottom-4 -z-10 size-36 text-brand-600/15"
              strokeWidth={1.2}
              aria-hidden
            />
          )}
          <span className="text-xs font-bold text-ink">
            <span className="rounded-md bg-white/90 px-2 py-1">{course.category}</span>
            {!real && (
              <span className="ml-1.5 rounded-md bg-ink/80 px-2 py-1 text-white" data-testid="sample-badge">
                Sample
              </span>
            )}
          </span>
          <span aria-hidden className="grid size-14 place-items-center self-center rounded-full bg-white shadow-soft">
            <Play className="size-5.5 fill-brand-600 text-brand-600" />
          </span>
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="rounded-md bg-white/90 px-2 py-1 text-ink">
              {isOwned ? "Enrolled" : pass ? "Included in Pass" : "Free preview"}
            </span>
            <span className="rounded-md bg-ink/80 px-2 py-1 text-white">
              {total} {total === 1 ? "lesson" : "lessons"}
              {hours && ` · ${hours}`}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2.5 p-5">
          {reason && <p className="text-xs font-semibold text-brand-700">{reason}</p>}
          <h3 className="line-clamp-2 min-h-[2lh] text-[19px] leading-tight font-semibold text-ink">
            {/* Stretched link: its ::after covers the whole card, so a tap anywhere but Buy now opens the course page. */}
            <Link href={continueHref} className="outline-none after:absolute after:inset-0 after:content-['']">
              {course.title}
            </Link>
          </h3>
          {/* Two lines reserved for the title and for the tagline, so the instructor line sits at the same height on every card in a row. */}
          <p className="line-clamp-2 min-h-[2lh] text-sm leading-normal text-body">{course.tagline}</p>
          <InstructorByline name={course.instructorName} />

          <div className="mt-auto border-t border-line pt-3.5">
            {isOwned ? (
              <div className="flex flex-col gap-3">
                {(!real || learning) && !unavailable && (
                  <div>
                    <div className="mb-1.5 flex justify-between text-[13px] font-semibold text-muted">
                      <span>
                        {done} of {total} lessons
                      </span>
                      <span>{total > 0 ? Math.round((done / total) * 100) : 0}%</span>
                    </div>
                    <ProgressBar
                      value={total > 0 ? done / total : 0}
                      tone="brand"
                      aria-label={`${course.title} progress`}
                    />
                  </div>
                )}
                <span className="inline-flex min-h-11 w-full items-center justify-center rounded-full border-[1.5px] border-brand-600 bg-brand-600 px-4 text-sm font-bold text-white transition-colors group-hover:border-brand-800 group-hover:bg-brand-800">
                  {unavailable
                    ? "Not available right now"
                    : real && !learning
                      ? "Open course"
                      : total > 0 && done >= total
                        ? "Review course"
                        : done > 0
                          ? "Continue learning"
                          : "Start learning"}
                </span>
              </div>
            ) : pass ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-auto text-sm font-semibold text-sun-700">Free first lesson</span>
                <Link
                  href={passCheckoutHref(slug)}
                  aria-label={`Enroll in ${course.title}`}
                  className="relative z-10 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-brand-600 bg-brand-600 px-4 text-sm font-bold text-white transition-colors hover:border-brand-800 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  data-testid="enroll-course"
                >
                  Enroll
                </Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-auto font-display text-[22px] leading-tight font-medium text-ink">
                  {formatPrice(course.price)}
                </span>
                {!forSale ? (
                  <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-brand-600 bg-brand-600 px-4 text-sm font-bold text-white transition-colors group-hover:border-brand-800 group-hover:bg-brand-800">
                    View course
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBuying(true)}
                    aria-label={`Buy ${course.title}`}
                    className="relative z-10 inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-brand-600 bg-brand-600 px-4 text-sm font-bold text-white transition-colors hover:border-brand-800 hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  >
                    Buy now
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
      {/* Outside the article: the modal is position: fixed, and the card's hover transform and overflow would clip it. */}
      {forSale && !owned && !pass && (
        <LazyCheckoutModal
          product={buying ? { kind: "course", slug } : null}
          onClose={() => setBuying(false)}
          siteKey={siteKey}
        />
      )}
    </>
  );
}
