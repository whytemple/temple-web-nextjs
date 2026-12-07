import { describe, expect, it } from "vitest";
import { PAID_REVOKE_WARNING, revokeCopy } from "./revoke-copy";

describe("revokeCopy", () => {
  it("warns that revoking a purchase does not refund", () => {
    expect(revokeCopy({ source: "purchase" })).toMatchObject({ paid: true, warning: PAID_REVOKE_WARNING });
    expect(PAID_REVOKE_WARNING).toContain("does not refund");
    expect(PAID_REVOKE_WARNING).toContain("Razorpay");
  });
  it("keeps the normal confirm for manual access", () => {
    expect(revokeCopy({ source: "manual" })).toEqual({
      title: "Revoke course access?",
      confirmLabel: "Revoke access",
      paid: false,
      warning: null,
    });
  });
});
