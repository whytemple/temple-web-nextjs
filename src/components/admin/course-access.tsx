"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { grantCourseAccessAction, revokeCourseAccessAction } from "@/modules/commerce/actions";
import { ConfirmDialog } from "./confirm-dialog";
import { revokeCopy } from "./revoke-copy";

/** One active course access, ready to show (the server already looked up the title and formatted the date). */
export type AccessItem = { courseSlug: string; title: string; source: "manual" | "purchase"; grantedOn: string };
export type CourseOption = { slug: string; title: string };

const FAILED = "That did not work. Check the course and try again.";
const BROKEN = "Something went wrong on our side. Try again in a moment.";
const field =
  "min-h-11 w-full rounded-2xl border-[1.5px] border-line-strong bg-white px-4 text-base text-ink outline-none focus:border-brand-600";

/**
 * "Course access" for one user on /admin/users: a button that opens a dialog with the user's active courses (each with
 * Revoke, which asks first) and a form to give access to another course. Both actions call requireAdmin() on the server;
 * the page reloads its data afterwards, so the list here is always what the server holds.
 */
export function CourseAccess({
  userId,
  userLabel,
  items,
  courses,
}: {
  userId: string;
  /** The masked phone, so the button and dialog say whose access this is (no raw number reaches the page). */
  userLabel: string;
  items: AccessItem[];
  courses: CourseOption[];
}) {
  const router = useRouter();
  const selectId = useId();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [revoking, setRevoking] = useState<AccessItem | null>(null);

  const held = new Set(items.map((i) => i.courseSlug));
  const choices = courses.filter((c) => !held.has(c.slug));

  async function grant() {
    if (!chosen || pending) return;
    const course = courses.find((c) => c.slug === chosen);
    setPending(true);
    setMessage(null);
    try {
      const result = await grantCourseAccessAction({ userId, courseSlug: chosen });
      if (result.ok) {
        setMessage({ kind: "ok", text: `Access to "${course?.title ?? chosen}" was given.` });
        setChosen("");
        router.refresh();
      } else setMessage({ kind: "error", text: result.code === "invalid_input" ? FAILED : BROKEN });
    } catch {
      setMessage({ kind: "error", text: BROKEN });
    } finally {
      setPending(false);
    }
  }

  async function revoke(item: AccessItem): Promise<string | null> {
    const result = await revokeCourseAccessAction({ userId, courseSlug: item.courseSlug });
    if (!result.ok) return result.code === "invalid_input" ? FAILED : BROKEN;
    setMessage({ kind: "ok", text: `Access to "${item.title}" was taken away.` });
    router.refresh();
    return null;
  }

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setMessage(null);
          setOpen(true);
        }}
        aria-label={`Course access for ${userLabel}, ${items.length} ${items.length === 1 ? "course" : "courses"}`}
        data-testid="course-access-open"
      >
        <KeyRound className="size-4" aria-hidden /> Course access ({items.length})
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} label={`Course access for ${userLabel}`} size="md">
        <div className="flex flex-col gap-5 p-6 pr-14 sm:p-7 sm:pr-16" data-testid="course-access-dialog">
          <div>
            <h2 className="text-xl font-extrabold text-ink">Course access</h2>
            <p className="mt-1 text-sm text-muted">{userLabel}</p>
          </div>

          {items.length === 0 ? (
            <p className="text-base text-body" data-testid="course-access-empty">
              This person has no course yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2" aria-label="Courses this person can open">
              {items.map((item) => (
                <li
                  key={item.courseSlug}
                  data-testid="course-access-item"
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-line px-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold break-words text-ink">{item.title}</span>
                    <span className="block text-sm text-muted">
                      {item.source === "manual" ? "Given by an admin" : "Bought"} · since {item.grantedOn}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevoking(item)}
                    aria-label={`Revoke access to ${item.title}`}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void grant();
            }}
          >
            <label htmlFor={selectId} className="text-sm font-semibold text-ink">
              Give access to a course
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                id={selectId}
                value={chosen}
                onChange={(e) => setChosen(e.target.value)}
                disabled={choices.length === 0}
                className={field}
              >
                <option value="">{choices.length === 0 ? "No more courses" : "Choose a course…"}</option>
                {choices.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={!chosen || pending} className="shrink-0">
                {pending ? "Working…" : "Give access"}
              </Button>
            </div>
          </form>

          {message && (
            <p
              role={message.kind === "error" ? "alert" : "status"}
              data-testid={message.kind === "error" ? "course-access-error" : "course-access-ok"}
              className={
                message.kind === "error" ? "text-sm font-medium text-danger" : "text-sm font-medium text-success"
              }
            >
              {message.text}
            </p>
          )}

          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={revoking ? revokeCopy(revoking).title : "Revoke course access?"}
        confirmLabel={revoking ? revokeCopy(revoking).confirmLabel : "Revoke access"}
        danger
        onConfirm={() => (revoking ? revoke(revoking) : Promise.resolve(null))}
      >
        {revoking && (
          <div className="flex flex-col gap-3">
            {revokeCopy(revoking).warning && (
              <p
                role="note"
                data-testid="revoke-paid-warning"
                className="rounded-2xl border border-danger/40 bg-danger/5 px-3 py-2 font-medium text-danger"
              >
                {revokeCopy(revoking).warning}
              </p>
            )}
            <p>
              {userLabel} will not be able to open &quot;{revoking.title}&quot; any more. You can give access again
              later.
            </p>
          </div>
        )}
      </ConfirmDialog>
    </>
  );
}
