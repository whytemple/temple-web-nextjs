// Safe to import from client components: types and constants only, no server code.
// The UI renders what a NextStep carries (text, labels, progress). It never knows question IDs, counts, stage names
// or wording: all of that comes from the question set, so changing the set changes no UI code (D68).
import type { Stage, StageCopy, StageId } from "./question-set";

export type { StageId };
export type { ResultView } from "./result";

/** One part of the quiz: its wording (from the set) and how far the learner is in it. */
export type StageProgress = StageCopy & { id: StageId; answered: number; total: number };
export type Progress = {
  answered: number;
  total: number;
  stages: StageProgress[];
  /** The last step of the bar, after the questions (wording from the set). */
  finishLabel: string;
};

export type ScaleView = { prompt: string; labels: readonly string[] };

export type NextStep =
  | { kind: "name"; id: string; prompt: string; progress: Progress }
  | {
      kind: "basics";
      id: string;
      prompt: string;
      /** `index` is what the learner sends back; the stored answer is that position. */
      options: { index: number; label: string }[];
      progress: Progress;
    }
  | {
      kind: "question";
      id: string;
      stage: Stage;
      variantId: string;
      text: string;
      scale: ScaleView;
      progress: Progress;
    }
  | { kind: "done"; progress: Progress };

/**
 * The question the Home mini-chat shows (D87), from the current question set. An option's `id` is what Home keeps in
 * the browser and sends with `applyHomeAnswer`; the server checks it against the attempt's own set.
 */
export type HomeQuestion = {
  prompt: string;
  options: { id: string; label: string }[];
};

/**
 * One answered tap question (or the name) in the chat thread, in the order it was asked: what the guide asked, what the
 * learner answered, and the guide's reply. Built from the ATTEMPT's own question set and its saved answers, so a reload
 * shows the same thread. `change` is set only for the home question (D87): the step that asks it again (the new tap
 * goes through `submitAnswer` like any other basics answer).
 */
export type TranscriptItem = {
  id: string;
  kind: "name" | "basics";
  prompt: string;
  label: string;
  /** The guide's reply to this answer; empty when there is none (the name). */
  ack: string;
  change?: Extract<NextStep, { kind: "basics" }>;
};

/** Codes are the contract; the UI owns all wording (same idea as auth's error codes). */
export const CHAT_ERROR_CODES = [
  "invalid_input", // unknown question, value outside its scale or option list
  "not_found", // no such attempt, or it belongs to someone else (the same answer, so ids cannot be probed)
  "attempt_closed", // the attempt is completed or abandoned
  "out_of_order", // a question that is not reached yet
  "incomplete", // finish was called before every question was answered
  "stage_invalid", // a stage's answers were all the same: ask that part again
  "not_allowed", // for example retrying a stage that is not marked invalid
  "name_format", // the name is not letters, apostrophe, hyphen or space, or is too long (ask again)
  "name_blocked", // the name hit the blocked-word list: stop screen with the helpline, attempt ended
  "cooldown", // a self-harm phrase ended the quiz a short while ago: wait (see retryAfterSec) before starting again
  "rate_limited", // too many answers in a minute (see retryAfterSec)
  "unknown", // anything unexpected (for example an attempt whose question set is missing)
] as const;
export type ChatErrorCode = (typeof CHAT_ERROR_CODES)[number];

export type ChatResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; code: ChatErrorCode; stage?: Stage; retryAfterSec?: number };

export type Learner = {
  userId: string;
  /** Empty until the learner gives it. Decides whether the name step is still ahead. */
  name: string;
};
