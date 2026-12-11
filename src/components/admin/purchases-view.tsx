import Link from "next/link";
import { ExternalLink, Search } from "lucide-react";
import { cn, formatPaise } from "@/lib/format";
import type { AdminOrderRow, AdminOrdersView, OrderFilters, OrderStatus } from "@/modules/commerce/service";

// The admin purchases list (D104). Server-rendered, no client code: filters are links and a GET form.
// Each order is a card row (not a wide table) so the page never scrolls sideways at 375px.

const card = "rounded-3xl bg-white shadow-soft ring-1 ring-slate-200/80";
const control = "h-11 rounded-full px-5 text-sm font-semibold transition-colors";

const STATUS: Record<OrderStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-success-50 text-success" },
  refunded: { label: "Refunded", className: "bg-sun-100 text-sun-700" },
  failed: { label: "Failed", className: "bg-danger/10 text-danger" },
  created: { label: "Pending", className: "bg-slate-100 text-slate-700" },
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "refunded", label: "Refunded" },
  { value: "failed", label: "Failed" },
  { value: "created", label: "Pending" },
] as const;

/** Keeps the URL short: defaults are left out. */
function purchasesHref({ status, q, page }: OrderFilters): string {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/purchases?${query}` : "/admin/purchases";
}

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={cn(card, "px-5 py-5 sm:px-6")}>
      <p className="text-[13px] font-medium text-slate-600">{label}</p>
      <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums sm:text-3xl">{value}</p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}

function OrderCard({ order }: { order: AdminOrderRow }) {
  const status = STATUS[order.status];
  const partlyRefunded = order.status === "paid" && order.refundedPaise > 0;
  return (
    <article data-testid="purchase-row" className={cn(card, "flex flex-col gap-4 p-4 sm:p-5")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-ink">
            {order.productTitle}
            {order.productKind === "bundle" && (
              <span className="ml-1.5 text-sm font-medium text-slate-600">(bundle)</span>
            )}
          </p>
          <p className={cn("text-sm", order.buyerName ? "text-slate-700" : "text-slate-500")}>
            {order.buyerName || "Name not given"}
          </p>
        </div>
        <span className={cn("inline-block rounded-full px-2.5 py-1 text-xs font-bold", status.className)}>
          {partlyRefunded ? "Paid, part refunded" : status.label}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        <Fact label="Amount">{formatPaise(order.amountPaise)}</Fact>
        <Fact label="Coupon">
          {order.couponCode ? (
            <>
              <span className="font-mono">{order.couponCode}</span>
              <span className="block text-xs font-medium text-slate-600">
                −{formatPaise(order.discountPaise)} off {formatPaise(order.pricePaise)}
              </span>
            </>
          ) : (
            <span className="text-slate-500">None</span>
          )}
        </Fact>
        <Fact label="Institution">
          <span data-testid="purchase-institution">
            {order.institutionName ?? <span className="text-slate-500">—</span>}
          </span>
        </Fact>
        <Fact label={order.paidAt ? "Paid" : "Started"}>{formatWhen(order.paidAt ?? order.createdAt)}</Fact>
        <Fact label="Refunded">
          {order.refundedPaise > 0 ? formatPaise(order.refundedPaise) : <span className="text-slate-500">—</span>}
        </Fact>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <span className="min-w-0 font-mono break-all">{order.paymentRef ?? order.providerRef ?? order.id}</span>
        {order.dashboardUrl && (
          <a
            href={order.dashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-700 ring-1 ring-slate-300 hover:ring-slate-400"
          >
            Open in Razorpay
            <ExternalLink className="size-4" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>
    </article>
  );
}

export function PurchasesView({ view, filters }: { view: AdminOrdersView; filters: OrderFilters }) {
  const filtered = filters.q !== "" || filters.status !== "all";
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Purchases</h1>
        <p className="mt-2 text-slate-600">
          Every checkout, newest first. Fees, settlements and refunds are handled in the Razorpay dashboard.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Net revenue" value={formatPaise(view.stats.netRevenuePaise)} />
        <Stat label="Last 7 days" value={formatPaise(view.stats.netRevenueLast7DaysPaise)} />
        <Stat label="Paid orders" value={String(view.stats.paidOrders)} />
        <Stat label="Refunded" value={formatPaise(view.stats.refundedPaise)} />
      </div>

      <section className={cn(card, "flex flex-col gap-3 p-4")} aria-label="Filters">
        <form action="/admin/purchases" method="get" role="search" className="flex gap-2">
          {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
          <div className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-paper px-4 ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-brand-500">
            <Search className="size-[18px] shrink-0 text-slate-500" aria-hidden />
            <label htmlFor="q" className="sr-only">
              Search by payment id, Razorpay order id or coupon code
            </label>
            <input
              id="q"
              name="q"
              type="search"
              maxLength={64}
              defaultValue={filters.q}
              placeholder="Payment id, order id or coupon"
              className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-slate-500"
            />
          </div>
          <button type="submit" className={cn(control, "bg-brand-700 text-white hover:bg-brand-800")}>
            Search
          </button>
        </form>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={purchasesHref({ q: filters.q, status: f.value, page: 1 })}
              aria-current={filters.status === f.value ? "true" : undefined}
              className={cn(
                control,
                "inline-flex items-center",
                filters.status === f.value
                  ? "bg-brand-700 text-white"
                  : "bg-white text-ink ring-1 ring-slate-300 hover:ring-slate-400",
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Purchases" className="flex flex-col gap-3" data-testid="purchases-list">
        {view.rows.length === 0 ? (
          <div className={cn(card, "px-5 py-14 text-center")}>
            <p className="font-semibold text-ink">
              {filtered ? "No purchases match these filters" : "No purchases yet"}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {filtered ? (
                <Link
                  href="/admin/purchases"
                  className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                >
                  Clear filters
                </Link>
              ) : (
                "Orders appear here when a learner starts a checkout."
              )}
            </p>
          </div>
        ) : (
          view.rows.map((order) => <OrderCard key={order.id} order={order} />)
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <span>
          {view.total} {view.total === 1 ? "order" : "orders"}
          {filtered ? " match" : ""}.
        </span>
        {view.pageCount > 1 && (
          <nav aria-label="Pages" className="flex items-center gap-2">
            {view.page > 1 ? (
              <Link
                href={purchasesHref({ ...filters, page: view.page - 1 })}
                className={cn(control, "inline-flex items-center bg-white text-ink ring-1 ring-slate-300")}
              >
                Previous
              </Link>
            ) : null}
            <span aria-live="polite">
              Page {view.page} of {view.pageCount}
            </span>
            {view.page < view.pageCount ? (
              <Link
                href={purchasesHref({ ...filters, page: view.page + 1 })}
                className={cn(control, "inline-flex items-center bg-white text-ink ring-1 ring-slate-300")}
              >
                Next
              </Link>
            ) : null}
          </nav>
        )}
      </div>
    </div>
  );
}
