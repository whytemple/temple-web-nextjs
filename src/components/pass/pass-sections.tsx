import { Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/misc";
import { passCheckoutHref, passName, passPrices, perMonth, priceToday, rs, yearlySaving } from "@/config/pass";

// Server pieces shared by the Phase 1B Pass screens (P1B boards). Display only: see src/config/pass.ts.

/** Outfit section heading with one brand-coloured accent, as on every V5 section. */
export function PassHeading({
  eyebrow,
  head,
  accent,
  id,
  className,
}: {
  eyebrow: string;
  head: string;
  accent: string;
  id?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <Eyebrow className="mb-2">{eyebrow}</Eyebrow>
      <h2
        id={id}
        className="font-display text-[clamp(28px,3.2vw,42px)] leading-[1.12] font-normal tracking-[-0.9px] text-ink"
      >
        {head} <span className="text-brand-600">{accent}</span>
      </h2>
    </div>
  );
}

/** A tick list (green ticks on light, gold on dark). */
export function TickList({ items, tone = "light" }: { items: readonly string[]; tone?: "light" | "dark" }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((line) => (
        <li
          key={line}
          className={tone === "dark" ? "flex gap-2.5 text-[15px] text-brand-100" : "flex gap-2.5 text-[15px] text-ink"}
        >
          <Check
            className={
              tone === "dark" ? "mt-0.5 size-4.5 flex-none text-sun-500" : "mt-0.5 size-4.5 flex-none text-success"
            }
            aria-hidden
          />
          <span className="leading-snug">{line}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps ("How it works"). */
export function PassSteps({ steps }: { steps: readonly { title: string; body: string }[] }) {
  return (
    <ol className="mt-7 grid gap-4.5 sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
      {steps.map((s, i) => (
        <li key={s.title} className="rounded-[20px] border border-line bg-white p-5.5">
          <span
            aria-hidden
            className="mb-3 inline-grid size-10 place-items-center rounded-full bg-brand-700 font-display text-[19px] font-medium text-sun-500"
          >
            {i + 1}
          </span>
          <p className="font-display text-xl font-medium text-ink">{s.title}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** "Compare plans": Yearly (best value) and Monthly side by side, then what renewals look like. */
export function PlanCompare({ newLearner = true }: { newLearner?: boolean }) {
  const yearly = priceToday("yearly", newLearner);
  return (
    <>
      <div className="mt-8.5 grid max-w-220 gap-5.5 md:grid-cols-2">
        <div className="relative flex flex-col gap-3.5 rounded-[22px] border-[1.5px] border-sun-500 bg-white px-6 py-6.5 shadow-lift">
          <span className="absolute -top-3.25 left-5.5 rounded-full bg-sun-500 px-3 py-1 text-xs font-extrabold tracking-[0.06em] text-brand-900 uppercase">
            Best value
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-xl font-medium text-ink">Yearly</p>
            <span className="rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-bold text-sun-700">
              Save {rs(yearlySaving(newLearner))} a year
            </span>
          </div>
          <p>
            {newLearner && (
              <span className="mr-1.5 font-display text-xl text-muted line-through">{rs(passPrices.yearly)}</span>
            )}
            <span className="font-display text-[44px] leading-none font-medium tracking-[-1.2px] text-ink">
              {rs(yearly)}
            </span>
            <small className="ml-1 text-base text-muted">{newLearner ? "/first year" : "/year"}</small>
          </p>
          <p className="text-sm leading-normal text-muted">
            {newLearner
              ? `New-learner price. Then the regular price, ${rs(passPrices.yearly)} today.`
              : "Billed once a year at the regular price."}
          </p>
          <TickList
            items={[
              `Works out to ${rs(perMonth(yearly))} a month`,
              "One payment, reminder before renewal",
              "Turn off auto-renew anytime",
            ]}
          />
          <ButtonLink href={passCheckoutHref(undefined, "yearly")} className="mt-1.5">
            Choose yearly
          </ButtonLink>
        </div>
        <div className="flex flex-col gap-3.5 rounded-[22px] border-[1.5px] border-line bg-white px-6 py-6.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-xl font-medium text-ink">Monthly</p>
            <span className="rounded-lg bg-mist px-2.5 py-1 text-xs font-bold text-body">Flexible</span>
          </div>
          <p>
            <span className="font-display text-[44px] leading-none font-medium tracking-[-1.2px] text-ink">
              {rs(passPrices.monthly)}
            </span>
            <small className="ml-1 text-base text-muted">/month</small>
          </p>
          <p className="text-sm leading-normal text-muted">
            {rs(passPrices.monthly * 12)} over a year. Charged each month by UPI AutoPay or card.
          </p>
          <TickList
            items={["Same courses as yearly", "Cancel anytime in your account", "Switch to yearly later and save"]}
          />
          <ButtonLink href={passCheckoutHref(undefined, "monthly")} variant="secondary" className="mt-1.5">
            Choose monthly
          </ButtonLink>
        </div>
      </div>

      <div className="mt-7 grid max-w-220 gap-x-10 gap-y-6 rounded-[20px] border border-line bg-white p-6 md:grid-cols-2">
        <div>
          <p className="font-display text-xl font-medium text-ink">What you pay, year by year</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Renewals are automatic, but never a surprise. You always see the amount before you are charged.
          </p>
        </div>
        <RenewalTimeline plan="yearly" newLearner={newLearner} />
      </div>
      <p className="mt-4.5 text-[13px] text-muted">
        All prices in Indian rupees and include GST. A GST invoice is in your account after every payment.
      </p>
    </>
  );
}

/** Today → next renewal → "if the price changes". No fixed renewal promise: renewals use the regular price then. */
export function RenewalTimeline({ plan, newLearner }: { plan: "yearly" | "monthly"; newLearner: boolean }) {
  const yearly = plan === "yearly";
  const today = priceToday(plan, newLearner);
  const rows = [
    {
      head: `Today: ${rs(today)}`,
      body: yearly
        ? newLearner
          ? "Your first 12 months, new-learner price."
          : "12 months of every course."
        : "Your first month.",
      dot: "bg-brand-600 border-brand-600",
    },
    {
      head: yearly ? "In 12 months: regular yearly price" : "Every month after: regular monthly price",
      body: yearly
        ? `${rs(passPrices.yearly)} today. Reminder before it renews.`
        : `${rs(passPrices.monthly)} today. We tell you before each charge.`,
      dot: "bg-white border-brand-600",
    },
    {
      head: "If the regular price changes",
      body: "We tell you at least 30 days before your renewal. Keep renewing, or turn auto-renew off in one tap.",
      dot: "bg-white border-sun-500",
    },
  ];
  return (
    <ol className="flex flex-col">
      {rows.map((r, i) => (
        <li key={r.head} className="relative pb-4.5 pl-7 text-sm leading-normal text-body last:pb-0">
          <span aria-hidden className={`absolute top-1.25 left-1 size-3 rounded-full border-[3px] ${r.dot}`} />
          {i < rows.length - 1 && (
            <span aria-hidden className="absolute top-4.75 bottom-0.5 left-2.25 w-0.5 bg-line-strong" />
          )}
          <b className="block text-[15px] text-ink">{r.head}</b>
          {r.body}
        </li>
      ))}
    </ol>
  );
}

/**
 * The Pass card on My Learning and the profile (P1B-MyLearning board). Only the "no Pass yet" state exists while there
 * is no Pass backend; the active, ending, ended and price-change states arrive with it.
 */
export function PassStatusCard({ className }: { className?: string }) {
  return (
    <div
      className={`flex flex-col gap-2.5 rounded-[22px] bg-brand-700 p-5.5 text-white ${className ?? ""}`}
      data-testid="pass-status-card"
    >
      <div className="flex items-center justify-between gap-2.5">
        <span className="font-trajan text-sm font-bold tracking-[0.16em] text-sun-500 uppercase">{passName}</span>
        <span className="rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-bold text-sun-700">New learner</span>
      </div>
      <p className="mt-1 font-display text-2xl leading-tight font-medium">
        {rs(passPrices.yearlyNewLearner)} for your first year
      </p>
      <p className="text-sm leading-normal text-brand-100">
        Every course, and every new one. Or {rs(passPrices.monthly)} a month.
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
        <ButtonLink href="/pass/checkout" variant="sun" size="sm">
          Get the Pass
        </ButtonLink>
        <ButtonLink href="/pass" variant="ghost" size="sm" className="text-sun-300 hover:text-sun-500">
          See plans
        </ButtonLink>
      </div>
    </div>
  );
}
