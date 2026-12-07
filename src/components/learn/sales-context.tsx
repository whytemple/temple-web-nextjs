"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Whether SAMPLE (demo) courses and bundles may be bought here (T3a). The server decides (commerce `samplesForSale`:
 * not where a real payment provider runs in production) and the layouts pass it down, so every Buy button of a sample
 * course can hide itself. This only hides buttons: the checkout refuses samples on the server too. Real courses are
 * not affected. Defaults to true (local dev and tests).
 */
const SalesContext = createContext(true);

export function SalesProvider({ samplesForSale, children }: { samplesForSale: boolean; children: ReactNode }) {
  return <SalesContext.Provider value={samplesForSale}>{children}</SalesContext.Provider>;
}

export const useSamplesForSale = () => useContext(SalesContext);

/** Shown instead of a Buy button on a demo course that cannot be bought here. */
export const DEMO_NOT_FOR_SALE = "Demo course: not for sale";
