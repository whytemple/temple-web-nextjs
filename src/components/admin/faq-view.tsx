"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  createFaqAction,
  deleteFaqAction,
  moveFaqAction,
  setFaqVisibleAction,
  updateFaqAction,
} from "@/modules/content/actions";
import { FAQ_ANSWER_MAX, FAQ_QUESTION_MAX, type ContentResult, type FaqItem } from "@/modules/content/types";
import { textFor } from "./help-errors";

// Admin FAQ list (E11-S4): add, edit, show or hide, move up or down, delete. The server checks everything again and
// answers with a fixed code; every change reloads the list. Text is plain: no markup, line breaks allowed in answers.

const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus";
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase";
const iconBtn =
  "inline-flex size-11 items-center justify-center rounded-full text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 hover:text-ink disabled:opacity-40";

export function FaqView({ items }: { items: FaqItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<FaqItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<FaqItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Runs one action, reloads on success. Returns the error text, or null. */
  async function run(action: () => Promise<ContentResult<object>>): Promise<string | null> {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        router.refresh();
        return null;
      }
      return textFor(result);
    } catch {
      return textFor({ code: "unknown" });
    } finally {
      setBusy(false);
    }
  }
  const runInline = async (action: () => Promise<ContentResult<object>>) => setError(await run(action));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600" data-testid="faq-count">
          {items.length === 0
            ? "No questions yet. The FAQ is hidden on the site until you add one."
            : `${items.length} question${items.length === 1 ? "" : "s"}, ${items.filter((i) => i.visible).length} shown on the site.`}
        </p>
        <Button size="sm" onClick={() => setEditing("new")} data-testid="faq-add">
          <Plus className="size-4" aria-hidden /> Add question
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}

      <ol className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li
            key={item.id}
            data-testid="faq-row"
            className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-slate-200/80 sm:p-5"
          >
            <div className="flex flex-wrap items-start gap-3">
              <span
                aria-hidden
                className="grid size-9 flex-none place-items-center rounded-[10px] bg-mist text-[13px] font-bold text-muted"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words text-ink">
                  {item.question}
                  {!item.visible && (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 align-middle text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                      Hidden
                    </span>
                  )}
                </p>
                <p className="mt-1 line-clamp-2 text-sm whitespace-pre-line text-slate-600">{item.answer}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={iconBtn}
                disabled={busy || i === 0}
                aria-label={`Move "${item.question}" up`}
                onClick={() => runInline(() => moveFaqAction({ id: item.id, direction: "up" }))}
              >
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                className={iconBtn}
                disabled={busy || i === items.length - 1}
                aria-label={`Move "${item.question}" down`}
                onClick={() => runInline(() => moveFaqAction({ id: item.id, direction: "down" }))}
              >
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                className={iconBtn}
                disabled={busy}
                aria-label={item.visible ? `Hide "${item.question}"` : `Show "${item.question}"`}
                onClick={() => runInline(() => setFaqVisibleAction({ id: item.id, visible: !item.visible }))}
              >
                {item.visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
              <button
                type="button"
                className={iconBtn}
                disabled={busy}
                aria-label={`Edit "${item.question}"`}
                onClick={() => setEditing(item)}
              >
                <Pencil className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                className={iconBtn}
                disabled={busy}
                aria-label={`Delete "${item.question}"`}
                onClick={() => setDeleting(item)}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        label={editing === "new" ? "Add question" : "Edit question"}
        size="md"
      >
        {editing !== null && (
          <FaqForm
            key={editing === "new" ? "new" : editing.id}
            item={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSave={async (values) => {
              const message = await run(() =>
                editing === "new" ? createFaqAction(values) : updateFaqAction({ id: editing.id, ...values }),
              );
              if (!message) setEditing(null);
              return message;
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this question?"
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (!deleting) return null;
          const message = await run(() => deleteFaqAction({ id: deleting.id }));
          if (!message) setDeleting(null);
          return message;
        }}
      >
        <p>
          &ldquo;{deleting?.question}&rdquo; will be removed from the site for good. To keep it for later, hide it
          instead.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function FaqForm({
  item,
  onSave,
  onCancel,
}: {
  item: FaqItem | null;
  onSave: (values: { question: string; answer: string }) => Promise<string | null>;
  onCancel: () => void;
}) {
  const ids = useId();
  const [question, setQuestion] = useState(item?.question ?? "");
  const [answer, setAnswer] = useState(item?.answer ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(await onSave({ question, answer }));
    setPending(false);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-5 sm:p-6">
      <h2 className="text-xl font-bold text-ink">{item ? "Edit question" : "Add question"}</h2>
      <div>
        <label htmlFor={`${ids}-q`} className={labelText}>
          Question
        </label>
        <input
          id={`${ids}-q`}
          data-autofocus
          className={field}
          value={question}
          maxLength={FAQ_QUESTION_MAX + 50}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <p className="mt-1 text-xs text-slate-500">
          {Array.from(question.trim()).length} / {FAQ_QUESTION_MAX}
        </p>
      </div>
      <div>
        <label htmlFor={`${ids}-a`} className={labelText}>
          Answer
        </label>
        <textarea
          id={`${ids}-a`}
          className={`${field} min-h-32`}
          rows={5}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
        <p className="mt-1 text-xs text-slate-500">
          {Array.from(answer.trim()).length} / {FAQ_ANSWER_MAX}. Plain text; a blank line starts a new paragraph.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
