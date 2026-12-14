"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * "Back" for the legal pages. A visitor can land here from the footer, the login line or checkout, so the way back is
 * where they came from: go back in history (keeps their scroll place). With no history (the page was opened in a new
 * tab), go Home. It is a real link to "/", so it still works before the page is interactive.
 * (document.referrer is not used: it does not change when Next moves between pages without a reload.)
 */
export function BackLink() {
  const router = useRouter();
  return (
    <Link
      href="/"
      data-testid="legal-back"
      onClick={(e) => {
        if (window.history.length <= 1) return; // nothing to go back to: let the link go Home
        e.preventDefault();
        router.back();
      }}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-800"
    >
      <ArrowLeft className="size-4" aria-hidden /> Back
    </Link>
  );
}
