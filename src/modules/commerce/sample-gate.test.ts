import { describe, expect, it } from "vitest";
import { samplesSellable } from "./sample-gate";

describe("samplesSellable", () => {
  it.each([
    ["development", "fake", true],
    ["development", "razorpay", true],
    ["test", "fake", true],
    ["test", "razorpay", true],
    ["production", "fake", true], // the deployed dev site: no real money
    ["production", "razorpay", false], // real production: a demo course must never be sold
  ])("%s with the %s provider -> %s", (nodeEnv, provider, expected) => {
    expect(samplesSellable(nodeEnv, provider)).toBe(expected);
  });
});
