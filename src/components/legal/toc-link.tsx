"use client";

import type { ReactNode } from "react";

/**
 * A jump link to a section on the same page. A plain `#anchor` link adds a browser-history entry per click, so after
 * tapping sections 1, 2, 3 the Back button would walk through 3, 2, 1 before leaving. This one scrolls and REPLACES the
 * current entry instead, so Back always leaves the page. Without JavaScript it is still an ordinary `#anchor` link.
 */
export function TocLink({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${id}`}
      className={className}
      onClick={(e) => {
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView(); // the page's CSS makes this smooth, and each section's scroll margin clears the navbar
        window.history.replaceState(window.history.state, "", `#${id}`);
      }}
    >
      {children}
    </a>
  );
}
