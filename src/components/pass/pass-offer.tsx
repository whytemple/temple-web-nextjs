"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import {
  newLearnerSaving,
  passCheckoutHref,
  passName,
  passPrices,
  perDay,
  priceToday,
  rs,
  yearlySaving,
  type PassPlan,
} from "@/config/pass";
import { cn } from "@/lib/format";

/**
 * The Pass offer (P1B Pass page hero and the home page band): a Yearly / Monthly switch and the gold-edged "ticket"
 * with the price and the button to the Pass checkout. `intro` is the server-rendered text beside it; the switch sits
 * under it.
 *
 * `newLearner`: there is no Pass history yet (no backend), so every visitor counts as new and sees ₹699 for the first
 * year. `tone`: "light" on the paper hero of /pass, "dark" inside a navy band.
 */
export function PassOffer({
  intro,
  after,
  includes,
  tone,
  newLearner = true,
}: {
  intro: ReactNode;
  /** Shown under the Yearly / Monthly switch (the home page puts the free-guide link here). */
  after?: ReactNode;
  /** Lines listed on the ticket under the price (the /pass page lists them; the home band does not). */
  includes?: string[];
  tone: "light" | "dark";
  newLearner?: boolean;
}) {
  const [plan, setPlan] = useState<PassPlan>("yearly");
  const yearly = plan === "yearly";
  const price = priceToday(plan, newLearner);
  const saving = newLearnerSaving(plan, newLearner);
  const dark = tone === "dark";
  const labelId = useId();

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,440px)] lg:gap-14">
      <div>
        {intro}
        <div className="mt-7 flex flex-col items-start gap-2.5">
          <span id={labelId} className={cn("text-[13px] font-bold", dark ? "text-brand-200" : "text-body")}>
            How would you like to pay?
          </span>
          <div
            role="group"
            aria-labelledby={labelId}
            className={cn("inline-flex flex-wrap gap-1 rounded-full p-1", dark ? "bg-brand-900" : "bg-mist")}
          >
            {(["yearly", "monthly"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={plan === p}
                onClick={() => setPlan(p)}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4.5 text-[15px] font-bold transition-colors",
                  plan === p ? "bg-white text-brand-700 shadow-soft" : dark ? "text-brand-200" : "text-body",
                )}
              >
                {p === "yearly" ? "Yearly" : "Monthly"}
                {p === "yearly" && (
                  <span className="rounded-full bg-sun-500 px-2 py-0.5 text-xs font-extrabold text-brand-900">
                    Save {rs(yearlySaving(newLearner))}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        {after}
      </div>

      <div>
        <div
          className={cn(
            "relative rounded-[26px] border border-sun-500/45 px-5 pt-5.5 pb-6 text-white shadow-glow sm:px-7 sm:pt-7",
            dark ? "bg-brand-900" : "bg-brand-700",
          )}
          data-testid="pass-ticket"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-trajan text-[15px] font-bold tracking-[0.16em] text-sun-500 uppercase">
              {passName}
            </span>
            <span className="rounded-lg bg-brand-900 px-2.5 py-1 text-xs font-bold text-sun-300">
              {yearly ? "Yearly" : "Monthly"}
            </span>
          </div>
          <div className="mt-5.5 flex items-center justify-between gap-4">
            <div>
              {saving > 0 && (
                <p className="mb-1 font-display text-[26px] text-brand-300 line-through decoration-sun-500 decoration-2">
                  {rs(passPrices.yearly)}
                </p>
              )}
              <p
                className="font-display text-[58px] leading-[0.95] font-medium tracking-[-2.5px] sm:text-[72px]"
                data-testid="pass-price"
              >
                {rs(price)}
                {/* Under the price on a phone: beside it, "/first year" broke after "/first" next to the stamp. */}
                <small className="mt-1.5 block text-xl font-medium tracking-normal whitespace-nowrap text-brand-200 sm:mt-0 sm:ml-1.5 sm:inline">
                  {yearly ? (newLearner ? "/first year" : "/year") : "/month"}
                </small>
              </p>
            </div>
            {saving > 0 && (
              <div
                aria-hidden
                className="grid size-26 flex-none -rotate-12 place-items-center rounded-full border-2 border-dashed border-sun-500 text-center text-[11px] leading-tight font-extrabold tracking-[0.08em] text-sun-500 uppercase"
              >
                <span>
                  New learner
                  <b className="block font-display text-2xl tracking-[-0.5px] text-white normal-case">−{rs(saving)}</b>
                  First year
                </span>
              </div>
            )}
          </div>
          <p className="mt-4">
            <span className="inline-flex items-center rounded-2xl bg-sun-500/15 px-3 py-1.5 text-sm font-bold text-sun-300 sm:rounded-full">
              {yearly
                ? newLearner
                  ? `That’s ${rs(perDay(price))} a day. Less than a cup of chai.`
                  : `That’s ${rs(perDay(price))} a day, for every course.`
                : "Start small. Cancel anytime."}
            </span>
          </p>

          {/* The perforation: a dashed line with a half-circle notch cut into each edge. */}
          <div
            aria-hidden
            className={cn(
              "relative -mx-5 my-5.5 border-t-2 border-dashed border-sun-500/50 sm:-mx-7",
              "before:absolute before:-top-3.75 before:-left-3.75 before:size-7 before:rounded-full",
              "after:absolute after:-top-3.75 after:-right-3.75 after:size-7 after:rounded-full",
              dark ? "before:bg-brand-700 after:bg-brand-700" : "before:bg-paper after:bg-paper",
            )}
          />

          {includes && includes.length > 0 && (
            <ul className="mb-5.5 flex flex-col gap-2.5">
              {includes.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-[15px] leading-snug text-brand-100">
                  <Check className="mt-0.5 size-4.5 flex-none text-sun-500" aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
          )}

          <ButtonLink
            href={passCheckoutHref(undefined, plan)}
            variant="sun"
            size="lg"
            className="w-full whitespace-normal"
          >
            {yearly ? `Get the Pass for ${rs(price)}` : `Start monthly for ${rs(price)}`}
            <ArrowRight className="size-4.5" aria-hidden />
          </ButtonLink>
          <p className="mt-3.5 text-[13px] leading-normal text-brand-200">
            {yearly
              ? newLearner
                ? `New-learner price for your first year. Then it renews at the regular yearly price (${rs(passPrices.yearly)} today) unless you turn off auto-renew. Includes GST.`
                : `Renews yearly at the regular price (${rs(passPrices.yearly)} today) unless you turn off auto-renew. Includes GST.`
              : `Renews monthly at the regular price (${rs(passPrices.monthly)} today) by UPI AutoPay or card. Cancel anytime. Includes GST.`}
          </p>
        </div>
      </div>
    </div>
  );
}
