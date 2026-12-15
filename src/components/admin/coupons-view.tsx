import { cn, formatPaise } from "@/lib/format";
import type { CouponView } from "@/modules/commerce/service";
import { CouponActiveToggle, CreateCouponForm, EditCouponButton, type ProductOption } from "./coupons-actions";
import { CouponsTabs } from "./coupons-tabs";

// The admin coupons page (D84, D99). Server-rendered; the create form and the on/off switch are the only client bits.
// Each coupon is a card row (not a wide table) so the page never scrolls sideways at 375px.

const card = "rounded-3xl bg-white shadow-soft ring-1 ring-slate-200/80";

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

/** The last day the coupon works: it expires at midnight after it (India time). */
const lastDay = (endsAt: string) => formatDay(new Date(new Date(endsAt).getTime() - 1).toISOString());

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">{label}</dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

export function CouponsView({
  coupons,
  products,
  barCouponId,
  now,
}: {
  coupons: CouponView[];
  products: ProductOption[];
  /** The coupon the offer bar features while it is on (D108), or null. */
  barCouponId: string | null;
  now: Date;
}) {
  const productLabel = new Map(products.map((p) => [p.value, p.label]));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <CouponsTabs current="coupons" />
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Coupons</h1>
        <p className="mt-2 text-slate-600">
          Codes learners type at checkout. One code per order; it is checked again when they pay.
        </p>
      </div>

      <section className={cn(card, "p-5 sm:p-6")} aria-labelledby="new-coupon">
        <h2 id="new-coupon" className="mb-4 text-lg font-bold text-ink">
          New coupon
        </h2>
        <CreateCouponForm products={products} />
      </section>

      <section aria-label="Coupons" className="flex flex-col gap-3" data-testid="coupons-list">
        {coupons.length === 0 ? (
          <p className={cn(card, "p-8 text-center text-slate-600")}>No coupons yet.</p>
        ) : (
          coupons.map((c) => {
            const expired = new Date(c.endsAt).getTime() <= now.getTime();
            const product = c.productKind ? `${c.productKind}:${c.productSlug}` : "";
            const inBar = c.id === barCouponId;
            return (
              <article
                key={c.id}
                data-testid="coupon-row"
                className={cn(card, "flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5")}
              >
                <div className="min-w-0 sm:w-44">
                  <p className="font-mono text-base font-bold break-all text-ink">{c.code}</p>
                  <p className="text-sm text-slate-600">
                    {c.kind === "percent" ? `${c.value}% off` : `${formatPaise(c.value)} off`}
                  </p>
                  {inBar && (
                    <span
                      data-testid="coupon-in-bar"
                      className="mt-1.5 inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200"
                    >
                      In top bar
                    </span>
                  )}
                </div>
                <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  <Fact label="Works on">{product ? (productLabel.get(product) ?? product) : "Any"}</Fact>
                  <Fact label="Last day">
                    {lastDay(c.endsAt)}
                    {expired && <span className="ml-1.5 text-xs font-bold text-danger">Expired</span>}
                  </Fact>
                  <Fact label="Used">
                    {c.usedCount}
                    {c.maxUses != null ? ` of ${c.maxUses}` : ""}
                    {c.oncePerLearner && (
                      <span className="block text-xs font-bold text-brand-700" data-testid="coupon-once">
                        Once per person
                      </span>
                    )}
                  </Fact>
                </dl>
                <div className="flex flex-wrap items-center gap-2">
                  <CouponActiveToggle couponId={c.id} active={c.active} code={c.code} inBar={inBar} />
                  <EditCouponButton coupon={c} products={products} expired={expired} />
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
