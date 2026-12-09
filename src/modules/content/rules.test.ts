import { describe, expect, it } from "vitest";
import { cleanMultiLine, cleanOneLine, contactIsEmpty, moveId, validateContact, validateFaq } from "./rules";

describe("cleanOneLine", () => {
  it("trims and collapses inner spaces", () => {
    expect(cleanOneLine("  Is   it free?  ", 5, 200)).toBe("Is it free?");
  });
  it("accepts the bounds and refuses just outside them", () => {
    expect(cleanOneLine("a".repeat(5), 5, 200)).toBe("a".repeat(5));
    expect(cleanOneLine("a".repeat(4), 5, 200)).toBeNull();
    expect(cleanOneLine("a".repeat(200), 5, 200)).toBe("a".repeat(200));
    expect(cleanOneLine("a".repeat(201), 5, 200)).toBeNull();
  });
  it("refuses markup, line breaks and control characters rather than fixing them", () => {
    expect(cleanOneLine("Hello <b>there</b>", 5, 200)).toBeNull();
    expect(cleanOneLine("Hello\nthere", 5, 200)).toBeNull();
    expect(cleanOneLine("Hello\u0000there", 5, 200)).toBeNull();
    expect(cleanOneLine("Hello there", 5, 200)).toBeNull();
  });
  it("counts an emoji as one character", () => {
    expect(cleanOneLine("🙂🙂🙂🙂", 5, 200)).toBeNull();
    expect(cleanOneLine("🙂🙂🙂🙂🙂", 5, 200)).not.toBeNull();
  });
});

describe("cleanMultiLine", () => {
  it("keeps paragraphs, trims, and turns 3+ line breaks into one blank line", () => {
    expect(cleanMultiLine("  One.\r\n\r\n\r\n\r\nTwo.  ", 5, 1500)).toBe("One.\n\nTwo.");
  });
  it("still refuses markup and control characters", () => {
    expect(cleanMultiLine("a <script> b", 5, 1500)).toBeNull();
    expect(cleanMultiLine("hello\u0007world", 5, 1500)).toBeNull();
  });
  it("applies the length bounds", () => {
    expect(cleanMultiLine("a".repeat(1500), 5, 1500)).not.toBeNull();
    expect(cleanMultiLine("a".repeat(1501), 5, 1500)).toBeNull();
    expect(cleanMultiLine("abcd", 5, 1500)).toBeNull();
  });
});

describe("validateFaq", () => {
  it("returns the cleaned question and answer", () => {
    expect(validateFaq({ question: "  How  long?  ", answer: "About 12 minutes." })).toEqual({
      ok: true,
      faq: { question: "How long?", answer: "About 12 minutes." },
    });
  });
  it("names the field that failed, question first", () => {
    expect(validateFaq({ question: "no", answer: "no" })).toEqual({ ok: false, reason: "bad_question" });
    expect(validateFaq({ question: "A fine question?", answer: "<b>" })).toEqual({ ok: false, reason: "bad_answer" });
  });
});

describe("validateContact", () => {
  const empty = { email: null, phone: null, hours: null, note: null };
  it("accepts nothing set and stores empty fields as null", () => {
    expect(validateContact({ email: "  ", phone: "", hours: null, note: " " })).toEqual({ ok: true, contact: empty });
  });
  it("accepts good values", () => {
    const res = validateContact({
      email: " help@example.com ",
      phone: "+91 90000 00000",
      hours: "Mon to Sat, 10am to 6pm",
      note: "We reply in a day.",
    });
    expect(res).toEqual({
      ok: true,
      contact: {
        email: "help@example.com",
        phone: "+91 90000 00000",
        hours: "Mon to Sat, 10am to 6pm",
        note: "We reply in a day.",
      },
    });
  });
  it.each([
    ["email", { ...empty, email: "not-an-email" }, "bad_email"],
    ["email with markup", { ...empty, email: "a<b>@x.com" }, "bad_email"],
    ["phone with letters", { ...empty, phone: "call me" }, "bad_phone"],
    ["phone too short", { ...empty, phone: "12" }, "bad_phone"],
    ["phone too long", { ...empty, phone: "1".repeat(21) }, "bad_phone"],
    ["hours with markup", { ...empty, hours: "<b>9 to 5</b>" }, "bad_hours"],
    ["hours too long", { ...empty, hours: "a".repeat(101) }, "bad_hours"],
    ["note too long", { ...empty, note: "a".repeat(301) }, "bad_note"],
  ])("refuses %s", (_name, input, reason) => {
    expect(validateContact(input)).toEqual({ ok: false, reason });
  });
});

describe("contactIsEmpty", () => {
  it("is true for null and for all-null, false when any field is set", () => {
    expect(contactIsEmpty(null)).toBe(true);
    expect(contactIsEmpty({ email: null, phone: null, hours: null, note: null })).toBe(true);
    expect(contactIsEmpty({ email: null, phone: null, hours: "9 to 5", note: null })).toBe(false);
  });
});

describe("moveId", () => {
  const ids = ["a", "b", "c"];
  it("moves one place up or down", () => {
    expect(moveId(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveId(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });
  it("does nothing at the ends or for an unknown id", () => {
    expect(moveId(ids, "a", "up")).toEqual(ids);
    expect(moveId(ids, "c", "down")).toEqual(ids);
    expect(moveId(ids, "zzz", "up")).toEqual(ids);
  });
  it("returns a new array and leaves the input alone", () => {
    const out = moveId(ids, "b", "up");
    expect(out).not.toBe(ids);
    expect(ids).toEqual(["a", "b", "c"]);
  });
});
