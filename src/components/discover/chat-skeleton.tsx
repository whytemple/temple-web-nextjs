import { brand } from "@/config/brand";
import { LogoMark } from "@/components/ui/misc";

// What shows while the chat is opening (the route loading screen, the guest session being made, the quiz being
// started). It has the same frame as the real chat card, so nothing jumps when the chat takes its place: the guide's
// header, two shimmering bubbles, the typing dots, and a line saying what is happening. Plain server markup, no state.
// A name for the guide comes from brand config, never typed here.

const bar = "shimmer rounded-[18px] bg-brand-50";

export function ChatSkeleton({ caption }: { caption?: string }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4.5 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-24" data-testid="chat-skeleton">
      <section
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex h-[min(40rem,calc(100dvh-9rem))] flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-glow sm:rounded-[32px]"
      >
        <header className="flex shrink-0 items-center gap-3.5 border-b border-mist px-5 py-5 sm:px-8">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 ring-[6px] ring-brand-100"
          >
            <LogoMark className="size-5 animate-[spin_14s_linear_infinite] fill-white motion-reduce:animate-none" />
          </span>
          <div className="leading-snug">
            <p className="text-[17px] font-medium text-ink">{brand.guideName}</p>
            <p className="text-[13px] text-muted">{caption ?? "Getting your chat ready…"}</p>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-2 px-5 py-5 sm:px-8" aria-hidden>
          <div className={`${bar} h-11 w-[46%] rounded-bl-md`} />
          <div className={`${bar} h-11 w-[68%] rounded-bl-md [animation-delay:0.15s]`} />
          <div className={`${bar} h-[74px] w-[82%] rounded-bl-md [animation-delay:0.3s]`} />
          <span className="mt-1 inline-flex w-fit gap-1 rounded-[18px] rounded-bl-md bg-brand-50 px-4.5 py-4">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 animate-bounce rounded-full bg-brand-300 motion-reduce:animate-none"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </span>
        </div>

        <div className="min-h-28 shrink-0 border-t border-mist px-5 pt-4 pb-5 sm:px-8 sm:pb-6" aria-hidden>
          <div className="flex gap-2">
            <div className="shimmer h-11 w-24 rounded-full bg-mist" />
            <div className="shimmer h-11 w-32 rounded-full bg-mist [animation-delay:0.15s]" />
            <div className="shimmer h-11 w-28 rounded-full bg-mist [animation-delay:0.3s]" />
          </div>
        </div>
      </section>
    </div>
  );
}
