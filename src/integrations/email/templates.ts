// The words of our emails (D55). Provider-neutral: every adapter (SES today) renders through here, so switching vendor
// never changes what a learner or the team reads. Pure functions, no env and no clock: the caller passes the app URL.
// Every value from data is HTML-escaped; course titles are admin data and must never become markup.
// Copy is DRAFT until the client approves it (open-questions).
import { brand } from "@/config/brand";
import { dateTimeIst } from "@/lib/csv";
import { formatPaise } from "@/lib/format";
import type { EmailTemplates, TemplateName } from "./types";

export type RenderedEmail = { subject: string; text: string; html: string };
export type RenderContext = {
  /** Absolute base URL for links, e.g. https://example.com (no trailing slash needed). */ appUrl: string;
};

type Renderer<T extends TemplateName> = (data: EmailTemplates[T], ctx: RenderContext) => RenderedEmail;

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

function link(appUrl: string, path: string): string {
  return new URL(path, appUrl).toString();
}

// Brand colours from src/app/globals.css (--color-ink, --color-brand-*, --color-sun-*, --color-paper, --color-line).
// Hex on purpose: email clients ignore CSS variables and our stylesheet, so this is the one place raw hex is allowed.
const C = {
  paper: "#fbf8f5",
  ink: "#111d2e",
  body: "#3e4656",
  muted: "#5a6170",
  line: "#e7e9ee",
  navy: "#0a2645", // brand-900
  blue: "#164a80", // brand-600
  gold: "#d5aa65", // sun-500
  goldSoft: "#f5e7cc", // sun-200
  mist: "#f0f2f6",
} as const;
const SANS = "Manrope,'Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "'Trajan Pro',Cinzel,Georgia,'Times New Roman',serif";

/** Branded page: navy header with the TEMPLE word, gold line, white card on warm paper, small footer. */
function layout(subject: string, preheader: string, bodyHtml: string): string {
  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(subject)}</title></head>`,
    `<body style="margin:0;padding:0;background:${C.paper};font-family:${SANS};font-size:16px;line-height:1.6;color:${C.body}">`,
    // Preview text shown next to the subject in the inbox list.
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.paper}">${escapeHtml(preheader)}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}"><tr><td align="center" style="padding:24px 12px">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${C.line};border-radius:14px;overflow:hidden">`,
    `<tr><td align="center" style="background:${C.navy};padding:28px 24px 26px">`,
    `<div style="font-family:${SERIF};font-size:26px;letter-spacing:8px;color:#ffffff;font-weight:bold;padding-left:8px">${escapeHtml(brand.name)}</div>`,
    "</td></tr>",
    `<tr><td style="background:${C.gold};height:4px;font-size:0;line-height:0">&nbsp;</td></tr>`,
    `<tr><td style="padding:32px 28px 8px">${bodyHtml}</td></tr>`,
    `<tr><td style="padding:16px 28px 28px;border-top:1px solid ${C.line};font-size:12px;color:${C.muted}">`,
    `You are receiving this because of activity on your ${escapeHtml(brand.name)} account.`,
    "</td></tr>",
    "</table></td></tr></table></body></html>",
  ].join("");
}

function headingHtml(text: string): string {
  return `<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;font-weight:600;color:${C.ink}">${escapeHtml(text)}</h1>`;
}

function paragraphHtml(text: string): string {
  return `<p style="margin:0 0 20px;color:${C.body}">${escapeHtml(text)}</p>`;
}

/** A bulletproof button (a table cell with a background works in Outlook too). `href` is already trusted. */
function buttonHtml(label: string, href: string): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 28px"><tr>` +
    `<td align="center" bgcolor="${C.blue}" style="background:${C.blue};border-radius:10px">` +
    `<a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 28px;font-family:${SANS};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${escapeHtml(label)}</a>` +
    "</td></tr></table>"
  );
}

/** Label/value rows as a light card (values already escaped HTML). */
function rowsHtml(rows: [label: string, valueHtml: string][]): string {
  const cells = rows
    .map(
      ([label, valueHtml], i) =>
        `<tr><td style="padding:10px 16px 10px 16px;vertical-align:top;white-space:nowrap;font-size:13px;color:${C.muted};${i ? `border-top:1px solid ${C.line};` : ""}">${escapeHtml(label)}</td>` +
        `<td style="padding:10px 16px 10px 0;vertical-align:top;color:${C.ink};${i ? `border-top:1px solid ${C.line};` : ""}">${valueHtml}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:${C.mist};border-radius:10px;margin:0 0 24px">${cells}</table>`;
}

const receipt: Renderer<"receipt"> = (data, { appUrl }) => {
  const subject = `Your ${brand.name} receipt`;
  const learnUrl = link(appUrl, "/my-self");
  const total = formatPaise(data.totalPaise);

  const text = [
    "Thank you! Your payment was received.",
    "",
    ...data.items.map((item) => `${item.title}: ${formatPaise(item.amountPaise)}`),
    `Total paid: ${total}`,
    `Order reference: ${data.orderId}`,
    "",
    `Start learning: ${learnUrl}`,
    "",
    brand.name,
  ].join("\n");

  const html = layout(
    subject,
    `Payment received: ${total}. Your course is ready.`,
    headingHtml("Thank you! Your payment was received.") +
      paragraphHtml("Your course is now in your account. Here is your receipt.") +
      rowsHtml([
        ...data.items.map((item): [string, string] => [item.title, escapeHtml(formatPaise(item.amountPaise))]),
        ["Total paid", `<strong style="font-size:18px">${escapeHtml(total)}</strong>`],
        ["Order reference", `<span style="font-size:13px;word-break:break-all">${escapeHtml(data.orderId)}</span>`],
      ]) +
      buttonHtml("Start learning", learnUrl),
  );
  return { subject, text, html };
};

const PREFERRED_TIME_LABELS: Record<string, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

/** A tel: link only for something that is plainly a phone number; anything else is shown as text. */
function phoneHtml(phone: string): string {
  const digits = phone.replace(/\s/g, "");
  return /^\+?\d{6,15}$/.test(digits)
    ? `<a href="tel:${escapeHtml(digits)}">${escapeHtml(phone)}</a>`
    : escapeHtml(phone);
}

// D73: carries the phone (the team has to dial it) and NEVER the learner's name.
const callbackAlert: Renderer<"callback_alert"> = (data, { appUrl }) => {
  const subject = `[${brand.name}] New callback request`;
  const listUrl = link(appUrl, "/admin/callbacks");
  const rows: [string, string][] = [
    ["Phone", data.phone],
    [
      "Preferred time",
      data.preferredTime ? (PREFERRED_TIME_LABELS[data.preferredTime] ?? data.preferredTime) : "Any time",
    ],
    ["Requested", `${dateTimeIst(new Date(data.requestedAt))} IST`],
    ["From", data.source === "home" ? "Home page" : "Report"],
  ];
  if (data.hasReport) {
    rows.push(["Age", data.age ?? "Not given"]);
    rows.push(["Loses track of time doing", data.activity ?? "Not given"]);
    rows.push(["Top interests", data.topInterests.length ? data.topInterests.join(", ") : "Not given"]);
  } else {
    rows.push(["Report", "No report yet"]);
  }

  const text = [
    "A learner asked for a callback.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `See all requests: ${listUrl}`,
    `Lead reference: ${data.leadId}`,
  ].join("\n");

  const html = layout(
    subject,
    "A learner is waiting for a call.", // no phone here: the inbox list shows this line
    headingHtml("New callback request") +
      paragraphHtml("A learner asked for a callback. Please call them back.") +
      rowsHtml(
        rows.map(([label, value]): [string, string] => [
          label,
          label === "Phone" ? `<strong>${phoneHtml(value)}</strong>` : escapeHtml(value),
        ]),
      ) +
      buttonHtml("See all requests", listUrl) +
      `<p style="margin:0 0 16px;font-size:12px;color:${C.muted}">Lead reference: ${escapeHtml(data.leadId)}</p>`,
  );
  return { subject, text, html };
};

const renderers: { [K in TemplateName]: Renderer<K> } = { receipt, callback_alert: callbackAlert };

export function renderEmail<T extends TemplateName>(
  template: T,
  data: EmailTemplates[T],
  ctx: RenderContext,
): RenderedEmail {
  return (renderers[template] as Renderer<T>)(data, ctx);
}
