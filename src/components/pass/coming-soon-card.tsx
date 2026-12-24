import { Lock } from "lucide-react";
import type { ComingSoonCourse } from "@/content/pass";
import { cn } from "@/lib/format";

/**
 * A course that is not open yet (P1B-Courses board, "Coming soon"): a striped band with a lock, the category, title and
 * one line, and that it comes with the Pass. Same frame and band height as CourseCard so the two sit in one grid. Not a
 * link and no button: there is no course page and no "Notify me" backend yet.
 */
export function ComingSoonCard({ course, className }: { course: ComingSoonCourse; className?: string }) {
  return (
    <article
      className={cn("flex flex-col overflow-hidden rounded-[20px] border border-line bg-paper", className)}
      data-testid="coming-soon-course"
    >
      <div className="grid h-37.5 content-center justify-items-center gap-2.5 bg-[repeating-linear-gradient(-45deg,var(--color-mist)_0_14px,var(--color-line)_14px_28px)] text-muted sm:h-42">
        <Lock className="size-5" aria-hidden />
        <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-body">Coming soon</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-[13px] font-semibold text-muted">{course.category}</p>
        <h3 className="text-[19px] leading-tight font-semibold text-body">{course.title}</h3>
        <p className="text-sm leading-normal text-muted">{course.desc}</p>
        <p className="mt-auto border-t border-line pt-3.5 text-sm font-semibold text-brand-700">
          Included in the Pass when it opens
        </p>
      </div>
    </article>
  );
}
