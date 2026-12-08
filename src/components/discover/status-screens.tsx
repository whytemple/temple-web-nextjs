"use client";

import * as m from "motion/react-m";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { brand } from "@/config/brand";
import { helpline } from "@/config/helpline";
import { retake } from "@/modules/chat/actions";
import { chatMessage } from "./chat-messages";
import { Button, ButtonLink } from "@/components/ui/button";
import { GuideAvatar } from "./chat-bubbles";
import type { ResultView } from "@/modules/chat/types";
import { cta } from "@/lib/analytics-names";

/** Shown while the answers are scored (the prototype's pulsing avatar). */
export function FinishingScreen({
  error,
  pending,
  onRetry,
}: {
  error?: string | null;
  pending?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center py-16 text-center" data-testid="finishing" aria-live="polite">
      <div className="relative grid size-40 place-items-center">
        <span className="absolute inset-6 animate-pulse-ring rounded-full bg-brand-400/40" />
        <span className="absolute inset-6 animate-pulse-ring rounded-full bg-sun-400/30 [animation-delay:0.7s]" />
        <m.span
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          className="absolute inset-2 rounded-full border-2 border-dashed border-brand-200"
        />
        <GuideAvatar className="relative size-16" />
      </div>
      <h1 className="mt-8 font-display text-[28px] font-normal tracking-[-1px] text-ink sm:text-[34px]">
        Putting your answers together…
      </h1>
      <p className="mt-2 text-body">{brand.guideName} will have your result in a moment.</p>
      {error && (
        <>
          <p role="alert" className="mt-4 text-sm font-medium text-danger">
            {error}
          </p>
          {onRetry && (
            <Button className="mt-4" onClick={onRetry} disabled={pending} data-testid="finish-retry">
              Try again
            </Button>
          )}
        </>
      )}
    </div>
  );
}

/** All answers of one part were the same: ask that part again (the server clears only that part). */
export function RetryScreen({
  pending,
  error,
  onRetry,
}: {
  pending: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-[28px] border border-line bg-white p-8 text-center shadow-glow sm:p-12" data-testid="retry">
      <h1 className="font-display text-2xl font-normal tracking-[-0.5px] text-ink sm:text-[28px]">
        Your answers were all the same
      </h1>
      <p className="mx-auto mt-2 max-w-md text-body">
        Want to try that part again? There are no right or wrong answers.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-8 flex justify-center">
        <Button onClick={onRetry} disabled={pending} data-testid="retry-button">
          Try that part again
        </Button>
      </div>
    </div>
  );
}

/**
 * A returning learner with an unfinished quiz (E4-S12, D75): carry on where they stopped, or throw it away and begin
 * again. The counts come from the server, so nothing here knows how many questions there are.
 */
export function ResumeScreen({
  answered,
  total,
  pending,
  error,
  onContinue,
  onRestart,
}: {
  answered: number;
  total: number;
  pending: boolean;
  error: string | null;
  onContinue: () => void;
  onRestart: () => void;
}) {
  return (
    <div
      className="rounded-[28px] border border-line bg-white p-8 text-center shadow-glow sm:p-12"
      data-testid="resume"
    >
      <GuideAvatar className="mx-auto" />
      <h1 className="mt-5 font-display text-2xl font-normal tracking-[-0.5px] text-ink sm:text-[28px]">Welcome back</h1>
      <p className="mx-auto mt-2 max-w-md text-body">
        {brand.guideName} saved your place. You have answered {answered} of {total} questions.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <Button onClick={onContinue} disabled={pending} data-testid="resume-continue">
          Continue
        </Button>
        <Button variant="secondary" onClick={onRestart} disabled={pending} data-testid="resume-restart">
          Start again
        </Button>
      </div>
    </div>
  );
}

/** Seconds left until `waitSec` from now has passed, ticking once a second (0 when done). */
function useCountdown(waitSec: number): number {
  const [left, setLeft] = useState(waitSec);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return left;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/**
 * The name was a self-harm phrase (decision D70): the quiz is over, a popup shows the helpline, nothing was saved.
 * "Start again" appears only after the cooldown the server sent (`waitSec`); the server enforces it as well, so a
 * refresh cannot skip it. Wording, number and link come from src/config/helpline.ts.
 */
export function StopScreen({
  waitSec,
  pending,
  error,
  onRestart,
}: {
  waitSec: number;
  pending: boolean;
  error: string | null;
  onRestart: () => void;
}) {
  const left = useCountdown(waitSec);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/60 p-4 backdrop-blur-sm"
      data-testid="stop-screen"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="stop-title"
        aria-describedby="stop-body"
        className="w-full max-w-lg rounded-[28px] border border-line bg-white p-8 text-center shadow-glow sm:p-10"
      >
        <h1
          id="stop-title"
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-normal tracking-[-0.5px] text-ink outline-none sm:text-[28px]"
        >
          {helpline.popupTitle}
        </h1>
        <p id="stop-body" className="mx-auto mt-2 max-w-md text-body">
          {helpline.popupBody}
        </p>
        <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
          <ButtonLink href={`tel:${helpline.phone}`} data-testid="stop-call">
            Call {helpline.phoneDisplay}
          </ButtonLink>
          <ButtonLink href={helpline.url} variant="secondary" target="_blank" rel="noopener noreferrer">
            Visit {helpline.name}
          </ButtonLink>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <div className="mt-8 flex flex-col items-center gap-2">
          {left > 0 ? (
            <p className="text-sm text-muted" data-testid="stop-wait" aria-live="polite">
              Take a moment. You can start again in {clock(left)}.
            </p>
          ) : (
            <Button variant="secondary" onClick={onRestart} disabled={pending} data-testid="restart-button">
              Start again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** What `/discover` shows while a stop cooldown is running (the learner came back or refreshed): the same popup. */
export function StopCooldown({ waitSec }: { waitSec: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const start = () =>
    startTransition(async () => {
      const res = await retake();
      if (!res.ok) return setError(chatMessage(res.code, "retryAfterSec" in res ? res.retryAfterSec : undefined));
      router.refresh();
    });
  return <StopScreen waitSec={waitSec} pending={pending} error={error} onRestart={start} />;
}

/** Everything in a result except its bookkeeping fields, so this file never names the parts of the quiz. */
const BOOKKEEPING = new Set(["attemptId", "setVersion", "completedAt"]);
function scoresOf(result: ResultView) {
  return Object.fromEntries(Object.entries(result).filter(([key]) => !BOOKKEEPING.has(key)));
}

/**
 * TEMPORARY: the real report is built later (docs/specs/chat.md, 4d). Until then this confirms the answers are saved and
 * shows the stored result as plain data so the scoring can be checked by hand.
 */
export function ResultPlaceholder({
  result,
  pending,
  error,
  onRetake,
}: {
  result: ResultView;
  pending: boolean;
  error: string | null;
  onRetake: () => void;
}) {
  return (
    <div
      className="rounded-[28px] border border-line bg-white p-8 text-center shadow-glow sm:p-12"
      data-testid="result"
    >
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-success-50">
        <Check className="size-8 text-success" strokeWidth={2.5} aria-hidden />
      </div>
      <h1 className="mt-5 font-display text-2xl font-normal tracking-[-0.5px] text-ink sm:text-[28px]">
        Your answers are saved
      </h1>
      <p className="mx-auto mt-2 max-w-md text-body">Your report is ready to read.</p>
      <div className="mt-6 flex justify-center">
        <ButtonLink {...cta("quiz_see_report")} href="/discover/report" data-testid="see-report">
          See my report
        </ButtonLink>
      </div>
      <details className="mx-auto mt-6 max-w-md text-left text-sm text-muted">
        <summary className="cursor-pointer font-semibold">Stored result (temporary, for testing)</summary>
        <pre className="mt-2 overflow-x-auto rounded-xl bg-mist p-3 text-xs" data-testid="result-json">
          {JSON.stringify(scoresOf(result), null, 2)}
        </pre>
      </details>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-8 flex justify-center">
        <Button
          {...cta("quiz_retake")}
          variant="secondary"
          onClick={onRetake}
          disabled={pending}
          data-testid="retake-button"
        >
          Take it again
        </Button>
      </div>
    </div>
  );
}
