"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { OfferBarStrip } from "@/components/site/offer-bar-strip";
import { cn } from "@/lib/format";
import { saveOfferBarAction } from "@/modules/commerce/actions";
import { barLastDay, barTextLength, cleanBarText } from "@/modules/commerce/offer-bar";
import {
  OFFER_BAR_TEXT_MAX,
  type CommerceErrorCode,
  type CouponOption,
  type OfferBarRuleError,
  type OfferBarSettings,
} from "@/modules/commerce/types";

// "Top bar" (D108): the admin picks the coupon the strip above every page advertises and writes its two texts, with a
// live preview at phone width. The server checks everything again; this form only helps the admin get it right.

type Field = "lead" | "highlight" | "coupon" | "form";

const RULE_MESSAGES: Record<OfferBarRuleError, { field: Field; message: string }> = {
  bad_lead: { field: "lead", message: "Lead text: 2 to 40 characters on one line, with no < or >." },
  bad_highlight: { field: "highlight", message: "Highlight: 2 to 40 characters on one line, with no < or >." },
  coupon_required: { field: "coupon", message: "Pick a coupon, or switch the bar off." },
  coupon_unavailable: { field: "coupon", message: "Pick an active coupon, or switch the bar off." },
};
const CODE_MESSAGES: Partial<Record<CommerceErrorCode, string>> = {
  forbidden: "Only admins can change the top bar.",
};
const GENERIC = "Could not save the top bar. Try again.";

const WARN_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus aria-invalid:border-danger";
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase";
const card = "rounded-3xl bg-white shadow-soft ring-1 ring-slate-200/80";
const note = "rounded-2xl bg-sun-100 px-4 py-3 text-sm font-medium text-sun-700 ring-1 ring-sun-300";

const collapse = (text: string) => text.trim().replace(/\s+/g, " ");

function couponLabel(c: CouponOption, now: Date): string {
  const parts = [
    c.code,
    c.discountLabel,
    c.productTitle ?? "all courses",
    `ends ${barLastDay(new Date(c.endsAt), now)}`,
  ];
  if (c.oncePerLearner) parts.push("once per person");
  return parts.join(" · ") + (c.usable ? "" : " (ended or off)");
}

export function OfferBarForm({ bar, coupons }: { bar: OfferBarSettings | null; coupons: CouponOption[] }) {
  const router = useRouter();
  const ids = useId();
  const now = new Date();
  const [enabled, setEnabled] = useState(bar?.enabled ?? false);
  const [couponId, setCouponId] = useState(bar?.couponId ?? "");
  const [lead, setLead] = useState(bar?.leadText ?? "");
  const [highlight, setHighlight] = useState(bar?.highlight ?? "");
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState<{ field: Field; message: string } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const selected = coupons.find((c) => c.id === couponId) ?? null;
  const hasLiveCoupon = coupons.some((c) => c.usable);

  // The same rules as the server (offer-bar.ts validateOfferBar), in the same order.
  const localErrors: Partial<Record<Field, string>> = {};
  if (!cleanBarText(lead)) localErrors.lead = RULE_MESSAGES.bad_lead.message;
  if (!cleanBarText(highlight)) localErrors.highlight = RULE_MESSAGES.bad_highlight.message;
  if (enabled && !selected) localErrors.coupon = RULE_MESSAGES.coupon_required.message;
  else if (enabled && selected && !selected.usable) localErrors.coupon = RULE_MESSAGES.coupon_unavailable.message;

  const errorOf = (f: Field) =>
    serverError?.field === f ? serverError.message : touched[f] ? (localErrors[f] ?? null) : null;

  const endsSoon =
    selected?.usable && new Date(selected.endsAt).getTime() - now.getTime() < WARN_DAYS * DAY_MS
      ? barLastDay(new Date(selected.endsAt), now)
      : null;

  function change(f: Field) {
    setSaved(null);
    if (serverError?.field === f || serverError?.field === "form") setServerError(null);
  }

  async function submit() {
    setTouched({ lead: true, highlight: true, coupon: true });
    setServerError(null);
    setSaved(null);
    if (Object.keys(localErrors).length > 0) return;
    setPending(true);
    try {
      const result = await saveOfferBarAction({ enabled, couponId: couponId || null, leadText: lead, highlight });
      if (result.ok) {
        setLead(result.bar.leadText);
        setHighlight(result.bar.highlight);
        setSaved(result.bar.enabled ? "Saved. The bar is live." : "Saved. The bar is off.");
        router.refresh();
      } else {
        const rule = result.reason && RULE_MESSAGES[result.reason as OfferBarRuleError];
        setServerError(rule ?? { field: "form", message: CODE_MESSAGES[result.code] ?? GENERIC });
      }
    } catch {
      setServerError({ field: "form", message: GENERIC });
    } finally {
      setPending(false);
    }
  }

  const error = (f: Field) => {
    const message = errorOf(f);
    return message ? (
      <p
        id={`${ids}-${f}-error`}
        role="alert"
        data-testid="offer-bar-error"
        className="mt-1.5 text-sm font-semibold text-danger"
      >
        {message}
      </p>
    ) : null;
  };

  const textField = (
    f: "lead" | "highlight",
    label: string,
    value: string,
    setValue: (v: string) => void,
    placeholder: string,
  ) => {
    const count = barTextLength(value);
    return (
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${ids}-${f}`} className={labelText}>
            {label}
          </label>
          <span
            className={cn(
              "text-xs font-semibold tabular-nums",
              count > OFFER_BAR_TEXT_MAX ? "text-danger" : "text-slate-500",
            )}
            data-testid={`offer-bar-${f}-count`}
          >
            {count}/{OFFER_BAR_TEXT_MAX}
          </span>
        </div>
        <input
          id={`${ids}-${f}`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            change(f);
          }}
          onBlur={() => setTouched((t) => ({ ...t, [f]: true }))}
          maxLength={100}
          autoComplete="off"
          placeholder={placeholder}
          aria-invalid={errorOf(f) ? true : undefined}
          aria-describedby={errorOf(f) ? `${ids}-${f}-error` : undefined}
          data-testid={`offer-bar-${f}`}
          className={field}
        />
        {error(f)}
      </div>
    );
  };

  return (
    <form
      data-testid="offer-bar-form"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <section className={cn(card, "flex flex-col gap-5 p-5 sm:p-6")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p id={`${ids}-switch`} className="text-base font-bold text-ink">
              Show the bar
            </p>
            <p className="text-sm text-slate-600">Off keeps your text and coupon for later.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby={`${ids}-switch`}
            data-testid="offer-bar-enabled"
            onClick={() => {
              setEnabled(!enabled);
              change("coupon");
            }}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold ring-1 transition-colors",
              enabled ? "bg-success-50 text-success ring-success/30" : "bg-slate-100 text-slate-700 ring-slate-200",
            )}
          >
            <span aria-hidden className={cn("size-2 rounded-full", enabled ? "bg-success" : "bg-slate-400")} />
            {enabled ? "On" : "Off"}
          </button>
        </div>

        <div>
          <label htmlFor={`${ids}-coupon`} className={labelText}>
            Coupon
          </label>
          <select
            id={`${ids}-coupon`}
            value={couponId}
            onChange={(e) => {
              setCouponId(e.target.value);
              setTouched((t) => ({ ...t, coupon: true }));
              change("coupon");
            }}
            aria-invalid={errorOf("coupon") ? true : undefined}
            aria-describedby={errorOf("coupon") ? `${ids}-coupon-error` : undefined}
            data-testid="offer-bar-coupon"
            className={field}
          >
            <option value="">Pick a coupon</option>
            {coupons.map((c) => (
              <option key={c.id} value={c.id}>
                {couponLabel(c, now)}
              </option>
            ))}
          </select>
          {error("coupon")}
          {!hasLiveCoupon && (
            <p className="mt-1.5 text-sm text-slate-600">
              No active coupons.{" "}
              <Link href="/admin/coupons" className="font-semibold text-brand-600 underline hover:text-brand-800">
                Create one on the Coupons tab
              </Link>{" "}
              first.
            </p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {textField("lead", "Lead text", lead, setLead, "New Year offer:")}
          {textField("highlight", "Highlight", highlight, setHighlight, "25% off every course")}
        </div>

        {selected && !selected.usable && (
          <p role="status" className={note} data-testid="offer-bar-warning">
            This coupon is switched off, has ended or is used up, so the bar is hidden. Pick another coupon.
          </p>
        )}
        {selected?.usable && selected.productTitle && (
          <p role="status" className={note} data-testid="offer-bar-warning">
            Write the text to match: it only works on {selected.productTitle}.
          </p>
        )}
        {endsSoon && (
          <p role="status" className={note} data-testid="offer-bar-warning">
            This coupon ends after {endsSoon}. The bar hides itself then.
          </p>
        )}
      </section>

      <section className={cn(card, "flex flex-col gap-3 p-5 sm:p-6")} aria-labelledby={`${ids}-preview`}>
        <h2 id={`${ids}-preview`} className="text-lg font-bold text-ink">
          Preview on a phone
        </h2>
        <div
          className="mx-auto w-[375px] max-w-full overflow-hidden rounded-2xl ring-1 ring-slate-200"
          data-testid="offer-bar-preview"
        >
          <OfferBarStrip
            leadText={collapse(lead) || "Your lead text"}
            highlight={collapse(highlight) || "your highlight"}
            code={selected?.code ?? "CODE"}
            lastDay={selected ? barLastDay(new Date(selected.endsAt), now) : "…"}
          />
          <div className="h-12 bg-paper" aria-hidden />
        </div>
        {!enabled && <p className="text-center text-sm text-slate-600">The bar is off: learners don&apos;t see it.</p>}
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={pending}
          data-testid="offer-bar-save"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-45"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {(saved || serverError?.field === "form") && (
          <p
            role={saved ? "status" : "alert"}
            data-testid="offer-bar-message"
            className={cn("text-sm font-semibold", saved ? "text-success" : "text-danger")}
          >
            {saved ?? serverError?.message}
          </p>
        )}
      </div>
    </form>
  );
}
