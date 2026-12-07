// Pure: may the sample (demo) courses and bundles be bought? (docs/specs/video-payment-closeout.md, T3a.)
// Samples are static demo content with demo prices. They must never take real money, so they are refused when the
// build is a production one AND the payment provider can move real money. Local dev, tests and the deployed dev site
// (production build, fake provider) keep working. Real courses (database rows) are never affected.

/** True when the payment provider is the fake one: no money moves, whatever the build. */
const isFakeProvider = (provider: string) => provider === "fake";

export function samplesSellable(nodeEnv: string, provider: string): boolean {
  return nodeEnv !== "production" || isFakeProvider(provider);
}
