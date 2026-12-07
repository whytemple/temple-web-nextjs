// What the Revoke confirm says (T3b). A learner who PAID keeps no refund when an admin revokes: the warning says so.
import type { AccessItem } from "./course-access";

export type RevokeCopy = { title: string; confirmLabel: string; paid: boolean; warning: string | null };

export const PAID_REVOKE_WARNING =
  "This learner paid for this course. Revoke ends their access but does not refund them. To refund, use Razorpay.";

export function revokeCopy(item: Pick<AccessItem, "source">): RevokeCopy {
  return item.source === "purchase"
    ? { title: "Revoke paid access?", confirmLabel: "Revoke paid access", paid: true, warning: PAID_REVOKE_WARNING }
    : { title: "Revoke course access?", confirmLabel: "Revoke access", paid: false, warning: null };
}
