import Link from "next/link";
import { Plus } from "lucide-react";
import { cn } from "@/lib/format";
import type { OfferListFilters, OffersListView, OfferView } from "@/modules/commerce/service";
import { CouponsTabs } from "./coupons-tabs";
import { card, CodeStateBadge, Fact, OfferStateBadge, offerFacts } from "./offer-bits";
import { OfferSearch } from "./offer-search";

// The institution offers list (D105, E15-S5). Server-rendered; the searches are one small client island (the search by
// mobile number is a POST, D107), paging is links. Each offer is a card row (not a wide table) so the page never scrolls
// sideways at 375px.

function listHref({ q, page }: OfferListFilters): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/coupons/offers?${query}` : "/admin/coupons/offers";
}

function OfferCard({ offer }: { offer: OfferView }) {
  const facts = offerFacts(offer);
  return (
    <article data-testid="offer-row" className={cn(card, "flex flex-col gap-4 p-4 sm:p-5")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/admin/coupons/offers/${offer.id}`}
            className="font-bold break-words text-ink underline-offset-4 hover:underline"
          >
            {offer.institutionName}
          </Link>
          <p className="text-sm text-slate-600">
            {facts.discount} · Codes start <span className="font-mono">{offer.codePrefix}-</span>
          </p>
        </div>
        <OfferStateBadge state={offer.state} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Fact label="Works on">{facts.products}</Fact>
        <Fact label="Dates">{facts.dates}</Fact>
        <Fact label="Codes">
          <span data-testid="offer-used">
            Used {offer.codes.used.toLocaleString("en-IN")} of {offer.codes.total.toLocaleString("en-IN")}
          </span>
        </Fact>
      </dl>
    </article>
  );
}

export function OffersView({ view, filters }: { view: OffersListView; filters: OfferListFilters }) {
  const match = view.codeMatch;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <CouponsTabs current="offers" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Institution offers</h1>
          <p className="mt-2 text-slate-600">
            Discounts for one school, college or university, with one single-use code per student.
          </p>
        </div>
        <Link
          href="/admin/coupons/offers/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
        >
          <Plus className="size-4" aria-hidden /> New institution offer
        </Link>
      </div>

      <OfferSearch q={filters.q} />

      {match && (
        <section
          data-testid="code-match"
          aria-label="Code found"
          className={cn(card, "flex flex-col gap-3 p-4 sm:p-5")}
        >
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Code found</p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-mono text-lg font-bold break-all text-ink">{match.code.code}</p>
            <CodeStateBadge state={match.code.state} />
          </div>
          <p className="text-sm text-slate-700">
            Belongs to{" "}
            <Link
              href={`/admin/coupons/offers/${match.offer.id}`}
              className="font-semibold text-brand-700 underline underline-offset-4"
            >
              {match.offer.institutionName}
            </Link>{" "}
            ({offerFacts(match.offer).discount}, batch {match.code.batch}).
          </p>
        </section>
      )}

      <section aria-label="Offers" className="flex flex-col gap-3" data-testid="offers-list">
        {view.offers.length === 0 ? (
          <p className={cn(card, "p-8 text-center text-slate-600")}>
            {filters.q ? "No offers match this search." : "No institution offers yet."}
          </p>
        ) : (
          view.offers.map((offer) => <OfferCard key={offer.id} offer={offer} />)
        )}
      </section>

      {view.pageCount > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {view.page > 1 ? (
            <Link
              href={listHref({ ...filters, page: view.page - 1 })}
              className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-slate-200"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-slate-600">
            Page {view.page} of {view.pageCount}
          </span>
          {view.page < view.pageCount ? (
            <Link
              href={listHref({ ...filters, page: view.page + 1 })}
              className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-slate-200"
            >
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
