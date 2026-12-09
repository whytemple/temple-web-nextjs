import { initialsOf } from "@/modules/catalog/course-rules";
import { cn } from "@/lib/format";

/**
 * Who teaches the course: a small initials circle and the name, in one quiet line. Plain text (no link, no bio: we
 * store only a name). `lead` adds "Taught by" for the course page header; the card shows the name alone.
 */
export function InstructorByline({ name, lead, className }: { name: string; lead?: string; className?: string }) {
  if (!name.trim()) return null;
  return (
    <p className={cn("flex min-w-0 items-center gap-2 text-[13px] text-muted", className)} data-testid="instructor">
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-800"
      >
        {initialsOf(name)}
      </span>
      <span className="min-w-0 truncate">
        {lead && `${lead} `}
        <span className="font-medium text-body">{name}</span>
      </span>
    </p>
  );
}
