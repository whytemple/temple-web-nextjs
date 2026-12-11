"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/format";
import { createOfferAction } from "@/modules/commerce/actions";
import { istDate, istDayEnd, istDayStart, offerSummary, prefixFromName } from "@/modules/commerce/offers";
import type { CommerceErrorCode, OfferDiscountKind, OfferRuleError, ProductKind } from "@/modules/commerce/types";
import type { ProductOption } from "./coupons-actions";

// "New institution offer" (D105, E15-S4): plain-language fields, a summary before saving, friendly errors. The server
// checks everything again; this form only helps the admin get it right the first time.

const RULE_MESSAGES: Record<OfferRuleError, string> = {
  bad_institution: "Please enter the institution's name (2 to 80 characters).",
  bad_percent: "A percent discount must be between 1 and 99. For 100%, choose Free.",
  bad_fixed: "A ₹ discount must be at least ₹1.",
  bad_products: "Tick at least one course, or choose All courses.",
  bad_dates: "End date must be on or after the start date.",
  ends_in_past: "End date can't be in the past.",
  bad_count: "Number of students must be between 0 and 2,000 (0 = add them from a phone list later).",
  bad_prefix: "The code prefix must be 2 to 6 letters or digits.",
  too_many_codes: "An offer can have up to 10,000 codes.",
  offer_ended: "This offer has ended. Change the end date first.",
};
const CODE_MESSAGES: Partial<Record<CommerceErrorCode, string>> = {
  forbidden: "Only admins can create offers.",
};
const GENERIC = "Could not save the offer. Check the fields and try again.";

const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus aria-invalid:border-danger";
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase";
const card = "rounded-3xl bg-white shadow-soft ring-1 ring-slate-200/80";

const DISCOUNTS: { value: OfferDiscountKind; label: string }[] = [
  { value: "percent", label: "% off" },
  { value: "fixed", label: "₹ off" },
  { value: "free", label: "Free (100%)" },
];

/** What the form can check before the server does: the same rules, in the same words. */
function localError(f: {
  name: string;
  kind: OfferDiscountKind;
  value: string;
  allProducts: boolean;
  picked: string[];
  startsOn: string;
  endsOn: string;
  count: string;
  prefix: string;
}): { field: string; message: string } | null {
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) return { field: "name", message: RULE_MESSAGES.bad_institution };
  const value = Number(f.value);
  if (f.kind === "percent" && (!Number.isInteger(value) || value < 1 || value > 99)) {
    return { field: "value", message: RULE_MESSAGES.bad_percent };
  }
  if (f.kind === "fixed" && (!Number.isInteger(value) || value < 1)) {
    return { field: "value", message: RULE_MESSAGES.bad_fixed };
  }
  if (!f.allProducts && f.picked.length === 0) return { field: "products", message: RULE_MESSAGES.bad_products };
  if (!f.startsOn || !f.endsOn) return { field: "dates", message: "Choose a start date and an end date." };
  if (f.endsOn < f.startsOn) return { field: "dates", message: RULE_MESSAGES.bad_dates };
  if (f.endsOn < istDate(new Date())) return { field: "dates", message: RULE_MESSAGES.ends_in_past };
  const count = Number(f.count);
  if (f.count.trim() === "" || !Number.isInteger(count) || count < 0 || count > 2000)
    return { field: "count", message: RULE_MESSAGES.bad_count };
  if (!/^[A-Z0-9]{2,6}$/.test(f.prefix)) return { field: "prefix", message: RULE_MESSAGES.bad_prefix };
  return null;
}

const FIELD_OF: Record<OfferRuleError, string> = {
  bad_institution: "name",
  bad_percent: "value",
  bad_fixed: "value",
  bad_products: "products",
  bad_dates: "dates",
  ends_in_past: "dates",
  bad_count: "count",
  bad_prefix: "prefix",
  too_many_codes: "count",
  offer_ended: "dates",
};

export function OfferForm({ products }: { products: ProductOption[] }) {
  const router = useRouter();
  const today = istDate(new Date());
  const [name, setName] = useState("");
  const [kind, setKind] = useState<OfferDiscountKind>("percent");
  const [value, setValue] = useState("");
  const [allProducts, setAllProducts] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState("");
  const [count, setCount] = useState("");
  const [prefix, setPrefix] = useState("");
  const [prefixEdited, setPrefixEdited] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [tried, setTried] = useState(false);

  // The prefix follows the name until the admin types their own.
  const shownPrefix = prefixEdited ? prefix : name.trim() ? prefixFromName(name) : "";
  const form = { name, kind, value, allProducts, picked, startsOn, endsOn, count, prefix: shownPrefix };
  const problem = localError(form);

  const summary = useMemo(() => {
    if (problem) return null;
    const chosen = allProducts
      ? null
      : products
          .filter((p) => picked.includes(p.value))
          .map((p) => ({ kind: p.value.split(":")[0] as ProductKind, title: p.label.replace(/ \(bundle\)$/, "") }));
    return offerSummary({
      institutionName: name,
      discount: { kind, value: kind === "fixed" ? Number(value) * 100 : kind === "free" ? 0 : Number(value) },
      products: chosen,
      startsAt: istDayStart(startsOn),
      endsAt: istDayEnd(endsOn),
      count: Number(count),
    });
  }, [problem, allProducts, products, picked, name, kind, value, startsOn, endsOn, count]);

  const shown = error ?? (tried ? problem : null);
  const invalid = (f: string) => (shown?.field === f ? true : undefined);
  const errorFor = (f: string) =>
    shown?.field === f ? (
      <p role="alert" data-testid="offer-form-error" className="mt-1.5 text-sm font-semibold text-danger">
        {shown.message}
      </p>
    ) : null;

  async function submit() {
    setTried(true);
    setError(null);
    if (problem) return;
    setPending(true);
    try {
      const result = await createOfferAction({
        institutionName: name,
        discountKind: kind,
        value: kind === "free" ? 0 : Number(value),
        products: allProducts ? null : picked,
        startsOn,
        endsOn,
        count: Number(count),
        codePrefix: shownPrefix,
      });
      if (result.ok) {
        router.push(`/admin/coupons/offers/${result.offerId}`);
        return;
      }
      const reason = result.reason as OfferRuleError | undefined;
      setError(
        reason && RULE_MESSAGES[reason]
          ? { field: FIELD_OF[reason], message: RULE_MESSAGES[reason] }
          : { field: "form", message: CODE_MESSAGES[result.code] ?? GENERIC },
      );
    } catch {
      setError({ field: "form", message: GENERIC });
    }
    setPending(false);
  }

  return (
    <form
      data-testid="offer-form"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <section className={cn(card, "grid gap-5 p-5 sm:grid-cols-2 sm:p-6")}>
        <label className="sm:col-span-2">
          <span className={labelText}>Institution name</span>
          <input
            name="institutionName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            placeholder="DPS Indore"
            aria-invalid={invalid("name")}
            className={field}
          />
          {errorFor("name")}
        </label>

        <fieldset className="sm:col-span-2">
          <legend className={labelText}>Discount</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {DISCOUNTS.map((d) => (
              <label
                key={d.value}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors",
                  kind === d.value
                    ? "bg-brand-50 text-brand-700 ring-brand-600"
                    : "bg-white text-slate-700 ring-slate-200",
                )}
              >
                <input
                  type="radio"
                  name="discountKind"
                  value={d.value}
                  checked={kind === d.value}
                  onChange={() => setKind(d.value)}
                  className="size-4 accent-brand-600"
                />
                {d.label}
              </label>
            ))}
          </div>
          {kind !== "free" && (
            <div className="mt-3 flex max-w-xs items-center gap-2">
              {kind === "fixed" && <span className="text-base font-bold text-slate-700">₹</span>}
              <input
                name="value"
                type="number"
                inputMode="numeric"
                min={1}
                max={kind === "percent" ? 99 : undefined}
                step={1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-label={kind === "percent" ? "Percent off" : "Rupees off"}
                placeholder={kind === "percent" ? "1–99" : "Amount"}
                aria-invalid={invalid("value")}
                className={field}
              />
              {kind === "percent" && <span className="text-base font-bold text-slate-700">%</span>}
            </div>
          )}
          {kind === "free" && (
            <p className="mt-2 text-sm text-slate-600">Students enrol for free and skip the payment page.</p>
          )}
          {errorFor("value")}
        </fieldset>

        <fieldset className="sm:col-span-2">
          <legend className={labelText}>Courses</legend>
          <div className="flex flex-wrap gap-2">
            {[
              { all: true, label: "All courses and bundles" },
              { all: false, label: "Selected courses" },
            ].map((o) => (
              <label
                key={o.label}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors",
                  allProducts === o.all
                    ? "bg-brand-50 text-brand-700 ring-brand-600"
                    : "bg-white text-slate-700 ring-slate-200",
                )}
              >
                <input
                  type="radio"
                  name="productsMode"
                  checked={allProducts === o.all}
                  onChange={() => setAllProducts(o.all)}
                  className="size-4 accent-brand-600"
                />
                {o.label}
              </label>
            ))}
          </div>
          {!allProducts && (
            <div
              className="mt-3 grid gap-1 rounded-2xl bg-paper p-2 ring-1 ring-slate-200 sm:grid-cols-2"
              aria-invalid={invalid("products")}
            >
              {products.map((p) => (
                <label key={p.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5">
                  <input
                    type="checkbox"
                    value={p.value}
                    checked={picked.includes(p.value)}
                    onChange={(e) =>
                      setPicked((list) => (e.target.checked ? [...list, p.value] : list.filter((v) => v !== p.value)))
                    }
                    className="size-4 shrink-0 accent-brand-600"
                  />
                  <span className="min-w-0 text-sm text-ink">{p.label}</span>
                </label>
              ))}
            </div>
          )}
          {errorFor("products")}
        </fieldset>

        <label>
          <span className={labelText}>Start date (India time)</span>
          <input
            name="startsOn"
            type="date"
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
            aria-invalid={invalid("dates")}
            className={field}
          />
        </label>
        <label>
          <span className={labelText}>End date (last day)</span>
          <input
            name="endsOn"
            type="date"
            value={endsOn}
            min={startsOn || today}
            onChange={(e) => setEndsOn(e.target.value)}
            aria-invalid={invalid("dates")}
            className={field}
          />
        </label>
        <div className="-mt-3 sm:col-span-2">{errorFor("dates")}</div>

        <label>
          <span className={labelText}>Number of students</span>
          <input
            name="count"
            type="number"
            inputMode="numeric"
            min={0}
            max={2000}
            step={1}
            value={count}
            onChange={(e) => setCount(e.target.value)}
            placeholder="0–2,000"
            aria-invalid={invalid("count")}
            className={field}
          />
          <span className="mt-1.5 block text-[13px] text-slate-600">
            One code is made for each student. 0 = add students from a phone list after saving.
          </span>
          {errorFor("count")}
        </label>
        <label>
          <span className={labelText}>Code prefix</span>
          <input
            name="codePrefix"
            value={shownPrefix}
            onChange={(e) => {
              setPrefixEdited(true);
              setPrefix(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 6),
              );
            }}
            maxLength={6}
            autoComplete="off"
            placeholder="DPSIND"
            aria-invalid={invalid("prefix")}
            className={cn(field, "font-mono uppercase")}
          />
          <span className="mt-1.5 block text-[13px] text-slate-600">
            Codes look like <span className="font-mono font-semibold">{shownPrefix || "DPSIND"}-7K2Q9X</span>.
          </span>
          {errorFor("prefix")}
        </label>
      </section>

      <section className={cn(card, "flex flex-col gap-4 p-5 sm:p-6")} aria-live="polite">
        <h2 className="text-lg font-bold text-ink">Summary</h2>
        <p
          data-testid="offer-summary"
          className={cn("text-[15px] leading-relaxed", summary ? "text-ink" : "text-slate-500")}
        >
          {summary ?? "Fill in the fields above to see what the students get."}
        </p>
        {shown?.field === "form" && (
          <p role="alert" data-testid="offer-form-error" className="text-sm font-semibold text-danger">
            {shown.message}
          </p>
        )}
        <div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-brand-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-45 sm:w-auto"
          >
            {pending ? "Creating the codes…" : "Create offer and codes"}
          </button>
        </div>
      </section>
    </form>
  );
}
