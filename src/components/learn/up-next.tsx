"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import type { NavTarget } from "./lesson-nav";
import { cta } from "@/lib/analytics-names";

export const UP_NEXT_SECONDS = 5;

/**
 * Shown over the player when a lesson ends (docs/specs/course-content.md, section 7). Three cases:
 * - last lesson: "Course complete" + Replay;
 * - next lesson locked for this learner: no countdown, + Replay, and either a "Log in" link (logged out) or "Buy to
 *   unlock", which opens the checkout (logged in; disabled when the course is not for sale);
 * - otherwise: a 5-second countdown that starts the next lesson, with Play now and Cancel. The countdown is plain text
 *   (no animation, so reduced-motion needs nothing special), waits while the tab is hidden, and stops on Cancel or on
 *   any key press inside the card. It is not a live region (a spoken count every second would be noise). Cancel leaves "Next lesson" and "Replay".
 */
export function UpNext({
  next,
  loggedIn,
  loginHref,
  onBuy,
  onPlayNow,
  onReplay,
}: {
  next: NavTarget;
  loggedIn: boolean;
  /** Where a logged-out visitor goes to log in (and then comes back to the next lesson). */
  loginHref: string;
  /** Opens the checkout. Absent when the course is not for sale: Buy is then disabled. */
  onBuy?: () => void;
  onPlayNow: () => void;
  onReplay: () => void;
}) {
  const [left, setLeft] = useState(UP_NEXT_SECONDS);
  const [cancelled, setCancelled] = useState(false);
  const counting = next !== null && !next.locked && !cancelled;

  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return; // nobody is watching: do not skip ahead
      setLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [counting]);

  // At zero, move on. Done in an effect (not inside the state updater) so it runs exactly once.
  useEffect(() => {
    if (counting && left <= 0) onPlayNow();
  }, [counting, left, onPlayNow]);

  const stop = () => setCancelled(true);

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-brand-950/90 p-6 text-center"
      role="region"
      aria-label="Up next"
      data-testid="up-next"
      onKeyDown={counting ? stop : undefined}
    >
      {next === null ? (
        <>
          <h2 className="font-display text-xl font-normal sm:text-2xl">Course complete</h2>
          <Button variant="light" onClick={onReplay}>
            Replay
          </Button>
        </>
      ) : (
        <>
          <p className="text-xs font-bold tracking-[1.4px] text-sun-300 uppercase">Up next</p>
          <h2 className="max-w-md font-display text-xl font-normal sm:text-2xl">{next.title}</h2>
          {next.locked ? (
            <div className="flex flex-wrap justify-center gap-3">
              {loggedIn ? (
                <Button
                  {...cta("player_buy")}
                  variant="sun"
                  onClick={onBuy}
                  disabled={!onBuy}
                  data-testid="up-next-buy"
                >
                  <Lock className="size-4" aria-hidden /> Buy to unlock
                </Button>
              ) : (
                <ButtonLink {...cta("player_login")} href={loginHref} variant="sun" data-testid="up-next-login">
                  <Lock className="size-4" aria-hidden /> Log in to continue
                </ButtonLink>
              )}
              <Button variant="light" onClick={onReplay}>
                Replay
              </Button>
            </div>
          ) : (
            <>
              {counting && (
                <p className="text-sm text-white/75" data-testid="up-next-countdown">
                  Starting in {Math.max(left, 0)}…
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="sun" onClick={onPlayNow} autoFocus>
                  {counting ? "Play now" : "Next lesson"}
                </Button>
                {counting ? (
                  <Button variant="light" onClick={stop}>
                    Cancel
                  </Button>
                ) : (
                  <Button variant="light" onClick={onReplay}>
                    Replay
                  </Button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
