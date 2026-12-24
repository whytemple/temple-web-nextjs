import { Suspense } from "react";
import Image from "next/image";
import { ArrowDown, ArrowRight, ClipboardList, Compass, MessageCircle, Route } from "lucide-react";
import coachPhoto from "@/assets/coach-gaurav.jpg";
import { CoachCallbackPlaceholder } from "@/components/home/coach-callback";
import { HomeFaq } from "@/components/help/home-faq";
import { CoachCallbackSession } from "@/components/home/coach-callback-session";
import { HomeChatReplies } from "@/components/home/home-chat-replies";
import { TestimonialRail } from "@/components/home/testimonial-rail";
import { CourseCard } from "@/components/learn/course-card";
import { ComingSoonCard } from "@/components/pass/coming-soon-card";
import { PassOffer } from "@/components/pass/pass-offer";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, LogoMark } from "@/components/ui/misc";
import { brand } from "@/config/brand";
import { passPrices, perDay, rs } from "@/config/pass";
import { passUiOn } from "@/config/pass-ui";
import { comingSoonCourses } from "@/content/pass";
import { sampleChatPreview, sampleCoach, sampleLaunchOffer } from "@/content/samples";
import { testimonials } from "@/content/testimonials";
import { env } from "@/lib/env";
import { getSession } from "@/modules/auth/service";
import { listCourses } from "@/modules/catalog/service";
import { getHomeQuestion } from "@/modules/chat/service";
import { visibleOwnedSlugs } from "@/modules/commerce/service";

// V5 home (D91). Sections: hero + guide preview, courses, testimonials, career coach, FAQ, closing CTA.
// Gaps against the artboard (see docs/prototype/reuse-map.md row 7):
//  - The artboard's chat runs inside this page. It starts on /discover instead (client feedback 4973), so the card
//    here is a preview: its question and quick replies come from the question set, and a tap keeps the answer in the
//    browser so the quiz does not ask it again (D87).
//  - The artboard's "with NEWYEAR26" lines are not built: the offer bar above every page shows the admin's code (D108),
//    and this page stays fully static. No cart: Buy now opens the checkout in place.
//  - "Book a free call" opens the callback form for a logged-in learner with no report needed (D90). The artboard's
//    typed mobile number is not built: we call the number verified at login.
// With the Phase 1B Pass screens on (PASS_UI, display only) the page follows the P1B "Home A" board (the guide stays
// free): the Pass offer is the hero, the guide comes second as the free way in ("Not sure which course?"), then
// "All included with the Pass" courses with Enroll and a closing CTA that leads with the Pass. No pop-up: the offer
// sits in the page. The board's Coming soon cards and Notify me are not built (no coming-soon courses yet).

const SHOP_COURSE_COUNT = 8;
const SHOP_GRID = "grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4.5";

// The bot-check site key for the checkout's OTP step behind the course cards' Buy now (public; the test key outside
// production, as on /login).
const SITE_KEY = env.TURNSTILE_SITE_KEY ?? "1x00000000000000000000BB";

const COACH_POINTS = [
  {
    icon: ClipboardList,
    title: "Make sense of your report",
    body: "Go through your strengths and interests together.",
  },
  { icon: Compass, title: "Pick the right course", body: "Get an honest view on which course fits you best." },
  { icon: Route, title: "Plan your next step", body: "Leave with a simple plan for the months ahead." },
];

/**
 * The first courses on the home page: published real courses first, then the samples (same order as the catalog).
 * Ownership is request-time data (session + entitlements), read inside Suspense as on /learn, so the rest of the home
 * page stays cacheable. A learner sees "Enrolled" on a sample course they own instead of Buy now.
 */
async function ShopCourses() {
  const [all, session] = await Promise.all([listCourses(), getSession()]);
  const owned = session ? await visibleOwnedSlugs(session.userId) : [];
  const shown = all.slice(0, SHOP_COURSE_COUNT);
  // Pass screens on: the SAMPLE "Coming soon" courses fill the rest of the grid, after the live ones (P1B Home A).
  const soon = passUiOn() ? comingSoonCourses.slice(0, Math.max(0, SHOP_COURSE_COUNT - shown.length)) : [];
  return (
    <>
      <div className={SHOP_GRID}>
        {shown.map((c) => (
          <CourseCard key={c.slug} course={c} siteKey={SITE_KEY} owned={owned.includes(c.slug)} className="h-full" />
        ))}
        {soon.map((c) => (
          <ComingSoonCard key={c.id} course={c} className="h-full" />
        ))}
      </div>
      {/* "View all courses" only when /learn has more to show than this section already does. */}
      {all.length > SHOP_COURSE_COUNT && (
        <div className="mt-8 flex justify-center">
          <ButtonLink href="/learn" variant="secondary">
            View all courses <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
      )}
    </>
  );
}

function ShopCoursesSkeleton() {
  return (
    <div className={SHOP_GRID}>
      {Array.from({ length: SHOP_COURSE_COUNT }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-[20px] bg-mist motion-reduce:animate-none" aria-hidden />
      ))}
    </div>
  );
}

/** The guide's chat card: its first question and quick replies come from the question set (see the header note). */
function GuidePreview() {
  const homeQuestion = getHomeQuestion();
  return (
    <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-glow">
      <div className="flex items-center gap-3 border-b border-mist px-5 py-4">
        <span aria-hidden className="grid size-[42px] place-items-center rounded-full bg-brand-100">
          <LogoMark className="size-6" />
        </span>
        <div className="text-left">
          <p className="text-base font-bold text-ink">{brand.guideName}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
            <span aria-hidden className="size-[7px] rounded-full bg-success" />
            Career guide · online
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3 bg-paper/50 px-5 py-5.5 text-left">
        <p className="max-w-[80%] self-start rounded-[18px] rounded-bl-sm bg-brand-50 px-4 py-3 text-base leading-[1.55] text-ink max-sm:max-w-[92%]">
          Hi, I&apos;m {brand.guideName}, your career guide. {sampleChatPreview.intro}
          {homeQuestion && ` ${homeQuestion.prompt}`}
        </p>
        {homeQuestion && <HomeChatReplies options={homeQuestion.options} />}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-mist px-4 py-3">
        <p className="flex items-center gap-2 pl-2 text-sm text-muted">
          <MessageCircle className="size-4 shrink-0" aria-hidden /> Tap an answer to begin
        </p>
        <ButtonLink href="/discover" size="sm">
          Start <ArrowRight className="size-4" aria-hidden />
        </ButtonLink>
      </div>
    </div>
  );
}

export default function HomePage() {
  const pass = passUiOn();

  return (
    <>
      {pass ? (
        <>
          {/* ---------------- Pass hero (Phase 1B): the offer first ---------------- */}
          <section id="top" aria-labelledby="hero-h" className="hero-glow border-b border-line">
            <div className="mx-auto max-w-7xl px-4.5 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-16">
              <PassOffer
                tone="light"
                intro={
                  <>
                    <h1
                      id="hero-h"
                      className="font-display text-[clamp(36px,5vw,64px)] leading-[1.04] font-normal tracking-[-1.6px] text-ink"
                    >
                      One pass. <span className="text-brand-600">Every course.</span>
                    </h1>
                    <p className="mt-3 max-w-135 text-[17px] leading-relaxed text-body">
                      Group discussions, interviews, LinkedIn, speaking and leadership, plus every new course we add.
                      Under {rs(Math.ceil(perDay(passPrices.yearlyNewLearner)))} a day, and the first lesson of every
                      course is free to watch.
                    </p>
                  </>
                }
                after={
                  // Desktop only: on a phone the guide section follows the ticket straight away.
                  <a
                    href="#chat"
                    className="mt-5 hidden min-h-11 items-center gap-2 text-[15px] font-semibold text-brand-600 transition-colors hover:text-brand-800 lg:inline-flex"
                  >
                    Not sure where to start? Ask {brand.guideName}, free
                    <ArrowDown className="size-4" aria-hidden />
                  </a>
                }
              />
            </div>
          </section>

          {/* ---------------- Guide, free: the way in for anyone who does not know what to learn ---------------- */}
          <section
            id="chat"
            aria-labelledby="chat-h"
            className="mx-auto max-w-[860px] scroll-mt-20 px-4.5 pt-14 pb-16 text-center sm:px-6"
          >
            <Eyebrow className="mb-2">Free · no sign-up</Eyebrow>
            <h2
              id="chat-h"
              className="font-display text-[clamp(28px,3.6vw,42px)] leading-[1.12] font-normal tracking-[-0.9px] text-ink"
            >
              Not sure which course? <span className="text-brand-600">Ask {brand.guideName}.</span>
            </h2>
            <p className="mx-auto mt-2.5 max-w-130 text-base leading-relaxed text-body">
              A 12-minute chat finds your strengths and tells you where to start.
            </p>
            <div className="mt-7">
              <GuidePreview />
            </div>
          </section>
        </>
      ) : (
        /* ---------------- Hero + guide preview ---------------- */
        <div id="top" className="hero-glow">
          <section className="mx-auto flex max-w-[1120px] flex-col items-center gap-3 px-4.5 pt-8 pb-4 text-center sm:px-6">
            <p className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full border-[1.5px] border-brand-200 bg-white py-1.5 pr-4.5 pl-1.5 text-[15px] font-medium text-ink">
              <span className="rounded-full bg-brand-600 px-3.5 py-2 text-[13px] font-bold tracking-[0.4px] text-white uppercase">
                {sampleLaunchOffer.label}
              </span>
              <span>
                Career discovery <span className="text-muted line-through">{sampleLaunchOffer.before}</span>{" "}
                <span className="font-bold text-brand-600">{sampleLaunchOffer.free}</span> {sampleLaunchOffer.after}
              </span>
            </p>
            <h1 className="font-display text-[clamp(28px,4vw,56px)] leading-[1.08] font-normal tracking-[-1.5px] text-ink">
              <span className="whitespace-nowrap">Chat with {brand.guideName}.</span>{" "}
              <span className="whitespace-nowrap">Get your report.</span>
              <br />
              <span className="text-brand-600">Start the right course.</span>
            </h1>
            <div className="mt-1 flex flex-wrap justify-center gap-2.5">
              <ButtonLink href="/discover" size="lg">
                Start with {brand.guideName} <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="#shop" size="lg" variant="secondary" className="whitespace-normal">
                I know what I want — browse courses
              </ButtonLink>
            </div>
          </section>

          <section
            id="chat"
            aria-label={`${brand.guideName} preview`}
            className="mx-auto max-w-[860px] px-4.5 pt-2 pb-14 sm:px-6"
          >
            <GuidePreview />
          </section>
        </div>
      )}

      {/* ---------------- Courses ---------------- */}
      <section id="shop" aria-labelledby="shop-h" className="scroll-mt-20 border-y border-line bg-white">
        <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,48px)] py-16">
          <div className="mb-7">
            {pass && <Eyebrow className="mb-2">All included with the Pass</Eyebrow>}
            <h2
              id="shop-h"
              className="font-display text-[clamp(30px,3.8vw,46px)] leading-[1.1] font-normal tracking-[-1px] text-ink"
            >
              Skills to Take You Further
            </h2>
            <p className="mt-2.5 max-w-[640px] text-base leading-relaxed text-body">
              Your knowledge gets you started. Your skills help you stand out.
            </p>
          </div>
          <Suspense fallback={<ShopCoursesSkeleton />}>
            <ShopCourses />
          </Suspense>
        </div>
      </section>

      {/* ---------------- Testimonials ---------------- */}
      <section aria-labelledby="voices-h" className="pt-18 pb-14">
        <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,48px)]">
          <TestimonialRail testimonials={testimonials}>
            <div>
              <Eyebrow className="mb-3.5">Leaders</Eyebrow>
              <h2
                id="voices-h"
                className="font-display text-[clamp(30px,3.8vw,46px)] leading-[1.1] font-normal tracking-[-1px] text-ink"
              >
                Ask the leaders <span className="text-brand-600">we&apos;ve trained.</span>
              </h2>
            </div>
          </TestimonialRail>
        </div>
      </section>

      {/* ---------------- Career coach ---------------- */}
      {/* id="coach" is the anchor other pages link to (the Help page). It sits on the section, not the heading: a heading
          inside the card's overflow-hidden panel made the browser scroll that panel and clip the avatar. */}
      <section id="coach" aria-labelledby="h-coach" className="scroll-mt-20 pb-18">
        <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,48px)]">
          <div className="grid overflow-hidden rounded-[28px] border border-line bg-white shadow-glow md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)]">
            <div className="relative isolate flex flex-col items-start overflow-hidden bg-linear-to-br from-brand-900 to-brand-600 p-[clamp(26px,3.4vw,40px)] text-white">
              <span
                aria-hidden
                className="absolute -top-17 -right-15 -z-10 size-55 rounded-full bg-[radial-gradient(circle,var(--color-sun-500)_0%,transparent_70%)] opacity-55"
              />
              <span
                aria-hidden
                className="absolute -bottom-22 -left-17 -z-10 size-60 rounded-full bg-[radial-gradient(circle,var(--color-brand-300)_0%,transparent_70%)] opacity-55"
              />
              <div className="relative size-23 overflow-hidden rounded-full bg-white shadow-lift ring-2 ring-white">
                <Image src={coachPhoto} alt={sampleCoach.name} sizes="92px" className="size-full object-cover" />
              </div>
              <p className="mt-5.5 text-xs font-bold tracking-[1.3px] text-sun-400 uppercase">Your career coach</p>
              <h3
                id="h-coach"
                className="mt-1.5 font-display text-[clamp(26px,2.6vw,32px)] leading-[1.1] font-normal tracking-[-0.6px]"
              >
                {sampleCoach.name}
              </h3>
              <p className="mt-1 text-sm font-semibold text-brand-100">
                {sampleCoach.role} at {brand.name}
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {sampleCoach.chips.map((c) => (
                  <li
                    key={c}
                    className="rounded-full border border-white/20 bg-white/15 px-2.5 py-1.5 text-xs font-bold"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col justify-center p-[clamp(24px,3.4vw,40px)]">
              <p className="font-display text-[clamp(22px,2.3vw,28px)] leading-[1.2] font-normal tracking-[-0.5px] text-ink">
                Not sure what&apos;s next?{" "}
                <span className="text-brand-600">Talk it through with {sampleCoach.name.split(" ")[0]}.</span>
              </p>
              <ul className="mt-5 flex flex-col gap-3.5">
                {COACH_POINTS.map((p) => (
                  <li key={p.title} className="flex items-start gap-3.5">
                    <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-brand-100">
                      <p.icon className="size-5 text-brand-600" />
                    </span>
                    <div>
                      <b className="block text-[15px] font-bold text-ink">{p.title}</b>
                      <span className="block text-sm leading-normal text-body">{p.body}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <Suspense fallback={<CoachCallbackPlaceholder />}>
                <CoachCallbackSession />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <Suspense fallback={null}>
        <HomeFaq />
      </Suspense>

      {/* ---------------- Closing CTA ---------------- */}
      {/* Navy like the navbar and footer, with gold accents, so the page ends in the same two colours it starts in. */}
      {pass ? (
        <section className="bg-brand-900 py-18 text-white">
          <div className="mx-auto flex max-w-[860px] flex-col items-center gap-4.5 px-[clamp(18px,4vw,48px)] text-center">
            <h2 className="font-display text-[clamp(30px,4vw,48px)] leading-[1.1] font-normal tracking-[-1px]">
              Twelve minutes to know yourself. <span className="text-sun-500">One pass to grow.</span>
            </h2>
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink href="/pass" variant="sun" size="lg">
                Get the Pass for {rs(passPrices.yearlyNewLearner)}
              </ButtonLink>
              <ButtonLink
                href="/discover"
                size="lg"
                className="border-white/40 bg-transparent text-white hover:border-white hover:bg-transparent"
              >
                Start free with {brand.guideName}
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-linear-to-b from-brand-900 to-brand-700 py-18 text-white">
          <div className="mx-auto max-w-[820px] px-[clamp(18px,4vw,48px)] text-center">
            <p className="mb-5.5 inline-block rounded-full border border-sun-500/60 bg-sun-500/10 px-3 py-1.5 text-[13px] font-bold tracking-[0.06em] text-sun-300">
              FREE DURING LAUNCH · <span className="line-through decoration-2">{sampleLaunchOffer.before}</span> LATER
            </p>
            <h2 className="font-display text-[clamp(32px,4.2vw,52px)] leading-[1.1] font-normal tracking-[-1px]">
              Twelve minutes from now, you&apos;ll know <span className="text-sun-500">yourself a little better.</span>
            </h2>
            <div className="mt-8">
              <ButtonLink href="/discover" variant="sun" className="min-h-[58px] px-8 text-[17px]">
                Start free discovery
              </ButtonLink>
            </div>
            <p className="mt-4.5 text-sm text-brand-200">No sign-up to start · Private</p>
          </div>
        </section>
      )}
    </>
  );
}
