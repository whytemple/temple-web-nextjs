"use client";

import * as m from "motion/react-m";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { brand } from "@/config/brand";
import { helpline } from "@/config/helpline";
import { retake } from "@/modules/chat/actions";
import { chatMessage } from "./chat-messages";
import { Button, ButtonLink } from "@/components/ui/button";
import { GuideAvatar } from "./chat-bubbles";
import { formatDate } from "@/lib/format";
import type { ResultView } from "@/modules/chat/types";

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
  // Scoring takes a second or two. If it takes much longer, say so and offer a way out instead of spinning for ever.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12_000);
    return () => clearTimeout(timer);
  }, []);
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
        Building your report…
      </h1>
      <p className="mt-2 text-body">{brand.guideName} is putting your answers together.</p>
      {slow && !error && (
        <div className="mt-5 flex flex-col items-center gap-3" data-testid="finishing-slow">
          <p className="max-w-sm text-sm text-muted">This is taking longer than usual. Your answers are saved.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href="/discover/report" variant="secondary" size="sm">
              Open my report
            </ButtonLink>
            {onRetry && (
              <Button size="sm" onClick={onRetry} disabled={pending}>
                Try again
              </Button>
            )}
          </div>
        </div>
      )}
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

/**
 * The short screen between two parts of the quiz: the guide's pulsing avatar and one line saying what comes next. It
 * moves on by itself (nobody has to tap), after a moment to read the line. The wording comes from the question set.
 */
export function StageTransition({
  text,
  meta,
  onDone,
}: {
  text: string;
  /** Which part this is ("Part 2 of 3 · Your personality"). */
  meta: string;
  onDone: () => void;
}) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(onDone, reduce ? 1200 : 2600);
    return () => clearTimeout(timer);
    // The part is fixed for the life of this screen; only the first `onDone` matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex flex-col items-center py-16 text-center" data-testid="stage-transition" aria-live="polite">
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
      <h1 className="mt-8 max-w-xl font-display text-[26px] leading-[1.2] font-normal tracking-[-1px] text-balance text-ink sm:text-[32px]">
        {text}
      </h1>
      <p className="mt-2 text-body">{meta}</p>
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

/**
 * What /discover shows to a learner who already finished the quiz and has nothing open: the report is one tap away,
 * and taking the quiz again is a clear but second choice (a new quiz makes a new report).
 */
export function AlreadyTakenScreen({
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
      <div className="flex justify-center">
        <GuideAvatar className="size-16" />
      </div>
      <h1 className="mt-6 font-display text-2xl font-normal tracking-[-0.5px] text-ink sm:text-[28px]">
        You&apos;ve already taken the quiz
      </h1>
      <p className="mx-auto mt-2 max-w-md text-body">
        You finished it on {formatDate(result.completedAt)}. Your report is ready to read, or you can take the quiz
        again for a fresh one.
      </p>
      <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
        <ButtonLink href="/discover/report" size="lg" data-testid="see-report">
          View my report
        </ButtonLink>
        <Button variant="secondary" size="lg" onClick={onRetake} disabled={pending} data-testid="retake-button">
          Take it again
        </Button>
      </div>
      <p className="mx-auto mt-3 max-w-sm text-[13px] text-muted">
        Taking it again starts a new quiz. Your current report stays until the new one is ready.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
