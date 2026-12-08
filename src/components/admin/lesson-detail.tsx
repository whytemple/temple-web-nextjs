"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatClock } from "@/lib/format";
import {
  moveLessonAction,
  removeLessonAction,
  setPublishedAction,
  updateLessonAction,
} from "@/modules/catalog/actions";
import { DESCRIPTION_MAX } from "@/modules/catalog/content-rules";
import { MAX_TITLE_LENGTH } from "@/modules/catalog/limits";
import type { VocabularyEntry } from "@/modules/catalog/skills";
import type { LessonView, ResourceView } from "@/modules/catalog/types";
import { AttachFilesDialog } from "./attach-files-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { ERROR_TEXT } from "./lesson-errors";
import { LessonThumb } from "./lesson-thumb";
import { ResourceList } from "./resource-list";
import { SkillChips } from "./skill-chips";
import { LessonThumbnailControl } from "./thumbnail-control";
import { useLessonDraft } from "./use-lesson-draft";
import { useRun } from "./use-run";
import { VideoUploader } from "./video-uploader";
import { VideoVersionsDialog } from "./video-versions-dialog";

// The right-hand side of the lesson workbench (docs/specs/admin-redesign.md, section 3.1): summary, inline details,
// files and video of ONE lesson. Mounted with `key={lesson.id}`, so switching lessons starts from the saved values.

const VIDEO_BADGE: Record<LessonView["videoState"], { label: string; tone: string }> = {
  none: { label: "No video", tone: "bg-mist text-body" },
  uploading: { label: "Uploading", tone: "bg-sun-100 text-sun-700" },
  ready: { label: "Video ready", tone: "bg-success-50 text-success" },
  failed: { label: "Upload failed", tone: "bg-red-50 text-danger" },
};

const learnersText = (n: number) => `${n} ${n === 1 ? "learner has" : "learners have"} saved`;

const field =
  "min-h-11 w-full min-w-0 rounded-2xl border-[1.5px] border-line-strong bg-white px-4 py-2.5 text-base text-ink outline-none focus:border-brand-600 aria-[invalid=true]:border-danger";
const card = "rounded-[20px] bg-white p-5 shadow-soft ring-1 ring-line sm:p-6";
const chip = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold";

export function LessonDetail({
  lesson,
  index,
  total,
  resources,
  vocabulary,
  hasOtherNeedsContent,
  onDirtyChange,
  onSavedAndNext,
}: {
  lesson: LessonView;
  /** Zero-based place among ALL visible lessons (not the filtered rail). */
  index: number;
  total: number;
  resources: ResourceView[];
  vocabulary: VocabularyEntry[];
  /** Another lesson still needs a description or skills: shows "Save and edit next". */
  hasOtherNeedsContent: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSavedAndNext: (fromId: string) => void;
}) {
  const router = useRouter();
  const uid = useId();
  const formId = `${uid}-details`;
  const ids = { title: `${uid}-title`, description: `${uid}-description`, skills: `${uid}-skills` };
  const draft = useLessonDraft({ lesson, vocabulary });
  const { run, pending, error } = useRun();
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);

  // Tell the workbench whether leaving this lesson would lose typing (it asks "Discard changes?").
  const { dirty } = draft;
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const shown = submitted ? draft.validate() : {};

  async function save(andNext: boolean) {
    setSubmitted(true);
    setSaveError(null);
    setSaved(false);
    const found = draft.validate();
    const first = (["title", "description", "skills"] as const).find((k) => found[k]);
    if (first) return document.getElementById(ids[first])?.focus();
    setSaving(true);
    try {
      const result = await updateLessonAction({
        lessonId: lesson.id,
        title: draft.title.trim(),
        description: draft.description.trim(),
        skills: draft.selected,
        isPreview: draft.preview,
      });
      if (!result.ok) return setSaveError(ERROR_TEXT[result.code] ?? ERROR_TEXT.unavailable!);
      router.refresh();
      setSaved(true);
      if (andNext) onSavedAndNext(lesson.id);
    } catch {
      setSaveError(ERROR_TEXT.unavailable!);
    } finally {
      setSaving(false);
    }
  }

  const badge = VIDEO_BADGE[lesson.videoState];
  const hasVideo = lesson.videoState === "ready";
  const versionText = `${lesson.previousVersionCount + (hasVideo ? 1 : 0)} video ${
    lesson.previousVersionCount + (hasVideo ? 1 : 0) === 1 ? "version" : "versions"
  }`;

  return (
    <div className="flex min-w-0 flex-col gap-5" data-testid="admin-lesson-detail">
      {/* Summary */}
      <section className={card} aria-label="Lesson summary">
        <div className="flex flex-col gap-5 md:flex-row">
          <button
            type="button"
            disabled={!hasVideo}
            onClick={() => setVersionsOpen(true)}
            aria-label={hasVideo ? "Preview this lesson's video" : undefined}
            className="w-full shrink-0 text-left disabled:cursor-default md:w-72"
            data-testid="lesson-preview"
          >
            <LessonThumb
              url={lesson.thumbnailUrl}
              hasVideo={hasVideo}
              durationSec={lesson.durationSec}
              className="w-full rounded-2xl"
            />
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(chip, lesson.published ? "bg-success-50 text-success" : "bg-mist text-body")}
                data-testid="admin-lesson-state"
              >
                {lesson.published ? "Published" : "Draft"}
              </span>
              {lesson.isPreview && <span className={cn(chip, "bg-sun-100 text-sun-700")}>Free preview</span>}
            </div>
            <h2
              className="font-display text-2xl leading-snug font-medium break-words text-ink"
              data-testid="admin-lesson-heading"
            >
              {lesson.title}
            </h2>
            <p className="text-sm text-muted">
              Lesson {index + 1} of {total} · {lesson.fileCount} {lesson.fileCount === 1 ? "file" : "files"} ·{" "}
              {versionText}
            </p>
            <div className="flex flex-wrap items-center gap-2" data-testid="admin-lesson-summary-actions">
              <div className="flex items-center gap-1" role="group" aria-label={`Order of ${lesson.title}`}>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Move ${lesson.title} up`}
                  disabled={pending || index === 0}
                  onClick={() => void run(() => moveLessonAction({ lessonId: lesson.id, direction: "up" }))}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Move ${lesson.title} down`}
                  disabled={pending || index === total - 1}
                  onClick={() => void run(() => moveLessonAction({ lessonId: lesson.id, direction: "down" }))}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </Button>
              </div>
              {!hasVideo && <VideoUploader lessonId={lesson.id} hasVideo={false} />}
              <Button
                size="sm"
                variant={lesson.published ? "secondary" : "primary"}
                disabled={pending}
                onClick={() =>
                  void run(() => setPublishedAction({ lessonId: lesson.id, published: !lesson.published }))
                }
                data-testid="admin-lesson-publish"
              >
                {lesson.published ? "Unpublish" : "Publish"}
              </Button>
              <Button size="sm" type="submit" form={formId} disabled={saving} data-testid="admin-lesson-save">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
            <p className="text-xs text-muted">
              {lesson.published
                ? "Unpublish hides it from learners. Nothing is deleted."
                : "Publishing needs a ready video, a description and at least one skill."}
            </p>
            <div className="flex flex-wrap items-center gap-x-3">
              <button
                type="button"
                onClick={() => setRemoving(true)}
                aria-label={`Remove ${lesson.title}`}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-danger hover:underline"
              >
                <Trash2 className="size-4" aria-hidden /> Remove lesson
              </button>
              <span className="text-xs text-muted">Moves it to Trash for 30 days.</span>
            </div>
            {saved && !dirty && (
              <p role="status" className="text-sm font-semibold text-success" data-testid="admin-lesson-saved">
                Saved.
              </p>
            )}
            {(error || saveError) && (
              <p role="alert" className="text-sm font-medium text-danger" data-testid="admin-lesson-error">
                {error ?? saveError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Details: edited right here, saved with "Save changes" */}
      <form
        id={formId}
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void save(false);
        }}
        className={cn(card, "flex flex-col gap-5")}
        aria-label="Lesson details"
      >
        <h3 className="font-display text-lg font-medium text-ink">Details</h3>
        {lesson.needsContent && (
          <p
            className="rounded-2xl bg-sun-100 px-4 py-2.5 text-sm font-semibold text-sun-700"
            data-testid="needs-content-note"
          >
            This lesson needs a description and at least one skill before it can be published.
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.title} className="text-sm font-bold text-ink">
            Title
          </label>
          <input
            id={ids.title}
            value={draft.title}
            onChange={(e) => draft.setTitle(e.target.value)}
            maxLength={MAX_TITLE_LENGTH + 40}
            aria-invalid={shown.title ? true : undefined}
            aria-describedby={shown.title ? `${ids.title}-error` : undefined}
            className={field}
          />
          {shown.title && <FieldError id={`${ids.title}-error`}>{shown.title}</FieldError>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.description} className="text-sm font-bold text-ink">
            Description
          </label>
          <textarea
            id={ids.description}
            value={draft.description}
            onChange={(e) => draft.setDescription(e.target.value)}
            rows={4}
            aria-invalid={shown.description ? true : undefined}
            aria-describedby={`${ids.description}-hint${shown.description ? ` ${ids.description}-error` : ""}`}
            className={field}
          />
          <p id={`${ids.description}-hint`} className="text-xs text-muted">
            {draft.description.trim().length} of {DESCRIPTION_MAX} characters. Shown to learners as plain text.
          </p>
          {shown.description && <FieldError id={`${ids.description}-error`}>{shown.description}</FieldError>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.skills} className="text-sm font-bold text-ink">
            Skills
          </label>
          <SkillChips
            selected={draft.selected}
            suggested={draft.suggested}
            vocabulary={draft.vocabularyLabels}
            onToggle={draft.toggle}
            onAdd={draft.addCustom}
            inputId={ids.skills}
            error={shown.skills ?? draft.skillsNote ?? undefined}
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-body">
          <input
            type="checkbox"
            role="switch"
            checked={draft.preview}
            onChange={(e) => draft.setPreview(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-brand-600"
            data-testid="admin-lesson-preview"
          />
          <span>
            <span className="font-bold text-ink">Free preview</span>
            <br />
            Anyone can watch this lesson without buying the course.
          </span>
        </label>
        {hasOtherNeedsContent && (
          <div>
            <Button
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={() => void save(true)}
              data-testid="admin-lesson-save-next"
            >
              Save and edit next
            </Button>
            <p className="mt-1 text-xs text-muted">Saves this lesson, then opens the next one that needs content.</p>
          </div>
        )}
      </form>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        {/* Files */}
        <section className={cn(card, "flex flex-col gap-3")} aria-label="Files">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-medium text-ink">Files</h3>
            <Button size="sm" variant="secondary" onClick={() => setAttachOpen(true)} data-testid="attach-files">
              <Paperclip className="size-4" aria-hidden /> Attach files
            </Button>
          </div>
          {resources.length === 0 ? (
            <p className="text-sm text-muted">No files yet. PDFs, slides and worksheets for learners go here.</p>
          ) : (
            <ResourceList resources={resources} />
          )}
        </section>

        {/* Video */}
        <section className={cn(card, "flex flex-col gap-3")} aria-label="Video">
          <h3 className="font-display text-lg font-medium text-ink">Video</h3>
          <div className="flex items-start gap-4">
            <LessonThumb url={lesson.thumbnailUrl} hasVideo={hasVideo} className="w-32" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(chip, badge.tone)} data-testid="admin-lesson-video">
                  {badge.label}
                </span>
                {hasVideo && <span className={cn(chip, "bg-success-50 text-success")}>Live now</span>}
              </div>
              {lesson.durationSec ? <p className="text-muted">Length {formatClock(lesson.durationSec)}</p> : null}
              {hasVideo && lesson.fastStart === false && (
                <p className={cn(chip, "bg-sun-100 text-sun-700")} data-testid="admin-faststart-warning">
                  Not fast-start: may be slow to begin
                </p>
              )}
            </div>
          </div>
          <LessonThumbnailControl lesson={lesson} />
          <div className="flex flex-wrap items-start gap-2">
            {hasVideo ? (
              <VideoUploader lessonId={lesson.id} hasVideo />
            ) : (
              <p className="text-sm text-muted">Use Upload video at the top of this lesson.</p>
            )}
            {lesson.previousVersionCount > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setVersionsOpen(true)}
                data-testid="previous-versions"
              >
                Previous versions{" "}
                <span className="rounded-full bg-sun-100 px-2 py-0.5 text-xs text-sun-700">
                  {lesson.previousVersionCount}
                </span>
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">
            Replaced videos are kept 7 days. Open Previous versions to watch one and make it live.
          </p>
        </section>
      </div>

      <VideoVersionsDialog
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        lessonId={lesson.id}
        lessonTitle={lesson.title}
      />
      <AttachFilesDialog
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        existingCount={resources.filter((r) => r.state !== "failed").length}
      />
      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        title="Remove this lesson?"
        confirmLabel="Remove lesson"
        danger
        onConfirm={async () => {
          const result = await removeLessonAction({ lessonId: lesson.id });
          if (!result.ok) return ERROR_TEXT[result.code] ?? ERROR_TEXT.unavailable!;
          router.refresh();
          return null;
        }}
      >
        <p>
          <strong>{lesson.title}</strong> disappears for learners right away. It stays in Trash for 30 days and can be
          restored until then.
        </p>
        {lesson.progressLearners > 0 && (
          <p className="mt-2" data-testid="remove-learner-count">
            {learnersText(lesson.progressLearners)} progress on this lesson. It is kept while the lesson is in Trash and
            comes back if you restore it.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-sm font-medium text-danger">
      {children}
    </p>
  );
}
