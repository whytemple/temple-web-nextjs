"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, Info, Lock, ShieldCheck } from "lucide-react";
import { RenewalTimeline } from "@/components/pass/pass-sections";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  gstInside,
  newLearnerSaving,
  passCheckoutHref,
  passName,
  passPrices,
  priceToday,
  rs,
  yearlySaving,
  type PassPlan,
} from "@/config/pass";
import { cn } from "@/lib/format";

type Step = "plan" | "login" | "review";

/**
 * Pass checkout (P1B-Checkout board): plan → log in → review and pay. DISPLAY ONLY: there is no Pass backend, so the
 * Pay button is disabled with a note and nothing is charged. Logging in uses the normal /login page and comes back here
 * with the same plan and course (a same-site path; the login page checks `next` again).
 * Board parts not built (they need the Pass backend): GST state and invoice email, invite code, coupon, the Razorpay
 * window and the paid / failed / pending screens.
 */
export function PassCheckout({
  initialPlan,
  course,
  phoneMasked,
  newLearner = true,
}: {
  initialPlan: PassPlan;
  /** The course the learner tapped Enroll on, if any (slug and title from the catalogue, not from the URL text). */
  course: { slug: string; title: string } | null;
  /** Logged in: the masked number. Null: not logged in. */
  phoneMasked: string | null;
  newLearner?: boolean;
}) {
  const [plan, setPlan] = useState<PassPlan>(initialPlan);
  const loggedIn = phoneMasked !== null;
  // A learner who comes back from logging in lands on the review step.
  const [step, setStep] = useState<Step>(loggedIn ? "review" : "plan");
  const yearly = plan === "yearly";
  const total = priceToday(plan, newLearner);
  const saving = newLearnerSaving(plan, newLearner);
  const loginHref = `/login?next=${encodeURIComponent(passCheckoutHref(course?.slug, plan))}`;
  const stepIndex = step === "plan" ? 0 : step === "login" ? 1 : 2;

  return (
    <div className="mx-auto grid max-w-295 items-start gap-7 px-4.5 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <ol
          aria-label="Checkout steps"
          className="mb-5.5 flex flex-wrap items-center gap-2 text-sm font-bold text-muted"
        >
          {["Plan", "Log in", "Pay"].map((label, i) => (
            <li key={label} aria-current={i === stepIndex ? "step" : undefined} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-full text-[13px]",
                  i < stepIndex ? "bg-success text-white" : i === stepIndex ? "bg-brand-600 text-white" : "bg-line",
                )}
              >
                {i < stepIndex ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span className={i === stepIndex ? "text-ink" : undefined}>{label}</span>
              {i < 2 && <span aria-hidden className="ml-1.5 h-0.5 w-8 bg-line" />}
            </li>
          ))}
        </ol>

        {course && (
          <p className="mb-4.5 flex items-start gap-2.5 rounded-[14px] bg-sun-100 px-3.5 py-3 text-sm leading-normal text-sun-700">
            <BookOpen className="mt-0.5 size-4 flex-none" aria-hidden />
            <span>
              You&apos;re getting the Pass to enroll in <b>{course.title}</b>. We&apos;ll enroll you as soon as payment
              is done.
            </span>
          </p>
        )}

        {step === "plan" && (
          <div className="rounded-[22px] border border-line bg-white p-5 sm:p-6.5">
            <h1 className="font-display text-3xl font-normal tracking-[-0.6px] text-ink">Choose your plan</h1>
            <p className="mt-1.5 mb-5 text-muted">Both plans open every course. You can switch later.</p>
            <div role="radiogroup" aria-label="Plan" className="flex flex-col gap-3">
              <PlanOption
                selected={yearly}
                onSelect={() => setPlan("yearly")}
                title="Yearly"
                badge={`Best value · save ${rs(yearlySaving(newLearner))}`}
                body={
                  newLearner
                    ? `New-learner price for your first year, then the regular yearly price (${rs(passPrices.yearly)} today).`
                    : `Billed once a year. Works out to ${rs(Math.round(passPrices.yearly / 12))} a month.`
                }
                was={newLearner ? rs(passPrices.yearly) : undefined}
                price={rs(priceToday("yearly", newLearner))}
              />
              <PlanOption
                selected={!yearly}
                onSelect={() => setPlan("monthly")}
                title="Monthly"
                body={`${rs(passPrices.monthly)} every month by UPI AutoPay or card. Cancel anytime.`}
                price={rs(passPrices.monthly)}
              />
            </div>
            <Button
              size="lg"
              className="mt-5.5 w-full"
              onClick={() => setStep(loggedIn ? "review" : "login")}
              data-testid="pass-continue"
            >
              Continue <ArrowRight className="size-4.5" aria-hidden />
            </Button>
          </div>
        )}

        {step === "login" && (
          <div className="rounded-[22px] border border-line bg-white p-5 sm:p-6.5">
            <h1 className="font-display text-3xl font-normal tracking-[-0.6px] text-ink">Log in with your mobile</h1>
            <p className="mt-1.5 mb-5 text-muted">
              Your Pass is linked to this number. Use it to log in on any phone or laptop.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href={loginHref} size="lg">
                Log in with a one-time code
              </ButtonLink>
              <Button variant="ghost" onClick={() => setStep("plan")}>
                <ArrowLeft className="size-4.5" aria-hidden /> Back
              </Button>
            </div>
          </div>
        )}

        {step === "review" && (
          <div className="rounded-[22px] border border-line bg-white p-5 sm:p-6.5">
            <h1 className="font-display text-3xl font-normal tracking-[-0.6px] text-ink">Review and pay</h1>
            {phoneMasked && (
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                <CheckCircle2 className="size-4.5 text-success" aria-hidden /> Logged in as {phoneMasked}
              </p>
            )}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3.5">
              <span>
                <b className="block text-ink">
                  {passName} · {yearly ? "Yearly" : "Monthly"}
                </b>
                <span className="text-sm text-muted">Every course, plus new ones</span>
              </span>
              <Button variant="ghost" size="sm" onClick={() => setStep("plan")}>
                Change plan
              </Button>
            </div>
            <p className="mt-5 flex items-start gap-2.5 rounded-[14px] bg-brand-50 px-3.5 py-3 text-sm leading-normal text-brand-700">
              <Info className="mt-0.5 size-4.5 flex-none" aria-hidden />
              <span>
                {yearly
                  ? newLearner
                    ? `You pay ${rs(total)} now for 12 months. Then the Pass renews at the regular yearly price, ${rs(passPrices.yearly)} today. Your bank or UPI app asks you to approve AutoPay once; turn it off anytime in your account.`
                    : `You pay ${rs(total)} now for 12 months. It renews at the regular price unless you turn off auto-renew.`
                  : `You set up UPI AutoPay or card payments for ${rs(passPrices.monthly)} a month. Cancel anytime; your access runs to the end of the month you paid for.`}
              </span>
            </p>
            <Button
              size="lg"
              className="mt-4.5 w-full"
              disabled
              aria-describedby="pass-pay-note"
              data-testid="pass-pay"
            >
              <Lock className="size-4.5" aria-hidden /> Pay {rs(total)} securely
            </Button>
            <p
              id="pass-pay-note"
              className="mt-3 rounded-[14px] bg-sun-100 px-3.5 py-3 text-center text-sm font-semibold text-sun-700"
              data-testid="pass-pay-note"
            >
              {passName} payments open soon. Nothing is charged on this page yet.
            </p>
            <p className="mt-3 text-center text-xs leading-relaxed text-muted">
              By paying you agree to the{" "}
              <Link href="/terms" className="underline underline-offset-2">
                Terms
              </Link>{" "}
              and the{" "}
              <Link href="/refund-policy" className="underline underline-offset-2">
                Refund Policy
              </Link>
              . Payment is handled by Razorpay; we never see your card details or UPI PIN.
            </p>
          </div>
        )}
      </div>

      <aside aria-label="Order summary" className="lg:sticky lg:top-24">
        <div className="rounded-[22px] border border-line bg-white p-5.5">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-12 place-items-center rounded-[14px] bg-brand-700 font-trajan font-bold text-sun-500"
            >
              {passName.charAt(0)}
            </span>
            <div>
              <p className="font-extrabold text-ink">{passName}</p>
              <p className="text-sm text-muted">{yearly ? "Yearly" : "Monthly"}</p>
            </div>
          </div>
          <div className="my-4.5 flex flex-col gap-2.5 border-t border-line pt-4">
            <p className="flex justify-between gap-3 text-[15px]">
              <span className="text-muted">Price</span>
              <span>{yearly ? `${rs(passPrices.yearly)} / year` : `${rs(passPrices.monthly)} / month`}</span>
            </p>
            {saving > 0 && (
              <p className="flex justify-between gap-3 text-[15px] text-success">
                <span>New-learner price</span>
                <span>−{rs(saving)}</span>
              </p>
            )}
          </div>
          <p className="flex items-baseline justify-between gap-3 text-lg font-extrabold text-ink">
            <span>Pay today</span>
            <span className="font-display text-[26px] font-medium" data-testid="pass-total">
              {rs(total)}
            </span>
          </p>
          <p className="mt-1 text-right text-[13px] text-muted">Includes GST of {rs(gstInside(total))}</p>
          <div className="mt-4.5 rounded-[14px] bg-paper p-3.5">
            <p className="mb-3 text-xs font-extrabold tracking-[0.08em] text-muted uppercase">What happens next</p>
            <RenewalTimeline plan={plan} newLearner={newLearner} />
          </div>
          <ul className="mt-4.5 flex flex-col gap-2 text-sm text-ink">
            {["Every course, plus new ones", "Reminder before any renewal", "Cancel anytime in your account"].map(
              (t) => (
                <li key={t} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 flex-none text-success" aria-hidden />
                  {t}
                </li>
              ),
            )}
          </ul>
        </div>
        <p className="mt-3 flex items-center gap-2 px-1 text-xs text-muted">
          <ShieldCheck className="size-4 flex-none" aria-hidden /> Payments by Razorpay. PCI-DSS compliant.
        </p>
      </aside>
    </div>
  );
}

function PlanOption({
  selected,
  onSelect,
  title,
  badge,
  body,
  was,
  price,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  badge?: string;
  body: string;
  was?: string;
  price: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-start gap-3.5 rounded-[18px] border-[1.5px] bg-white p-4.5 text-left text-ink transition-[border-color,box-shadow]",
        selected ? "border-brand-600 shadow-focus" : "border-line-strong hover:border-brand-300",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-5.5 flex-none place-items-center rounded-full border-2",
          selected ? "border-brand-600" : "border-brand-300",
        )}
      >
        {selected && <span className="size-2.5 rounded-full bg-brand-600" />}
      </span>
      <span className="flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <b className="text-[17px]">{title}</b>
          {badge && <span className="rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-bold text-sun-700">{badge}</span>}
        </span>
        <span className="mt-1 block text-sm text-muted">{body}</span>
      </span>
      <span className="text-right">
        {was && (
          <>
            <span className="text-sm text-muted line-through">{was}</span>
            <br />
          </>
        )}
        <b className="font-display text-2xl font-medium">{price}</b>
      </span>
    </button>
  );
}
