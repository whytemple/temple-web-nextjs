"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { saveTextFile } from "@/lib/download";
import { cn } from "@/lib/format";
import {
  cancelOfferCodeAction,
  cancelUnusedInBatchAction,
  changeOfferEndDateAction,
  generateMoreCodesAction,
  offerCodesCsvAction,
  setOfferPausedAction,
} from "@/modules/commerce/actions";
import { istDate } from "@/modules/commerce/offers";
import type { CommerceResult, OfferRuleError } from "@/modules/commerce/types";

// The interactive bits of an institution offer's page (D105, E15-S2 and S5; D107 batches). The page itself is a server
// component; after each change it reloads from the server, so it always shows what was saved.

const REASONS: Partial<Record<OfferRuleError, string>> = {
  ends_in_past: "End date can't be in the past.",
  bad_dates: "End date must be on or after the start date.",
  bad_count: "Number of students must be between 1 and 2,000.",
  too_many_codes: "An offer can have up to 10,000 codes.",
  offer_ended: "This offer has ended. Change the end date first.",
};
export const failed = (result: Extract<CommerceResult, { ok: false }>) =>
  (result.reason && REASONS[result.reason as OfferRuleError]) ??
  (result.code === "forbidden"
    ? "Only admins can change offers."
    : result.code === "rate_limited"
      ? "Too many tries. Wait a while and try again."
      : "Could not save that. Try again.");

export const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus";
export const darkButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-45";
export const lightButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink shadow-sm ring-1 ring-slate-300 transition-colors hover:bg-slate-50 hover:ring-slate-400 disabled:opacity-45";

export function Note({ text, error }: { text: string | null; error: boolean }) {
  if (!text) return null;
  return (
    <p role={error ? "alert" : "status"} className={cn("text-sm font-medium", error ? "text-danger" : "text-success")}>
      {text}
    </p>
  );
}

/** Runs an action, then reloads the page from the server. */
function useChange() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  async function run(action: () => Promise<CommerceResult>, done: string) {
    setPending(true);
    setNote(null);
    try {
      const result = await action();
      if (result.ok) {
        setNote({ text: done, error: false });
        router.refresh();
      } else setNote({ text: failed(result), error: true });
    } catch {
      setNote({ text: "Could not save that. Try again.", error: true });
    } finally {
      setPending(false);
    }
  }
  return { pending, note, run };
}

/** Pausing stops every code in the offer; resuming lets them work again. */
export function PauseOfferButton({ offerId, paused: savedPaused }: { offerId: string; paused: boolean }) {
  const { pending, note, run } = useChange();
  // What the server last confirmed. It flips as soon as a change is saved, so a second tap before the page has
  // reloaded still asks for the opposite of what is saved (never the same change twice).
  const [paused, setPaused] = useState(savedPaused);
  const [seen, setSeen] = useState(savedPaused);
  if (seen !== savedPaused) {
    setSeen(savedPaused);
    setPaused(savedPaused);
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        data-testid="offer-pause"
        onClick={() =>
          void run(
            async () => {
              const result = await setOfferPausedAction({ offerId, paused: !paused });
              if (result.ok) setPaused(!paused);
              return result;
            },
            paused ? "Offer resumed." : "Offer paused.",
          )
        }
        className={lightButton}
      >
        {paused ? "Resume offer" : "Pause offer"}
      </button>
      <Note text={note?.text ?? null} error={note?.error ?? false} />
    </div>
  );
}

export function EndDateForm({ offerId, lastDay }: { offerId: string; lastDay: string }) {
  const { pending, note, run } = useChange();
  const [endsOn, setEndsOn] = useState(lastDay);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => changeOfferEndDateAction({ offerId, endsOn }), "End date saved.");
      }}
    >
      <label htmlFor="offer-end" className="text-xs font-bold tracking-wider text-slate-600 uppercase">
        End date (last day)
      </label>
      <div className="flex gap-2">
        <input
          id="offer-end"
          type="date"
          required
          value={endsOn}
          min={istDate(new Date())}
          onChange={(e) => setEndsOn(e.target.value)}
          className={field}
        />
        <button type="submit" disabled={pending || !endsOn || endsOn === lastDay} className={darkButton}>
          Save
        </button>
      </div>
      <Note text={note?.text ?? null} error={note?.error ?? false} />
    </form>
  );
}

/** More codes for new admissions: a new batch, printable on its own. */
export function GenerateMoreForm({ offerId }: { offerId: string }) {
  const { pending, note, run } = useChange();
  const [count, setCount] = useState("");
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(count);
        void run(
          async () => {
            const result = await generateMoreCodesAction({ offerId, count: Number.isInteger(n) ? n : 0 });
            if (result.ok) setCount("");
            return result;
          },
          `${n.toLocaleString("en-IN")} more ${n === 1 ? "code" : "codes"} made.`,
        );
      }}
    >
      <label htmlFor="offer-more" className="text-xs font-bold tracking-wider text-slate-600 uppercase">
        Generate more codes
      </label>
      <div className="flex gap-2">
        <input
          id="offer-more"
          type="number"
          inputMode="numeric"
          min={1}
          max={2000}
          step={1}
          required
          value={count}
          placeholder="Number of students"
          onChange={(e) => setCount(e.target.value)}
          className={field}
        />
        <button type="submit" disabled={pending || !count} className={darkButton}>
          {pending ? "Making…" : "Generate"}
        </button>
      </div>
      <Note text={note?.text ?? null} error={note?.error ?? false} />
    </form>
  );
}

/** Cancels one code (a lost slip). Asks first: a cancelled code can't be used again. */
export function CancelCodeButton({ offerId, codeId, code }: { offerId: string; codeId: string; code: string }) {
  const { pending, note, run } = useChange();
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-700">Cancel {code}?</span>
        <button
          type="button"
          disabled={pending}
          data-testid="code-cancel-confirm"
          onClick={() => void run(() => cancelOfferCodeAction({ offerId, codeId }), "Code cancelled.")}
          className="inline-flex min-h-11 items-center rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-45"
        >
          Yes, cancel it
        </button>
        <button type="button" onClick={() => setConfirming(false)} className={lightButton}>
          Keep
        </button>
        <Note text={note?.text ?? null} error={note?.error ?? false} />
      </div>
    );
  }
  return (
    <button
      type="button"
      data-testid="code-cancel"
      onClick={() => setConfirming(true)}
      aria-label={`Cancel code ${code}`}
      className="min-h-11 px-2 text-sm font-semibold text-danger hover:underline"
    >
      Cancel
    </button>
  );
}

/** Builds the CSV on the server and saves it as a file (code, status, used date). */
export function DownloadCodesCsvButton({ offerId }: { offerId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    setPending(true);
    setError(false);
    try {
      const result = await offerCodesCsvAction({ offerId });
      if (!result.ok) return setError(true);
      saveTextFile(result.filename, result.csv);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void download()}
        disabled={pending}
        data-testid="offer-csv"
        className={lightButton}
      >
        <Download className="size-4" aria-hidden />
        {pending ? "Preparing…" : "Download CSV"}
      </button>
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          Could not make the file. Try again.
        </p>
      )}
    </div>
  );
}

/**
 * Cancels every unused code of one batch (D107: a wrong list was uploaded). Used codes stay. Asks first, with the safe
 * choice focused: cancelled codes can't be used again.
 */
export function CancelBatchButton({ offerId, batch, open }: { offerId: string; batch: number; open: number }) {
  const { pending, note, run } = useChange();
  const [confirming, setConfirming] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);
  const codes = `${open.toLocaleString("en-IN")} unused ${open === 1 ? "code" : "codes"}`;
  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p role="alert" className="text-sm text-slate-700">
          Cancel the {codes} of batch {batch}? Used codes stay.
        </p>
        <button
          type="button"
          disabled={pending}
          data-testid="batch-cancel-confirm"
          onClick={() =>
            void run(async () => {
              const result = await cancelUnusedInBatchAction({ offerId, batch });
              if (result.ok) setConfirming(false);
              return result;
            }, `Batch ${batch}: unused codes cancelled.`)
          }
          className="inline-flex min-h-11 items-center rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-45"
        >
          Yes, cancel them
        </button>
        <button ref={keepRef} type="button" onClick={() => setConfirming(false)} className={lightButton}>
          Keep
        </button>
        <Note text={note?.text ?? null} error={note?.error ?? false} />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        data-testid="batch-cancel"
        disabled={open === 0}
        onClick={() => setConfirming(true)}
        aria-label={`Cancel unused codes of batch ${batch}`}
        className="min-h-11 px-2 text-sm font-semibold text-danger hover:underline disabled:text-slate-400 disabled:no-underline"
      >
        Cancel unused codes
      </button>
      <Note text={note?.text ?? null} error={note?.error ?? false} />
    </div>
  );
}
