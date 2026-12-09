"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publishCourseAction, unpublishCourseAction } from "@/modules/catalog/actions";
import type { CourseSummary } from "@/modules/catalog/types";
import { ConfirmDialog } from "./confirm-dialog";
import { COURSE_ERROR_TEXT } from "./course-errors";
import { CourseDialog } from "./course-dialog";
import { useRun } from "./use-run";

// Interactive parts of the admin course screens (docs/specs/add-course.md, section 2). The pages are server components;
// each action reloads them afterwards. Every action calls requireAdmin() on the server.

/** "Add course" on the course list: opens the dialog empty. */
export function AddCourseButton() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> Add course
      </Button>
      <CourseDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/**
 * On one course's page: its state, "Edit details", and Publish or Unpublish. Publish stays clickable even when the
 * course is not ready: the server decides and the reason is shown (a greyed-out button would not say why, and the
 * screen can be out of date). Unpublish asks first because learners lose sight of the course at once.
 */
export function CourseControls({ course, extra }: { course: CourseSummary; extra?: ReactNode }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const { run, pending, error } = useRun();
  const published = course.state === "published";

  return (
    <div className="flex flex-col gap-3" data-testid="course-controls">
      <div className="flex flex-wrap items-center gap-3">
        <span
          data-testid="course-state"
          className={
            published
              ? "inline-flex min-h-8 items-center rounded-full bg-success-50 px-3 text-sm font-bold text-success"
              : "inline-flex min-h-8 items-center rounded-full bg-sun-100 px-3 text-sm font-bold text-sun-700"
          }
        >
          {published ? "Published" : "Draft"}
        </span>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil className="size-4" aria-hidden /> Edit details
        </Button>
        {published ? (
          <Button variant="secondary" onClick={() => setUnpublishing(true)} disabled={pending}>
            <EyeOff className="size-4" aria-hidden /> Unpublish course
          </Button>
        ) : (
          <Button
            onClick={() => run(() => publishCourseAction({ slug: course.slug }), COURSE_ERROR_TEXT)}
            disabled={pending}
          >
            <Eye className="size-4" aria-hidden /> {pending ? "Publishing…" : "Publish course"}
          </Button>
        )}
        {extra}
      </div>
      <p className="text-sm text-muted" data-testid="course-state-hint">
        {published
          ? "Unpublishing hides the course from learners. Nothing is deleted, and people who bought it keep their access."
          : "Only admins can see a draft. Publishing needs a price, at least one published lesson and at least one interest, and puts the course in the catalog."}
      </p>
      {published && course.riasecTypes.length === 0 && (
        <p className="text-sm font-medium text-sun-700" data-testid="course-no-interests">
          No interests set: no learner&apos;s career report will suggest this course. Use Edit details to pick at least
          one.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-danger" data-testid="course-error">
          {error}
        </p>
      )}

      <CourseDialog open={editing} onClose={() => setEditing(false)} course={course} />
      <ConfirmDialog
        open={unpublishing}
        onClose={() => setUnpublishing(false)}
        title="Unpublish this course?"
        confirmLabel="Unpublish course"
        onConfirm={async () => {
          const result = await unpublishCourseAction({ slug: course.slug });
          if (!result.ok) return COURSE_ERROR_TEXT[result.code] ?? COURSE_ERROR_TEXT.unavailable!;
          router.refresh();
          return null;
        }}
      >
        <p>
          <strong>{course.title}</strong> disappears from the catalog and its page right away. Lessons, files and
          progress are kept, and people who already bought it keep their access. You can publish it again any time.
        </p>
      </ConfirmDialog>
    </div>
  );
}
