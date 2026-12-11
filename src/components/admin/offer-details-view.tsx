import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { cn, formatPaise } from "@/lib/format";
import { maskLast4 } from "@/lib/phone";
import { lastIstDate } from "@/modules/commerce/offers";
import type { CodeListFilters, CodeStateFilter, OfferDetailsView } from "@/modules/commerce/service";
import { CouponsTabs } from "./coupons-tabs";
import {
  CancelBatchButton,
  CancelCodeButton,
  DownloadCodesCsvButton,
  EndDateForm,
  GenerateMoreForm,
  PauseOfferButton,
} from "./offer-actions";
import { card, CodeStateBadge, Fact, formatWhen, OfferStateBadge, offerFacts } from "./offer-bits";
import { PhoneListImport } from "./phone-list-import";

// One institution offer (D105, E15-S2 and S5): summary, downloads, its batches (plain or from a phone list, D107), the
// phone list upload, changes, usage and its codes. Server-rendered; the actions are small client islands. Cards, not
// wide tables, so nothing scrolls sideways at 375px.

const FILTERS: { value: CodeStateFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unused", label: "Unused" },
  { value: "reserved", label: "Reserved" },
  { value: "used", label: "Used" },
  { value: "cancelled", label: "Cancelled" },
];

function codesHref(offerId: string, { state, page }: CodeListFilters): string {
  const params = new URLSearchParams();
  if (state !== "all") params.set("state", state);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/admin/coupons/offers/${offerId}${query ? `?${query}` : ""}#codes`;
}

function Stat({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className={cn(card, "px-5 py-4")}>
      <p className="text-[13px] font-medium text-slate-600">{label}</p>
      <p data-testid={testId} className="mt-1 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
        {value}
      </p>
    </div>
  );
}

const slipsButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800";

export function OfferDetailsView({ view, filters }: { view: OfferDetailsView; filters: CodeListFilters }) {
  const { offer, stats } = view;
  const facts = offerFacts(offer);
  const n = (value: number) => value.toLocaleString("en-IN");
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <CouponsTabs current="offers" />
      <div>
        <Link
          href="/admin/coupons/offers"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden /> All offers
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight break-words text-ink sm:text-4xl">
            {offer.institutionName}
          </h1>
          <OfferStateBadge state={offer.state} />
        </div>
        <p className="mt-2 text-slate-600">
          {facts.discount} on {facts.products}, {facts.dates}. Each code works once
          {view.batchList.some((b) => b.kind === "list") && "; a code from a list only for its mobile number"}.
        </p>
      </div>

      <section aria-labelledby="downloads" className={cn(card, "flex flex-col gap-4 p-5 sm:p-6")}>
        <h2 id="downloads" className="text-lg font-bold text-ink">
          Codes for the students
        </h2>
        <p className="text-sm text-slate-600">
          Print the slips (or save them as a PDF from the print window) and hand them out. The CSV is for sharing codes
          digitally.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/admin/coupons/offers/${offer.id}/slips`}
            target="_blank"
            data-testid="offer-slips"
            className={slipsButton}
          >
            <Printer className="size-4" aria-hidden /> Download slips (PDF)
          </Link>
          <DownloadCodesCsvButton offerId={offer.id} />
        </div>
        {view.batchList.length > 0 && (
          <ul aria-label="Batches" className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
            {view.batchList.map((b) => (
              <li
                key={b.batch}
                data-testid="offer-batch"
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2"
              >
                <span className="min-w-0 flex-1 text-sm text-slate-700">
                  <strong className="text-ink">Batch {b.batch}</strong> ·{" "}
                  <span data-testid="offer-batch-kind">{b.kind === "list" ? "From a list" : "Plain"}</span> ·{" "}
                  {n(b.total)} {b.total === 1 ? "code" : "codes"} · {n(b.used)} used
                </span>
                <Link
                  href={`/admin/coupons/offers/${offer.id}/slips?batch=${b.batch}`}
                  target="_blank"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline underline-offset-4"
                >
                  Slips
                </Link>
                <CancelBatchButton offerId={offer.id} batch={b.batch} open={b.open} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <PhoneListImport offerId={offer.id} codePrefix={offer.codePrefix} />

      <section aria-label="Usage" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Used" value={`${n(stats.used)} of ${n(offer.codes.total)}`} testId="offer-stat-used" />
        <Stat label="Unused" value={n(stats.unused)} />
        <Stat label="Reserved now" value={n(stats.reserved)} />
        <Stat label="Cancelled" value={n(stats.cancelled)} />
        <Stat label="Discount given" value={formatPaise(stats.totalDiscountPaise)} testId="offer-stat-discount" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="enrolments" className={cn(card, "p-5 sm:p-6")}>
          <h2 id="enrolments" className="text-lg font-bold text-ink">
            Enrolments per course
          </h2>
          {stats.enrolmentsByCourse.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No enrolments yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {stats.enrolmentsByCourse.map((c) => (
                <li key={c.slug} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 break-words text-ink">{c.title}</span>
                  <span className="font-bold text-ink tabular-nums">{n(c.enrolments)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="change" className={cn(card, "flex flex-col gap-5 p-5 sm:p-6")}>
          <h2 id="change" className="text-lg font-bold text-ink">
            Change the offer
          </h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Fact label="Code prefix">
              <span className="font-mono">{offer.codePrefix}-</span>
            </Fact>
            <Fact label="Created">{formatWhen(offer.createdAt)}</Fact>
          </dl>
          <PauseOfferButton offerId={offer.id} paused={offer.paused} />
          <EndDateForm offerId={offer.id} lastDay={lastIstDate(new Date(offer.endsAt))} />
          <GenerateMoreForm offerId={offer.id} />
        </section>
      </div>

      <section id="codes" aria-labelledby="codes-heading" className="flex scroll-mt-6 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="codes-heading" className="text-lg font-bold text-ink">
            Codes <span className="font-medium text-slate-600">({n(view.codesTotal)})</span>
          </h2>
          <nav aria-label="Filter codes" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={codesHref(offer.id, { state: f.value, page: 1 })}
                aria-current={filters.state === f.value ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors",
                  filters.state === f.value
                    ? "bg-brand-700 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200",
                )}
              >
                {f.label}
              </Link>
            ))}
          </nav>
        </div>
        {view.codes.length === 0 ? (
          <p className={cn(card, "p-8 text-center text-slate-600")}>No codes here.</p>
        ) : (
          <ul className={cn(card, "divide-y divide-slate-100")} data-testid="offer-codes">
            {view.codes.map((c) => (
              <li
                key={c.id}
                data-testid="offer-code-row"
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5"
              >
                <span className="min-w-0 flex-1 font-mono text-[15px] font-bold break-all text-ink">{c.code}</span>
                <CodeStateBadge state={c.state} />
                <span className="text-xs text-slate-600">Batch {c.batch}</span>
                {c.phoneLast4 && (
                  <span data-testid="code-mobile" className="font-mono text-xs text-slate-600">
                    <span aria-hidden>{maskLast4(c.phoneLast4)}</span>
                    <span className="sr-only">Mobile ending {c.phoneLast4}</span>
                  </span>
                )}
                {c.usedAt && <span className="text-xs text-slate-600">Used {formatWhen(c.usedAt)}</span>}
                {(c.state === "unused" || c.state === "reserved") && (
                  <CancelCodeButton offerId={offer.id} codeId={c.id} code={c.code} />
                )}
              </li>
            ))}
          </ul>
        )}
        {view.codesPageCount > 1 && (
          <nav aria-label="Code pages" className="flex items-center justify-between gap-3">
            {view.codesPage > 1 ? (
              <Link
                href={codesHref(offer.id, { ...filters, page: view.codesPage - 1 })}
                className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-slate-200"
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-slate-600">
              Page {view.codesPage} of {view.codesPageCount}
            </span>
            {view.codesPage < view.codesPageCount ? (
              <Link
                href={codesHref(offer.id, { ...filters, page: view.codesPage + 1 })}
                className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-slate-200"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
