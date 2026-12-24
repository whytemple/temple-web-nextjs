"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Whether the Phase 1B Pass screens are on (`PASS_UI`, display only). The site shell reads the setting on the server
 * and passes it down, so client components (navbar, course cards, course page) can switch Buy now to Enroll. Off by
 * default: per-course buying stays as it is.
 */
const PassUiContext = createContext(false);

export function PassUiProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <PassUiContext.Provider value={on}>{children}</PassUiContext.Provider>;
}

export const usePassUi = () => useContext(PassUiContext);
