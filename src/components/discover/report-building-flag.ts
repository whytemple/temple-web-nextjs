// A note this tab keeps while the "building your report" screen is up, so that the route's loading screen (which cannot
// ask the server anything) can show the same screen, instead of a chat skeleton, if the learner opens Career Discovery
// in that moment. Only a timestamp: no answers, no personal data. It expires on its own.
const KEY = "report-building-at";
const MAX_AGE_MS = 15_000;

export function markReportBuilding(): void {
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // storage blocked: the loading screen falls back to the chat skeleton, nothing else changes
  }
}

export function clearReportBuilding(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // see above
  }
}

export function reportBuildingNow(): boolean {
  try {
    const at = Number(sessionStorage.getItem(KEY) ?? 0);
    return at > 0 && Date.now() - at < MAX_AGE_MS;
  } catch {
    return false;
  }
}
