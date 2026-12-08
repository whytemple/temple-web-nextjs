"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startGuestSession } from "@/modules/auth/actions";
import { authMessage } from "@/components/auth/messages";
import { useTurnstile } from "@/components/auth/use-turnstile";
import { Button } from "@/components/ui/button";
import { cta } from "@/lib/analytics-names";

// What a visitor with no session sees on /discover (D78): nothing to press. The guest session is made for them as the
// page opens (still behind the invisible bot check, which the server verifies) and the chat appears. Only if that
// fails (bot check or network) does a message and a "Try again" button show. Wording comes from the props.
export function GuestStart({
  siteKey,
  title,
  lead,
  button,
}: {
  siteKey: string;
  title: string;
  lead: string;
  button: string;
}) {
  const router = useRouter();
  const { container, getToken } = useTurnstile(siteKey);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const started = useRef(false);

  function start() {
    setError(null);
    startTransition(async () => {
      const captchaToken = await getToken();
      if (!captchaToken) return setError(authMessage("captcha_failed"));
      const result = await startGuestSession({ captchaToken });
      if (!result.ok) return setError(authMessage(result.code, result.retryAfterSec));
      router.refresh(); // the page now sees the guest and opens the chat
    });
  }

  useEffect(() => {
    if (started.current) return; // once (React strict mode runs effects twice in development)
    started.current = true;
    start();
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center" data-testid="guest-start">
      {error ? (
        <>
          <h1 className="font-display text-[28px] font-normal tracking-[-1px] text-ink sm:text-[34px]">{title}</h1>
          <p className="mt-3 text-body">{lead}</p>
          <p role="alert" className="mt-4 text-sm font-medium text-danger">
            {error}
          </p>
          <Button {...cta("discover_retry")} size="lg" className="mt-8" onClick={start} disabled={pending}>
            {pending ? "Starting…" : button}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted" role="status" data-testid="guest-opening">
          Opening your chat…
        </p>
      )}
      <div ref={container} />
    </div>
  );
}
