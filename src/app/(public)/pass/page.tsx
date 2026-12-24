import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Bell, Info, ShieldCheck, X } from "lucide-react";
import { FaqList } from "@/components/help/faq-list";
import { PassOffer } from "@/components/pass/pass-offer";
import { PassHeading, PassSteps, PlanCompare, TickList } from "@/components/pass/pass-sections";
import { ButtonLink } from "@/components/ui/button";
import { passName, passPrices, perMonth, rs } from "@/config/pass";
import { passUiOn } from "@/config/pass-ui";
import { comingSoonCourses, passFaq, passSteps, passTrust } from "@/content/pass";
import { listCourses } from "@/modules/catalog/service";
import type { CourseSummary } from "@/modules/catalog/types";

export const metadata: Metadata = {
  title: `${passName}: plans and pricing`,
  description: "Every course, one pass, one small price.",
};

// Phase 1B Pass page (P1B-Pass board). Display only while there is no Pass backend (PASS_UI): the buttons lead to the
// Pass checkout screens, which cannot take a payment yet. Board parts not built: the "Mira in Pass" variant (the user
// chose Home A, Mira free) and the "Coming soon" cards (the count includes the SAMPLE list in content/pass.ts).

const TRUST_ICONS = [ShieldCheck, Info, Bell, X];

/** Courses learners can open today: published real ones, or the samples where no real course is live yet. */
function openCourses(all: CourseSummary[]): CourseSummary[] {
  const real = all.filter((c) => c.kind === "real" && c.state === "published");
  return real.length > 0 ? real : all;
}

async function Inside() {
  const courses = openCourses(await listCourses());
  const byCategory = new Map<string, number>();
  for (const c of courses) byCategory.set(c.category, (byCategory.get(c.category) ?? 0) + 1);
  return (
    <>
      <div className="mt-7 grid gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
        {/* auto-fill, not the board's auto-fit: with one or two categories a card keeps its width instead of
            stretching across the page. */}
        {[...byCategory].map(([category, count]) => (
          <div key={category} className="rounded-[20px] border border-line bg-white p-5">
            <p className="font-display text-4xl leading-none font-medium tracking-[-1px] text-brand-700">{count}</p>
            <p className="mt-2 font-display text-xl font-medium text-ink">{category}</p>
            <p className="mt-1 text-sm text-muted">{count === 1 ? "course" : "courses"} included</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted" data-testid="pass-course-count">
        {courses.length} {courses.length === 1 ? "course" : "courses"} open today and {comingSoonCourses.length} coming
        soon, all included, plus every new course we add while your Pass is active.
      </p>
    </>
  );
}

export default function PassPage() {
  if (!passUiOn()) notFound();

  return (
    <>
      <section className="hero-glow border-b border-line">
        <div className="mx-auto max-w-7xl px-4.5 pt-12 pb-14 sm:px-6 sm:pt-14 sm:pb-16">
          <PassOffer
            tone="light"
            includes={["Every course, plus new ones as they launch", "Phone or laptop, your pace, progress saved"]}
            intro={
              <>
                <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3.5 py-2 text-sm font-semibold text-brand-700">
                  <i className="size-1.75 rounded-full bg-brand-600" aria-hidden /> {passName}
                </span>
                <h1 className="mt-3 font-display text-[clamp(34px,4.4vw,58px)] leading-[1.06] font-normal tracking-[-1.4px] text-ink">
                  Every course. <span className="text-brand-600">One pass.</span> One small price.
                </h1>
                <p className="mt-3 max-w-140 text-[17px] leading-relaxed text-body">
                  Group discussions, interviews, LinkedIn, speaking and leadership: all of it, plus every new course we
                  add while your Pass is active. Watch on your phone, at your own pace.
                </p>
                <div className="mt-6 max-w-130">
                  <TickList
                    items={[
                      "Enroll in as many courses as you like, one tap each",
                      "The first lesson of every course is free to watch before you pay",
                    ]}
                  />
                </div>
              </>
            }
          />
          <p className="mt-3.5 flex items-center gap-2 text-[13px] text-muted lg:ml-auto lg:max-w-110">
            <ShieldCheck className="size-4.5 flex-none" aria-hidden /> Secure checkout by Razorpay · UPI, cards, net
            banking
          </p>
        </div>
      </section>

      <section aria-labelledby="compare-h" className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4.5 py-16 sm:px-6">
          <PassHeading id="compare-h" eyebrow="Compare plans" head="Two ways to pay." accent="Same everything." />
          <p className="mt-3 max-w-155 text-[17px] leading-relaxed text-body">
            Both plans open every course. Yearly costs less; monthly lets you start small.
          </p>
          <PlanCompare />
        </div>
      </section>

      <section aria-labelledby="inside-h">
        <div className="mx-auto max-w-7xl px-4.5 py-16 sm:px-6">
          <PassHeading id="inside-h" eyebrow="What's inside" head="Skills that get you" accent="noticed." />
          <Suspense fallback={<div className="mt-7 h-32 animate-pulse rounded-[20px] bg-mist" aria-hidden />}>
            <Inside />
          </Suspense>
          <ButtonLink href="/learn" variant="secondary" size="sm" className="mt-6">
            Browse all courses <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="how-h" className="border-y border-line bg-white">
        <div className="mx-auto max-w-7xl px-4.5 py-16 sm:px-6">
          <PassHeading id="how-h" eyebrow="How it works" head="Three steps." accent="No fuss." />
          <PassSteps steps={passSteps} />
          <ul className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {passTrust.map((t, i) => {
              const Icon = TRUST_ICONS[i];
              return (
                <li key={t.title} className="flex items-start gap-3 text-sm leading-normal text-body">
                  <Icon className="mt-0.5 size-4.5 flex-none text-brand-600" aria-hidden />
                  <span>
                    <b className="block text-[15px] text-ink">{t.title}</b>
                    {t.body}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section aria-labelledby="pass-faq-h">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-10 px-4.5 py-16 sm:px-6">
          <div className="min-w-0 flex-[1_1_300px]">
            <PassHeading id="pass-faq-h" eyebrow="FAQ" head="Before you" accent="join." />
            <p className="mt-3 max-w-95 text-[17px] leading-relaxed text-body">
              Still unsure? Watch the first lesson of any course for free.
            </p>
          </div>
          <FaqList items={[...passFaq]} group="pass-faq" />
        </div>
      </section>

      <section className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-7 px-4.5 py-16 sm:px-6">
          <div className="max-w-160">
            <h2 className="font-display text-[clamp(28px,3.2vw,42px)] leading-[1.12] font-normal tracking-[-0.9px]">
              Your next GD, interview or speech <span className="text-sun-500">starts today.</span>
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-brand-200">
              Join now and your first year is {rs(passPrices.yearlyNewLearner)}, not {rs(passPrices.yearly)}.
              That&apos;s {rs(perMonth(passPrices.yearlyNewLearner))} a month for every course.
            </p>
          </div>
          <ButtonLink href="/pass/checkout" variant="sun" size="lg">
            Get the Pass for {rs(passPrices.yearlyNewLearner)} <ArrowRight className="size-4.5" aria-hidden />
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
