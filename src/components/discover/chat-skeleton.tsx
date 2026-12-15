import { brand } from "@/config/brand";
import { LogoMark } from "@/components/ui/misc";
import { sampleLaunchOffer } from "@/content/samples";

// What shows while the chat is opening (the route loading screen, the guest session being made, the quiz being
// started). It has the same frame as the real quiz screen, so nothing jumps when the chat takes its place: the step bar
// under the navbar, the side panel on desktop (progress, the launch offer, the privacy line), and the chat card with the
// guide's header, shimmering bubbles, the typing dots and a line saying what is happening. Plain server markup, no state.
// The guide's name comes from brand config, never typed here. Keep the sizes in step with quiz-stepper, quiz-rail and
// chat-card.

const bar = "shimmer rounded-[18px] bg-brand-50";

/** The step bar: four circles joined by lines and a percentage, all placeholders (the real bar knows the parts). */
function StepperSkeleton() {
  return (
    <div className="border-b border-line bg-white" aria-hidden data-testid="chat-skeleton-steps">
      <div className="mx-auto flex max-w-310 items-center gap-3 px-4.5 py-2 sm:gap-4 sm:px-6 lg:px-12">
        <div className="flex min-w-0 flex-1 items-center lg:justify-center">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`flex min-h-12 items-center ${i < 3 ? "flex-1 lg:flex-none" : ""}`}>
              <span
                className={`shimmer size-7 shrink-0 rounded-full ${i === 0 ? "bg-brand-100 ring-4 ring-brand-50" : "bg-mist"}`}
                style={{ animationDelay: `${i * 0.12}s` }}
              />
              <span className="ml-2.5 hidden h-3.5 w-20 rounded-full bg-mist sm:block" />
              {i < 3 && (
                <span className="mx-2.5 h-0.5 min-w-4 flex-1 rounded-full bg-line-strong lg:w-12 lg:flex-none" />
              )}
            </div>
          ))}
        </div>
        <span className="shimmer h-5 w-14 shrink-0 rounded-full bg-mist sm:w-28" />
      </div>
    </div>
  );
}

/** The desktop side panel. The launch offer and the privacy line are real text (they do not depend on the learner). */
function RailSkeleton() {
  return (
    <aside className="sticky top-[88px] hidden w-80 shrink-0 flex-col gap-3.5 lg:flex" data-testid="chat-skeleton-rail">
      <div className="rounded-[20px] border border-line bg-white px-5.5 py-5" aria-hidden>
        <div className="shimmer h-3.5 w-28 rounded-full bg-mist" />
        <div className="shimmer mt-3 mb-4 h-8 w-36 rounded-full bg-mist [animation-delay:0.1s]" />
        <div className="h-2 overflow-hidden rounded-full bg-brand-100" />
      </div>
      <div className="rounded-[20px] bg-brand-700 px-5.5 py-4.5 text-white">
        <p className="text-xs font-bold tracking-[1.2px] text-sun-400 uppercase">{sampleLaunchOffer.label}</p>
        <p className="mt-1.5 text-[17px] leading-snug font-bold">
          Full report <span className="font-semibold text-brand-200 line-through">{sampleLaunchOffer.before}</span>{" "}
          {sampleLaunchOffer.free.toLowerCase()} right now
        </p>
      </div>
      <p className="px-1 text-sm leading-relaxed text-muted">Your answers are private.</p>
    </aside>
  );
}

export function ChatSkeleton({ caption }: { caption?: string }) {
  return (
    <div data-testid="chat-skeleton">
      <StepperSkeleton />
      <div className="mx-auto flex max-w-310 items-start gap-6 px-4.5 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-24 lg:px-12">
        <RailSkeleton />
        <div className="mx-auto w-full max-w-3xl min-w-0 flex-1">
          <section
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="flex h-[min(40rem,calc(100dvh-13rem))] flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-glow sm:rounded-[32px]"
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
      </div>
    </div>
  );
}
