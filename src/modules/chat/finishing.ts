// PURE and import-free, so the browser and the server share it. The "building your report" screen stays up for a few
// seconds after the answers are scored: scoring itself takes a moment, and a screen that flashes by cannot be read.

/** How long the "building your report" screen stays up at least, counted from the moment the quiz was scored. */
export const REPORT_BUILD_MS = 5000;
/** The same when the learner asked for less motion. */
export const REPORT_BUILD_REDUCED_MS = 1500;

/**
 * Milliseconds the "building your report" screen still has to run for a quiz scored at `completedAt` (ISO date), or 0
 * when it is over. A learner who opens Career Discovery in that window is shown the screen and sent on to the report
 * when it ends, instead of the "you already took it" screen with a retake button.
 */
export function reportBuildMsLeft(completedAt: string, now: Date): number {
  const elapsed = now.getTime() - new Date(completedAt).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) return 0;
  return Math.max(0, REPORT_BUILD_MS - elapsed);
}
