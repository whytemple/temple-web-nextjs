import { describe, expect, it } from "vitest";
import { brand } from "@/config/brand";
import type { EmailTemplates } from "./types";
import { escapeHtml, renderEmail } from "./templates";

const ctx = { appUrl: "https://app.example.com" };

const receipt: EmailTemplates["receipt"] = {
  orderId: "11111111-2222-3333-4444-555555555555",
  items: [{ title: "Career Basics", amountPaise: 179900 }],
  totalPaise: 179900,
};

const alert: EmailTemplates["callback_alert"] = {
  leadId: "lead-1",
  reportId: "attempt-1",
  source: "report",
  hasReport: true,
  phone: "+91 98765 43210",
  requestedAt: "2026-12-16T10:00:00.000Z",
  preferredTime: "morning",
  age: "18-21",
  activity: "Drawing",
  topInterests: ["Artistic", "Social"],
};

describe("escapeHtml", () => {
  it("escapes the five HTML special characters", () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
    );
  });
});

describe("receipt email", () => {
  it("has the brand in the subject, the items, the total in rupees, the order and a link to learn", () => {
    const { subject, text, html } = renderEmail("receipt", receipt, ctx);
    expect(subject).toBe(`Your ${brand.name} receipt`);
    for (const body of [text, html]) {
      expect(body).toContain("Career Basics");
      expect(body).toContain("₹1,799");
      expect(body).toContain(receipt.orderId);
      expect(body).toContain("https://app.example.com/my-self");
    }
  });

  it("never turns an admin-written course title into markup", () => {
    const { html } = renderEmail(
      "receipt",
      { ...receipt, items: [{ title: `<img src=x onerror="alert(1)">`, amountPaise: 100 }] },
      ctx,
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("callback alert email", () => {
  it("has the phone, IST time, preferred time, source and the report context, and links to the admin list", () => {
    const { subject, text, html } = renderEmail("callback_alert", alert, ctx);
    expect(subject).toBe(`[${brand.name}] New callback request`);
    expect(subject).not.toContain("98765"); // no personal data in the subject (shown in notifications)
    for (const body of [text, html]) {
      expect(body).toContain("+91 98765 43210");
      expect(body).toContain("2026-12-16 15:30 IST"); // 10:00 UTC
      expect(body).toContain("Morning");
      expect(body).toContain("Report");
      expect(body).toContain("18-21");
      expect(body).toContain("Drawing");
      expect(body).toContain("Artistic, Social");
      expect(body).toContain("https://app.example.com/admin/callbacks");
    }
    expect(html).toContain('href="tel:+919876543210"');
  });

  it("says No report yet for a request from Home before any report, and Any time without a preferred time", () => {
    const { text } = renderEmail(
      "callback_alert",
      {
        ...alert,
        source: "home",
        hasReport: false,
        reportId: null,
        preferredTime: null,
        age: null,
        activity: null,
        topInterests: [],
      },
      ctx,
    );
    expect(text).toContain("From: Home page");
    expect(text).toContain("Report: No report yet");
    expect(text).toContain("Preferred time: Any time");
    expect(text).not.toContain("Top interests");
  });

  it("does not make a tel: link out of something that is not a phone number", () => {
    const { html } = renderEmail("callback_alert", { ...alert, phone: `x" onclick="y` }, ctx);
    expect(html).not.toContain("tel:");
    expect(html).not.toContain(`onclick="y`);
  });
});
