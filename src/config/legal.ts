// Business details used by the three legal pages (/terms, /refund-policy, /privacy). DATA ONLY: spec docs/specs/legal-pages.md.
// Every value in [square brackets] is a placeholder the client must replace before launch. Run `unfilledLegalFields()` (see
// the unit test) before launch: it lists the placeholders still open. Support email, phone and hours are NOT here: the pages send people
// to /help, which reads them from the admin-edited contact row (D113).
export const legal = {
  entityName: "[Legal Entity Name]",
  registeredAddress: "[Registered Address]",
  grievanceOfficerName: "[Grievance Officer Name]",
  grievanceOfficerEmail: "[Grievance Officer Email]",
  jurisdictionCity: "[City]",
  gstNote: "[GST Status: for example, Prices include GST]",
  effectiveDate: "[Effective Date]",
  // The refund rule (decision L2 in the spec). Change here and all three pages follow.
  refundDays: 7,
  refundMaxWatchedPercent: 20,
  refundStartWorkingDays: 5,
  bankCreditWorkingDays: "5 to 7",
} as const;

/** The names of the fields that still hold a [placeholder]. Empty means the legal pages are ready to launch. */
export function unfilledLegalFields(values: Record<string, string | number> = legal): string[] {
  return Object.entries(values)
    .filter(([, v]) => typeof v === "string" && v.trim().startsWith("["))
    .map(([k]) => k);
}
