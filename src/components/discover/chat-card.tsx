"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import { brand } from "@/config/brand";
import type { NextStep, TranscriptItem } from "@/modules/chat/types";
import { AiBubble, GuideAvatar, Typing, UserBubble } from "./chat-bubbles";

type CardStep = Extract<NextStep, { kind: "name" | "basics" }>;

/** True once `key` has been on screen for a moment, so the guide seems to type before it speaks. */
function useRevealed(key: string) {
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setRevealedKey(key), reduce ? 0 : 600);
    return () => clearTimeout(timer);
  }, [key]);
  return revealedKey === key;
}

/** The name question and the tap questions about the learner, in the V5 chat card. */
export function ChatCard({
  step,
  thread,
  meta,
  hold = false,
  error,
  pending,
  onName,
  onChoose,
  onChange,
}: {
  step: CardStep;
  /** What was already asked and answered, oldest first (from the server, so a reload shows the same thread). */
  thread: TranscriptItem[];
  /** Keep "typing" (no question, no input) while the server decides what this card should ask. */
  hold?: boolean;
  /** The line under the guide's name: which part this is (from the server's progress). */
  meta: string;
  error: string | null;
  pending: boolean;
  onName: (name: string) => void;
  onChoose: (index: number) => void;
  /** "Change" on an answer that can be asked again (the server marks which ones). */
  onChange: (item: TranscriptItem) => void;
}) {
  const revealed = useRevealed(step.id) && !hold;
  // After the guide has spoken, keyboard focus goes to the question (the name box focuses itself).
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (revealed && step.kind === "basics") region.current?.focus({ preventScroll: true });
  }, [revealed, step.id, step.kind]);

  // The thread scrolls inside the card and stays on its newest message. It follows new content (also while a bubble is
  // still fading in and growing) unless the learner has scrolled up to read; sending an answer always jumps back down.
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const follow = () => {
    const element = region.current;
    if (element && pinned.current) element.scrollTop = element.scrollHeight;
  };
  useEffect(() => {
    const element = content.current;
    if (!element) return;
    const observer = new ResizeObserver(follow);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    pinned.current = true;
    follow();
  }, [thread.length, revealed, step.id]);

  // One flat list with stable keys: a question that was current and is now answered keeps its element, so it does not
  // fade in a second time.
  const bubbles: ReactNode[] = [];
  for (const item of thread) {
    bubbles.push(...promptBubbles(item.kind, item.id, item.prompt, false));
    const answer = (
      <UserBubble
        action={
          item.change && (
            <button
              type="button"
              disabled={pending}
              onClick={() => onChange(item)}
              className="-mt-2 -mb-1 min-h-11 px-2 text-[13px] font-bold text-brand-600 underline-offset-4 hover:underline disabled:opacity-60"
              data-testid="home-answer-change"
            >
              Change
            </button>
          )
        }
      >
        {item.label}
      </UserBubble>
    );
    bubbles.push(
      <div key={`${item.id}-answer`} className="pt-1" data-testid={item.change ? "home-answered" : undefined}>
        {answer}
      </div>,
    );
    if (item.ack) bubbles.push(<AiBubble key={`${item.id}-ack`}>{item.ack}</AiBubble>);
  }
  bubbles.push(revealed ? promptBubbles(step.kind, step.id, step.prompt, true) : <Typing key="typing" />);

  // A fixed height, like a messaging app: the card never grows or shrinks as the conversation or the answers change, so
  // nothing under it moves. The thread inside scrolls.
  return (
    <section className="flex h-[min(40rem,calc(100dvh-9rem))] flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-glow sm:rounded-[32px]">
      <header className="flex shrink-0 items-center gap-3.5 border-b border-mist px-5 py-5 sm:px-8">
        <GuideAvatar />
        <div className="leading-snug">
          <h1 className="text-[17px] font-medium text-ink">{brand.guideName}</h1>
          <p className="text-[13px] text-muted">{meta}</p>
        </div>
      </header>

      <div
        ref={region}
        tabIndex={-1}
        onScroll={(event) => {
          const el = event.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
        className="min-h-0 flex-1 scrollbar-thin overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,transparent,black_14px,black_calc(100%-14px),transparent)] px-5 py-5 outline-none sm:px-8"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={`Chat with ${brand.guideName}`}
        data-testid="chat-thread"
      >
        <div ref={content} className="space-y-2">
          {bubbles}
        </div>
      </div>

      <div className="min-h-28 shrink-0 border-t border-mist px-5 pt-4 pb-5 sm:px-8 sm:pb-6">
        {revealed &&
          (step.kind === "name" ? (
            <NameInput pending={pending} onSubmit={onName} />
          ) : (
            <ChoiceChips options={step.options} pending={pending} onChoose={onChoose} />
          ))}
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

/** The guide's lines for one question: the first-time introduction before the name question, then the question itself. */
function promptBubbles(kind: "name" | "basics", id: string, prompt: string, animate: boolean): ReactNode[] {
  const wait = (seconds: number) => (animate ? seconds : 0);
  return [
    ...(kind === "name"
      ? [
          <AiBubble key={`${id}-hi`}>{`Hi, I'm ${brand.guideName}.`}</AiBubble>,
          <AiBubble key={`${id}-virtual`} delay={wait(0.2)}>
            {"I'm a virtual guide, not a human."}
          </AiBubble>,
        ]
      : []),
    <AiBubble key={`${id}-question`} delay={wait(kind === "name" ? 0.4 : 0.2)}>
      {prompt}
    </AiBubble>,
  ];
}

function NameInput({ pending, onSubmit }: { pending: boolean; onSubmit: (name: string) => void }) {
  const [value, setValue] = useState("");
  const clean = value.trim();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (clean && !pending) onSubmit(clean);
      }}
      className="flex items-center gap-2 rounded-full border-[1.5px] border-line bg-paper p-1.5 pl-5 transition focus-within:border-brand-600 focus-within:bg-white focus-within:shadow-focus"
    >
      <input
        autoFocus
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Type your first name…"
        aria-label="Your first name"
        // Only a size hint for the browser: the server decides what a valid name is.
        maxLength={100}
        autoComplete="given-name"
        className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] text-ink outline-none placeholder:text-muted/70"
        data-testid="name-input"
      />
      <button
        type="submit"
        disabled={!clean || pending}
        aria-label="Send"
        className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white transition hover:bg-brand-800 disabled:bg-brand-200"
        data-testid="name-send"
      >
        <ArrowUp className="size-5" strokeWidth={2.2} />
      </button>
    </form>
  );
}

function ChoiceChips({
  options,
  pending,
  onChoose,
}: {
  options: { index: number; label: string }[];
  pending: boolean;
  onChoose: (index: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.index}
          type="button"
          disabled={pending}
          onClick={() => onChoose(option.index)}
          data-testid={`choice-${option.index}`}
          className="min-h-11 rounded-full border-[1.5px] border-brand-200 bg-white px-4 py-2.5 text-[15px] font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-50 disabled:opacity-60"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
