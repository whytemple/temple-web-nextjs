import { CategoryIcon, toneOf } from "@/components/learn/category-style";
import { cn } from "@/lib/format";
import type { CourseSuggestion } from "@/modules/catalog/service";

/**
 * The picture on a suggested course in the report: the admin's cover image when the course has one, else a soft tile
 * with its category icon (the same look as the course cards, so a course is recognisable in both places).
 * Decorative: the title next to it names the course. Server markup, no state.
 */
export function CourseCover({
  course,
  className,
}: {
  course: Pick<CourseSuggestion, "coverUrl" | "category">;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("relative isolate overflow-hidden", toneOf(course.category), className)}
      data-testid="report-course-cover"
    >
      {course.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage link: not an optimizable static asset
        <img src={course.coverUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <CategoryIcon
          category={course.category}
          className="absolute -right-2 -bottom-3 size-24 text-brand-600/20 [print-color-adjust:exact]"
          strokeWidth={1.2}
        />
      )}
    </div>
  );
}
