import { describe, expect, it } from "vitest";
import { legal, unfilledLegalFields } from "./legal";

describe("unfilledLegalFields", () => {
  it("lists a value that still starts with a bracket", () => {
    expect(unfilledLegalFields({ a: "[Legal Entity Name]", b: "Acme Pvt Ltd", c: 7 })).toEqual(["a"]);
  });

  it("is empty once every value is filled", () => {
    expect(unfilledLegalFields({ a: "Acme Pvt Ltd", b: "12 Main Road, Pune" })).toEqual([]);
  });

  it("never flags the numbers of the refund rule", () => {
    expect(unfilledLegalFields()).not.toContain("refundDays");
    expect(unfilledLegalFields()).not.toContain("refundMaxWatchedPercent");
  });
});

describe("the refund rule", () => {
  it("is the one the client approved: 7 days, under 20% watched", () => {
    expect(legal.refundDays).toBe(7);
    expect(legal.refundMaxWatchedPercent).toBe(20);
  });
});
