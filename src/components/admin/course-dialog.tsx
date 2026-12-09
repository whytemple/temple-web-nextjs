"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { createCourseAction, updateCourseAction } from "@/modules/catalog/actions";
import {
  COURSE_LEVELS,
  COURSE_SLUG_MAX,
  COURSE_TAGLINE_MAX,
  COURSE_TITLE_MAX,
  DEFAULT_PRIORITY,
  INSTRUCTOR_NAME_MAX,
  MAX_PRIORITY,
  MAX_RIASEC_TYPES,
  MIN_PRIORITY,
  RIASEC_LABELS,
  RIASEC_TYPES,
  isValidSlug,
  suggestSlug,
  validateCourseDetails,
  type CourseDetailsField,
} from "@/modules/catalog/course-rules";
import { CATEGORIES, type RiasecType } from "@/modules/catalog/courses";
import type { CourseSummary } from "@/modules/catalog/types";
import { cn } from "@/lib/format";
import { COURSE_ERROR_TEXT, SLUG_ERROR_TEXT, courseFieldText } from "./course-errors";

// Add course / Edit details dialog (docs/specs/add-course.md, section 2). One form does both. The rules are the SAME
// functions the server checks with. Save stays enabled so the errors are discoverable; focus moves to the first error.
// The web address (slug) can be chosen only when the course is created: lessons and buyers point at it.

type Errors = Partial<Record<CourseDetailsField | "slug", string>>;

const field =
  "min-h-11 w-full min-w-0 rounded-2xl border-[1.5px] border-line-strong bg-white px-4 py-2.5 text-base text-ink outline-none focus:border-brand-600 aria-[invalid=true]:border-danger";

const ORDER = ["title", "slug", "tagline", "category", "level", "price", "instructorName", "priority"] as const;

export function CourseDialog({
  open,
  onClose,
  course,
}: {
  open: boolean;
  onClose: () => void;
  /** Set to edit this course; leave out to add a new one. */
  course?: CourseSummary;
}) {
  return (
    <Modal open={open} onClose={onClose} label={course ? "Edit course details" : "Add course"} size="md">
      {/* Mounted per open, so every open starts from the saved course (or empty). */}
      {open && <CourseForm course={course} onClose={onClose} />}
    </Modal>
  );
}

function CourseForm({ course, onClose }: { course?: CourseSummary; onClose: () => void }) {
  const router = useRouter();
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const editing = course !== undefined;

  const [title, setTitle] = useState(course?.title ?? "");
  const [slug, setSlug] = useState(course?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false); // until the admin types in it, the slug follows the title
  const [tagline, setTagline] = useState(course?.tagline ?? "");
  const [category, setCategory] = useState<string>(course?.category ?? "");
  const [level, setLevel] = useState<string>(course?.level ?? "");
  const [price, setPrice] = useState(course ? String(course.price) : "");
  const [instructorName, setInstructorName] = useState(course?.instructorName ?? "");
  const [priority, setPriority] = useState(String(course?.priority ?? DEFAULT_PRIORITY));
  const [types, setTypes] = useState<RiasecType[]>(course?.riasecTypes ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const shownSlug = editing || slugTouched ? slug : suggestSlug(title);
  const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

  function validate(): Errors {
    const found: Errors = {};
    const checked = validateCourseDetails({
      title,
      tagline,
      category,
      level,
      price: toNumber(price),
      instructorName,
      riasecTypes: types,
      priority: toNumber(priority),
    });
    if (!checked.ok) {
      for (const [key, code] of Object.entries(checked.errors) as [
        CourseDetailsField,
        NonNullable<(typeof checked.errors)[CourseDetailsField]>,
      ][]) {
        found[key] = courseFieldText(key, code);
      }
    }
    if (!editing && !isValidSlug(shownSlug)) found.slug = SLUG_ERROR_TEXT;
    return found;
  }

  function toggleType(type: RiasecType) {
    setTypes((current) =>
      current.includes(type)
        ? current.filter((t) => t !== type)
        : current.length >= MAX_RIASEC_TYPES
          ? current
          : [...current, type],
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    setServerErrors({});
    const found = validate();
    const first = ORDER.find((k) => found[k]);
    if (first) return document.getElementById(id(first))?.focus();

    setPending(true);
    try {
      const body = {
        title,
        tagline,
        category,
        level,
        price: toNumber(price),
        instructorName,
        riasecTypes: types,
        priority: toNumber(priority),
      };
      const result = editing
        ? await updateCourseAction({ slug: course.slug, ...body })
        : await createCourseAction({ slug: shownSlug, ...body });
      if (result.ok) {
        if (editing) {
          router.refresh();
          return onClose();
        }
        onClose();
        return router.push(`/admin/courses/${"slug" in result ? result.slug : shownSlug}`);
      }
      if (result.code === "slug_taken") return setServerErrors({ slug: COURSE_ERROR_TEXT.slug_taken });
      if (result.fields) {
        const mapped: Errors = {};
        for (const [key, code] of Object.entries(result.fields) as [
          CourseDetailsField,
          Parameters<typeof courseFieldText>[1],
        ][]) {
          mapped[key] = courseFieldText(key, code);
        }
        return setServerErrors(mapped);
      }
      setServerError(COURSE_ERROR_TEXT[result.code] ?? COURSE_ERROR_TEXT.unavailable!);
    } catch {
      setServerError(COURSE_ERROR_TEXT.unavailable!);
    } finally {
      setPending(false);
    }
  }

  // After the first Save attempt the errors follow what is typed, so they clear as soon as they are fixed.
  const shown: Errors = { ...(submitted ? validate() : {}), ...serverErrors };
  const invalid = (name: keyof Errors) => (shown[name] ? true : undefined);
  const describedBy = (name: keyof Errors) => (shown[name] ? `${id(name)}-error` : undefined);

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex max-h-[85vh] flex-col gap-5 overflow-y-auto p-6 pr-14 sm:p-7 sm:pr-16"
    >
      <h2 className="text-xl font-extrabold text-ink">{editing ? "Edit course details" : "Add course"}</h2>
      {!editing && (
        <p className="-mt-2 text-sm text-muted">
          The course is created as a draft: only admins see it. Add lessons, then publish it.
        </p>
      )}

      <Field label="Title" name="title" id={id} error={shown.title}>
        <input
          id={id("title")}
          data-autofocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={COURSE_TITLE_MAX + 40}
          aria-invalid={invalid("title")}
          aria-describedby={describedBy("title")}
          className={field}
        />
      </Field>

      <Field label="Web address" name="slug" id={id} error={shown.slug}>
        {editing ? (
          <>
            <p
              id={id("slug")}
              className="min-h-11 rounded-2xl bg-mist px-4 py-2.5 text-base text-ink"
              data-testid="course-slug"
            >
              /learn/{course.slug}
            </p>
            <p className="text-xs text-muted">
              The web address cannot change after the course is created: lessons and purchases are linked to it.
            </p>
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-base text-muted">/learn/</span>
              <input
                id={id("slug")}
                value={shownSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                maxLength={COURSE_SLUG_MAX + 20}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={invalid("slug")}
                aria-describedby={`${id("slug")}-hint${shown.slug ? ` ${id("slug")}-error` : ""}`}
                className={field}
              />
            </div>
            <p id={`${id("slug")}-hint`} className="text-xs text-muted">
              Made from the title. You can change it now, but not after you create the course.
            </p>
          </>
        )}
      </Field>

      <Field label="Short description" name="tagline" id={id} error={shown.tagline}>
        <textarea
          id={id("tagline")}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          rows={2}
          aria-invalid={invalid("tagline")}
          aria-describedby={`${id("tagline")}-hint${shown.tagline ? ` ${id("tagline")}-error` : ""}`}
          className={field}
        />
        <p id={`${id("tagline")}-hint`} className="text-xs text-muted">
          {tagline.trim().length} of {COURSE_TAGLINE_MAX} characters. Shown on the course card.
        </p>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Category" name="category" id={id} error={shown.category}>
          <select
            id={id("category")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-invalid={invalid("category")}
            aria-describedby={describedBy("category")}
            className={field}
          >
            <option value="">Choose…</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Level" name="level" id={id} error={shown.level}>
          <select
            id={id("level")}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            aria-invalid={invalid("level")}
            aria-describedby={describedBy("level")}
            className={field}
          >
            <option value="">Choose…</option>
            {COURSE_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Price (₹)" name="price" id={id} error={shown.price}>
          <input
            id={id("price")}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-invalid={invalid("price")}
            aria-describedby={describedBy("price")}
            className={field}
          />
        </Field>
      </div>

      <Field label="Instructor name" name="instructorName" id={id} error={shown.instructorName}>
        <input
          id={id("instructorName")}
          value={instructorName}
          onChange={(e) => setInstructorName(e.target.value)}
          maxLength={INSTRUCTOR_NAME_MAX + 20}
          aria-invalid={invalid("instructorName")}
          aria-describedby={describedBy("instructorName")}
          className={field}
        />
      </Field>

      <Field label="Priority (1 to 50)" name="priority" id={id} error={shown.priority}>
        <input
          id={id("priority")}
          inputMode="numeric"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          aria-invalid={invalid("priority")}
          aria-describedby={describedBy("priority")}
          className={field}
        />
        <p className="text-xs text-muted">
          {MIN_PRIORITY} is shown first, {MAX_PRIORITY} last. It only decides between courses that match a learner
          equally, and the order when a learner has no clear interest. Leave {DEFAULT_PRIORITY} if unsure.
        </p>
      </Field>

      <fieldset className="flex flex-col gap-2" aria-describedby={id("types-hint")}>
        <legend className="text-sm font-bold text-ink">Suits these interests (required to publish)</legend>
        <div className="flex flex-wrap gap-2" data-testid="course-interests">
          {RIASEC_TYPES.map((type) => {
            const rank = types.indexOf(type);
            const on = rank !== -1;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                onClick={() => toggleType(type)}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors",
                  on
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line-strong bg-white text-ink hover:border-brand-600",
                )}
              >
                {on && (
                  <>
                    <span className="opacity-80">{rank + 1}.</span>{" "}
                  </>
                )}
                {RIASEC_LABELS[type]}
              </button>
            );
          })}
        </div>
        <p id={id("types-hint")} className="text-xs text-muted">
          Pick 1 to {MAX_RIASEC_TYPES} interests this course suits. A learner whose top interests match sees this course
          in their career report, and their strongest interest counts most. The order you tick them does not change the
          score. A course with no interest is never suggested.
        </p>
        <p className="text-xs font-medium text-ink" data-testid="course-interests-preview">
          {types.length === 0
            ? "Not suggested to any learner yet."
            : `Suggested to learners whose strongest interest is ${types.map((t) => RIASEC_LABELS[t]).join(" or ")}, and to those who have it second or third.`}
        </p>
        {shown.riasecTypes && (
          <p role="alert" className="text-sm font-medium text-danger">
            {shown.riasecTypes}
          </p>
        )}
      </fieldset>

      {serverError && (
        <p role="alert" className="text-sm font-medium text-danger">
          {serverError}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Create course"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  id,
  error,
  children,
}: {
  label: string;
  name: string;
  id: (name: string) => string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id(name)} className="text-sm font-bold text-ink">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id(name)}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
