"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import {
  applyHomeAnswer,
  finishAttempt,
  restartAttempt,
  retake,
  retryStage,
  submitAnswer,
  submitName,
} from "@/modules/chat/actions";
import { takeHomeAnswer } from "@/components/home/home-answer";
import { REPORT_BUILD_MS, REPORT_BUILD_REDUCED_MS } from "@/modules/chat/finishing";
import type { ResultView } from "@/modules/chat/types";
import type { ChatErrorCode, NextStep, Progress, StageId, TranscriptItem } from "@/modules/chat/types";
import { ChatCard } from "./chat-card";
import { chatMessage } from "./chat-messages";
import { HelplineLink } from "./helpline-link";
import { clearReportBuilding, markReportBuilding } from "./report-building-flag";
import { QuizRail } from "./quiz-rail";
import { QuizStepper } from "./quiz-stepper";
import { ScaleQuestion } from "./scale-question";
import { StageHeader } from "./stage-header";
import {
  AlreadyTakenScreen,
  FinishingScreen,
  ResumeScreen,
  RetryScreen,
  StageTransition,
  StopScreen,
} from "./status-screens";

type View =
  | { type: "step"; step: NextStep }
  | { type: "finishing"; error?: string }
  | { type: "finished"; result: ResultView }
  | { type: "resume"; answered: number; total: number }
  | { type: "retry"; stage: string }
  | { type: "stopped"; waitSec: number };

/** The same progress with every question counted as answered (for the finishing and saved-result screens). */
const asComplete = (progress: Progress): Progress => ({
  ...progress,
  answered: progress.total,
  stages: progress.stages.map((stage) => ({ ...stage, answered: stage.total })),
});

/** Which part a step belongs to: tap questions and the name are "basics", scored questions say their own part. */
const stageOf = (step: NextStep): StageId | null =>
  step.kind === "done" ? null : step.kind === "question" ? step.stage : "basics";

const retryAfter = (res: object) => ("retryAfterSec" in res ? (res.retryAfterSec as number | undefined) : undefined);

/**
 * The whole quiz screen. It draws whatever the server says comes next and sends answers back through the actions.
 * It knows nothing about which questions exist, how many there are, or what the parts are called: all of that is in
 * the step the server returns (decision D68), so changing the question set changes no code here.
 */
export function ChatFlow({
  attemptId: initialAttemptId,
  initial,
  finished,
  building = 0,
  resume,
  transcript,
}: {
  attemptId: string;
  initial: NextStep;
  /** Set when the learner already finished: show the saved result instead of a quiz. */
  finished?: ResultView;
  /**
   * Milliseconds the "building your report" screen still has to run, when the quiz was scored a moment ago (the learner
   * came back to Career Discovery while the report was being built). Then the screen shows and moves on to the report.
   */
  building?: number;
  /** Set for a returning learner with an unfinished quiz (D75): ask "Continue or start again" before the quiz. */
  resume?: { answered: number; total: number };
  /** What was already asked and answered in the chat (from the server), so a reload shows the same thread. */
  transcript?: TranscriptItem[];
}) {
  const router = useRouter();
  const [attemptId, setAttemptId] = useState(initialAttemptId);
  // A learner who reloads with every question answered goes straight to finishing.
  const [view, setView] = useState<View>(
    finished
      ? building > 0
        ? { type: "finishing" }
        : { type: "finished", result: finished }
      : resume
        ? { type: "resume", ...resume }
        : initial.kind === "done"
          ? { type: "finishing" }
          : { type: "step", step: initial },
  );
  // The last progress the server sent, so the step bar stays on screen during finishing and the saved result.
  const [progress, setProgress] = useState<Progress | null>(finished ? null : initial.progress);
  const [error, setError] = useState<string | null>(null);
  // The chat so far (answered tap questions and the name, with the guide's replies). The server builds it, so a reload
  // or a return to the chat shows the same thread; every answer replaces it with the server's newer one.
  const [thread, setThread] = useState<TranscriptItem[]>(transcript ?? []);
  // The parts whose short opening screen has already been shown (it is shown once per part, when the part begins).
  const [introduced, setIntroduced] = useState<string[]>([]);
  // While a Home answer is being sent, the card keeps "typing" instead of showing a question that is about to change.
  // Optimistic: true only while that one action runs, back to false on its own when it ends (however it ends).
  const [homeApplying, setHomeApplying] = useOptimistic(false);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  // The Home answer kept in this tab (taken once on load), waiting for a quiz it can be applied to.
  const homeOption = useRef<string | null>(null);

  /**
   * Runs one server call at a time (a double tap cannot send twice), and turns a crash into a message instead of a
   * silent no-op. Calls that follow each other (an answer, then finishing) happen inside one task.
   */
  const run = (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    startTransition(async () => {
      try {
        await task();
      } catch {
        setError(chatMessage("unknown"));
      } finally {
        busy.current = false;
      }
    });
  };

  /** True when this page was already reloaded by `resync` in the last 15 seconds (a guard against a reload loop). */
  const reloadedJustNow = () => {
    const last = Number(sessionStorage.getItem("chat-resync-at") ?? 0);
    return Date.now() - last < 15_000;
  };

  /** The page is out of date (for example the attempt ended in another tab): reload so the server decides what is next. */
  const resync = () => {
    sessionStorage.setItem("chat-resync-at", String(Date.now()));
    window.location.reload();
  };

  const fail = (code: ChatErrorCode, retryAfterSec?: number) => {
    if (code === "not_found" || code === "attempt_closed") return resync();
    // Still in the stop cooldown (for example a second tab): reload, the page shows the helpline popup with the time left.
    if (code === "cooldown") return resync();
    setError(chatMessage(code, retryAfterSec));
  };

  /** Scores the attempt. State changes come after the server answers, never while rendering. */
  const finishNow = async (id: string) => {
    const startedAt = Date.now();
    // Told to the route's loading screen, so Career Discovery opened from the menu now does not show a chat skeleton.
    markReportBuilding();
    try {
      await scoreAndOpenReport(id, startedAt);
    } finally {
      clearReportBuilding();
    }
  };

  const scoreAndOpenReport = async (id: string, startedAt: number) => {
    const res = await finishAttempt({ attemptId: id });
    if (res.ok) {
      // Scoring is quick, but a screen that flashes by in half a second looks like a glitch and cannot be read. Keep it
      // up for a few seconds in all cases (a visitor without a phone number then sees the phone popup on the report page).
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const minMs = reduce ? REPORT_BUILD_REDUCED_MS : REPORT_BUILD_MS;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, minMs - (Date.now() - startedAt))));
      // The report opens on its own (E4-S11). The finishing screen stays up until the report page replaces it.
      return router.replace("/discover/report");
    }
    if (res.code === "stage_invalid" && res.stage) return setView({ type: "retry", stage: res.stage });
    // Missing answers or an out-of-date page: the server knows where the learner is, so reload. Only once in a row:
    // if the reload lands here again, a second reload would spin for ever, so show the error and a retry instead.
    if (res.code === "incomplete" || res.code === "not_found" || res.code === "attempt_closed") {
      if (!reloadedJustNow()) return resync();
      return setView({ type: "finishing", error: chatMessage("unknown") });
    }
    setView({ type: "finishing", error: chatMessage(res.code, retryAfter(res)) });
  };

  useEffect(() => {
    // Came back while the report was still being built: let the screen finish its time, then open the report.
    if (finished && building > 0) {
      const timer = setTimeout(() => router.replace("/discover/report"), building);
      return () => clearTimeout(timer);
    }
    if (initial.kind === "done" && !finished && !resume) run(() => finishNow(attemptId));
    // Only on first load: later finishes are started by an answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Shows the next step, or starts finishing when there is none. `id` is passed in because the attempt can change. */
  const goTo = async (next: NextStep, id: string) => {
    if (next.kind === "done") {
      setView({ type: "finishing" });
      return finishNow(id);
    }
    setProgress(next.progress);
    setView({ type: "step", step: next });
  };

  /**
   * Sends the kept Home answer to this attempt. True when it was saved and the screen moved on. Not applied (the quiz
   * already has answers) is never silent: the learner is told, so a returning learner does not wonder where it went.
   */
  const applyKept = async (id: string): Promise<boolean> => {
    const optionId = homeOption.current;
    if (!optionId) return false;
    homeOption.current = null; // sent at most once
    setHomeApplying(true);
    const res = await applyHomeAnswer({ attemptId: id, optionId });
    if (!res.ok) return false;
    // Not applied: the quiz already has answers. The page already shows them, so there is nothing to say.
    if (!res.applied) return false;
    // Label, reply and the Change step all come from the attempt's own question set (what was stored).
    setThread(res.transcript);
    await goTo(res.next, id);
    return true;
  };

  useEffect(() => {
    // Taken (and forgotten) once, so an answer kept for a quiz that is already under way is never sent later. The ref
    // keeps it across a second run of this effect (React strict mode in development).
    homeOption.current ??= takeHomeAnswer();
    if (!homeOption.current || initial.kind === "done") return;
    // A saved result or a "Continue or start again" screen: nothing to apply yet. Say so, and keep the answer for the
    // new quiz if the learner starts again.
    // A saved result or a "Continue or start again" screen keeps the answer for the new quiz, if the learner starts one.
    if (finished || resume) return;
    run(async () => {
      await applyKept(attemptId);
    });
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const answer = (questionId: string, value: number) =>
    run(async () => {
      const res = await submitAnswer({ attemptId, questionId, value });
      if (!res.ok) return fail(res.code, retryAfter(res));
      setThread(res.transcript);
      // Mira's reply to a tap question is already in the thread. Nothing is shown above a scored question: a line that
      // appears and disappears would make the card (and everything under it) jump.
      await goTo(res.next, attemptId);
    });

  const sendName = (name: string) =>
    run(async () => {
      const res = await submitName({ attemptId, name });
      if (res.ok) {
        setThread(res.transcript);
        return goTo(res.next, attemptId);
      }
      if (res.code === "name_blocked") return setView({ type: "stopped", waitSec: retryAfter(res) ?? 0 });
      fail(res.code, retryAfter(res));
    });

  const retry = (stage: string) =>
    run(async () => {
      const res = await retryStage({ attemptId, stage });
      if (!res.ok) return fail(res.code, retryAfter(res));
      await goTo(res.next, attemptId);
    });

  /** "Start again" after the stop screen, and "take it again" after a result: a new attempt (or the open one). */
  const startOver = () =>
    run(async () => {
      const res = await retake();
      if (!res.ok) return fail(res.code, retryAfter(res));
      setAttemptId(res.attemptId);
      setThread(res.transcript);
      if (!res.resumed && (await applyKept(res.attemptId))) return;
      await goTo(res.next, res.attemptId);
    });

  /** "Continue": the server already sent where the learner stopped, so nothing is fetched. */
  const continueQuiz = () => run(() => goTo(initial, attemptId));

  /** "Start again" on the welcome-back screen: the server closes the old attempt and opens a new one. */
  const startFresh = () =>
    run(async () => {
      const res = await restartAttempt({ attemptId });
      if (!res.ok) return fail(res.code, retryAfter(res));
      setAttemptId(res.attemptId);
      setThread(res.transcript);
      if (!res.resumed && (await applyKept(res.attemptId))) return;
      await goTo(res.next, res.attemptId);
    });

  /**
   * "Change" on an answer the server marked as changeable (the Home question): show the step the server sent for asking
   * it again (nothing is built here); the thread stops before it, and the new tap goes through submitAnswer like any other.
   */
  const changeAnswer = (item: TranscriptItem) => {
    if (!item.change || busy.current) return;
    setThread((current) =>
      current.slice(
        0,
        Math.max(
          0,
          current.findIndex((entry) => entry.id === item.id),
        ),
      ),
    );
    setError(null);
    setView({ type: "step", step: item.change });
  };

  const step = view.type === "step" ? view.step : null;
  const finishing = view.type === "finishing" || view.type === "finished";
  const shown = progress && finishing ? asComplete(progress) : progress;
  const stageId = step ? stageOf(step) : null;
  const stageIndex = shown && stageId ? shown.stages.findIndex((stage) => stage.id === stageId) : -1;
  const stage = shown && stageIndex >= 0 ? shown.stages[stageIndex]! : null;
  // A part that has just begun opens with a short transition screen, before its first question.
  const intro =
    step?.kind === "question" && stage && stage.answered === 0 && stage.intro && !introduced.includes(stage.id)
      ? stage
      : null;
  const chatStep = step && (step.kind === "name" || step.kind === "basics") ? step : null;

  return (
    <div>
      {shown && view.type !== "stopped" && <QuizStepper progress={shown} />}
      <div className="mx-auto flex max-w-310 items-start gap-6 px-4.5 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-24 lg:px-12">
        {shown && step && <QuizRail progress={shown} />}
        <div className="mx-auto w-full max-w-3xl min-w-0 flex-1">
          {shown && stage && step?.kind === "question" && !intro && (
            <StageHeader stage={stage} index={stageIndex} count={shown.stages.length} />
          )}

          {chatStep && (
            <ChatCard
              step={chatStep}
              thread={thread}
              meta={shown && stage ? `Part ${stageIndex + 1} of ${shown.stages.length} · ${stage.title}` : ""}
              hold={homeApplying}
              error={error}
              pending={pending}
              onName={sendName}
              onChoose={(index) => answer(chatStep.id, index)}
              onChange={changeAnswer}
            />
          )}
          {intro && (
            <StageTransition
              key={intro.id}
              text={intro.intro}
              meta={`Part ${stageIndex + 1} of ${shown?.stages.length ?? 0} · ${intro.title}`}
              onDone={() => setIntroduced((done) => [...done, intro.id])}
            />
          )}
          {step && step.kind === "question" && stage && !intro && (
            <ScaleQuestion
              step={step}
              stage={stage}
              error={error}
              pending={pending}
              onChoose={(value) => answer(step.id, value)}
            />
          )}
          {view.type === "finishing" && (
            <FinishingScreen
              error={view.error ?? error}
              pending={pending}
              onRetry={() => {
                setView({ type: "finishing" });
                run(() => finishNow(attemptId));
              }}
            />
          )}
          {view.type === "resume" && (
            <ResumeScreen
              answered={view.answered}
              total={view.total}
              pending={pending}
              error={error}
              onContinue={continueQuiz}
              onRestart={startFresh}
            />
          )}
          {view.type === "retry" && <RetryScreen pending={pending} error={error} onRetry={() => retry(view.stage)} />}
          {view.type === "stopped" && (
            <StopScreen waitSec={view.waitSec} pending={pending} error={error} onRestart={startOver} />
          )}
          {view.type === "finished" && (
            <AlreadyTakenScreen result={view.result} pending={pending} error={error} onRetake={startOver} />
          )}

          {view.type !== "stopped" && <HelplineLink className="mt-6 justify-center" />}
        </div>
      </div>
    </div>
  );
}
