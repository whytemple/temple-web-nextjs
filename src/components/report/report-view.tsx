import type { ReactNode } from "react";
import { Sparkles, Star, TrendingUp } from "lucide-react";
import { HelplineLink } from "@/components/discover/helpline-link";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/format";
import type { LatestReport } from "@/modules/chat/service";
import { personaLead } from "./persona-copy";
import { CourseCover } from "./course-cover";
import { CourseLink, PrintButton, ReportLink } from "./report-actions";
import { Letter, Radar, TRAIT_BG, TYPE_BG } from "./report-parts";
import { ReportPrint } from "./report-print";

// The free report, drawn from the data `getLatestReport` returns (E5-S1), in the V5 look (D91). All wording that belongs
// to the report (cards, interest names, career families, notes, footer) comes from the report data (report-copy.ts);
// only page chrome lives here.
//
// The persona (name, tagline, 3 strengths and 2 growth areas) is report data, picked from the top interest letter, or
// the all-round one for a flat profile (D88);
// its wording is DRAFT until the client approves it (the draft tag shows). BACKEND GAPS (D92, open-questions.md), not
// built here: scored strengths ("Problem solving 94": D88 gives title + one line, no score), a course per growth area,
// the next-step course price/image/lesson count, and the named career coach. Plain-language scale ends ("Reserved" to
// "Outgoing") also wait for wording.

const dayFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
const isoDay = (iso: string) => iso.slice(0, 10);

const SECTION_LINKS = [
  ["rp-pers", "Personality"],
  ["rp-int", "Interests"],
  ["rp-str", "Strengths"],
  ["rp-crs", "Courses"],
] as const;

function Section({
  id,
  testId,
  number,
  eyebrow,
  title,
  lead,
  children,
}: {
  id: string;
  testId?: string;
  number: string;
  eyebrow: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-testid={testId}
      aria-labelledby={`${id}-h`}
      className="scroll-mt-44 rounded-[28px] border border-line bg-white p-6 sm:p-9 lg:p-11 print:break-inside-avoid"
    >
      <div className="mb-6 max-w-3xl sm:mb-8">
        <p className="flex items-center gap-2.5 text-[13px] font-bold tracking-[1.2px] text-brand-600 uppercase">
          <span className="inline-flex h-6 min-w-[30px] items-center justify-center rounded-full bg-brand-100 px-1.5 text-xs tracking-normal">
            {number}
          </span>
          {eyebrow}
        </p>
        <h2
          id={`${id}-h`}
          className="mt-2.5 font-display text-[26px] leading-[1.15] font-normal tracking-[-0.8px] text-ink sm:text-4xl"
        >
          {title}
        </h2>
        {lead && <p className="mt-2 text-[15px] leading-[1.6] text-body">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

/** A persona strengths or growth list: title and one line each. */
function PersonaList({ items }: { items: LatestReport["persona"]["strengths"] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.title} className="border-t border-ink/5 py-4 first:border-t-0">
          <p className="mb-1.5 text-base text-ink">
            <b>{item.title}</b>
          </p>
          <p className="text-sm leading-[1.55] text-body">{item.note}</p>
        </li>
      ))}
    </ul>
  );
}

export function ReportView({ report, children }: { report: LatestReport; children?: ReactNode }) {
  const next = report.courses[0];
  const { persona } = report;
  const scoreByType = Object.fromEntries(report.interests.map((i) => [i.type, i.score]));
  return (
    <>
      <div
        className="mx-auto flex max-w-[1240px] flex-col gap-5 px-[18px] py-8 sm:px-6 sm:py-10 lg:gap-6 lg:px-12 print:hidden"
        data-testid="report"
      >
        {/* Hero */}
        <header className="relative grid gap-6 overflow-hidden rounded-[28px] bg-linear-to-br from-brand-900 to-brand-700 p-6 text-white [print-color-adjust:exact] sm:rounded-[32px] sm:p-10 lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-10 lg:p-12 print:bg-none print:text-ink print:ring-1 print:ring-line">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-semibold print:bg-brand-100">
              <span className="size-[7px] rounded-full bg-sun-400" aria-hidden="true" />
              Finished on {dayFormat.format(new Date(report.completedAt))}
            </p>
            {report.draft && (
              <span
                data-testid="report-draft"
                className="ml-2 inline-block rounded-full bg-sun-100 px-2.5 py-0.5 text-xs font-semibold text-sun-700"
              >
                Draft wording
              </span>
            )}
            <p className="mt-5 text-[13px] font-bold tracking-[1.3px] text-sun-400 uppercase print:text-sun-700">
              Your career personality
            </p>
            <h1
              className="mt-1.5 font-display text-[34px] leading-[1.05] font-normal tracking-[-1.5px] sm:text-5xl lg:text-[58px]"
              data-testid="report-persona"
            >
              {persona.name}
            </h1>
            <p className="mt-3 max-w-[520px] text-[17px] leading-[1.55] text-brand-100 print:text-body">
              {persona.tagline}
            </p>
            {!report.flat && report.hollandLetters.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex gap-2" aria-label={`Interest code ${report.hollandLetters.join("")}`}>
                  {report.hollandLetters.map((type) => (
                    <Letter key={type} letter={type} bg={TYPE_BG[type]} size="lg" />
                  ))}
                </div>
                <p className="text-[13px] leading-normal text-brand-200 print:text-muted">
                  Your interest code
                  <br />
                  <b className="text-[15px] font-bold text-white print:text-ink">
                    {report.areas.map((a) => a.name).join(" · ")}
                  </b>
                </p>
              </div>
            )}
            <div className="mt-7 flex flex-wrap gap-2 print:hidden">
              <PrintButton fileTitle={`Career report ${isoDay(report.completedAt)}`} />
              <ReportLink href="#callback" action="callback" variant="light" testId="report-callback-button">
                Request a callback
              </ReportLink>
            </div>
          </div>

          {next && (
            <div className="overflow-hidden rounded-3xl bg-white/95 text-ink shadow-glow print:hidden">
              <CourseCover course={next} className="h-36 sm:h-40" />
              <div className="p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">Your next step</p>
                <p className="mt-2.5 font-display text-[22px] leading-tight font-medium tracking-[-0.3px]">
                  {next.title}
                </p>
                <p className="mt-1.5 line-clamp-2 text-sm leading-[1.55] text-body">{next.tagline}</p>
                <ButtonLink
                  href={`/learn/${next.slug}`}
                  size="sm"
                  className="mt-4 w-full"
                  aria-label={`Open course: ${next.title}`}
                >
                  View the course
                </ButtonLink>
              </div>
            </div>
          )}
        </header>

        {/* Jump links */}
        <nav
          aria-label="Report sections"
          className="sticky top-[76px] z-10 flex flex-wrap justify-center gap-1 self-center rounded-[20px] border border-line bg-white/90 p-1.5 shadow-lift backdrop-blur-md sm:rounded-full print:hidden"
        >
          {SECTION_LINKS.map(([id, label], i) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-[13px] font-bold text-ink hover:bg-brand-100 hover:text-brand-700 sm:text-sm"
            >
              <span className="text-[11px] text-brand-600">0{i + 1}</span>
              {label}
            </a>
          ))}
        </nav>

        {/* 01 Personality */}
        <Section
          id="rp-pers"
          testId="report-traits"
          number="01"
          eyebrow="Personality"
          title="How you tend to be"
          lead="Five core traits. Neither end of a scale is better than the other; each side has its own strengths."
        >
          <div className="mb-2 rounded-2xl bg-sun-100 p-4" data-testid="report-try-first">
            <p className="text-xs font-bold tracking-wide text-sun-700 uppercase">{report.tryFirst.label}</p>
            <p className="mt-1 text-sm text-ink">
              <span className="font-semibold">{report.tryFirst.name}:</span> {report.tryFirst.tip}
            </p>
          </div>
          <ul className="flex flex-col">
            {report.traits.map((trait) => (
              <li
                key={trait.trait}
                data-testid={`report-trait-${trait.trait}`}
                className="grid items-center gap-x-7 gap-y-3 border-t border-mist py-5 first:border-t-0 lg:grid-cols-[200px_1.15fr_1fr]"
              >
                <div className="flex items-center gap-3">
                  <Letter letter={trait.trait} bg={TRAIT_BG[trait.trait]} />
                  <p className="text-base font-bold text-ink">{trait.name}</p>
                </div>
                <div className="py-2.5">
                  {/* V5: the score sits in a round marker on the bar, kept inside the track at 0 and 100. */}
                  <div
                    className="relative h-2.5 rounded-full bg-brand-100"
                    role="img"
                    aria-label={`${trait.name}: ${trait.score} out of 100`}
                  >
                    <i
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full opacity-90 [print-color-adjust:exact]",
                        TRAIT_BG[trait.trait],
                      )}
                      style={{ width: `${Math.max(2, trait.score)}%` }}
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-1/2 grid size-[30px] -translate-y-1/2 place-items-center rounded-full p-[2.5px] shadow-soft [print-color-adjust:exact]",
                        TRAIT_BG[trait.trait],
                      )}
                      style={{ left: `clamp(0px, calc(${trait.score}% - 15px), calc(100% - 30px))` }}
                    >
                      <span className="grid size-full place-items-center rounded-full bg-white text-[11px] font-bold text-ink">
                        {trait.score}
                      </span>
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-ink">{trait.title}</h3>
                  <p className="mt-0.5 text-sm leading-[1.55] text-body">{trait.note}</p>
                  <p className="mt-1 text-sm leading-[1.55] text-body">
                    <span className="font-bold text-ink">Tip:</span> {trait.tip}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        {/* 02 Interests */}
        <Section
          id="rp-int"
          testId="report-interests"
          number="02"
          eyebrow="Interests"
          title="What you love doing"
          lead="Your scores across six interest types used by career counsellors."
        >
          {report.flat ? (
            <p className="mb-5 rounded-2xl bg-brand-50 p-4 text-sm text-body" data-testid="report-flat-note">
              {report.flatNote}
            </p>
          ) : (
            report.closeNote && (
              <p className="mb-5 rounded-2xl bg-brand-50 p-4 text-sm text-body" data-testid="report-close-note">
                {report.closeNote}
              </p>
            )
          )}
          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="px-8 py-6 sm:px-14">
              <Radar scores={scoreByType} />
            </div>
            <ul className="flex flex-col gap-3.5">
              {report.interests.map((interest, index) => {
                const top = !report.flat && index < report.areas.length;
                return (
                  <li key={interest.type} className="flex items-center gap-3">
                    <Letter letter={interest.type} bg={TYPE_BG[interest.type]} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="mb-1.5 flex justify-between gap-2.5 text-sm text-ink">
                        <span>{interest.name}</span>
                        <b className="font-extrabold">{interest.score}</b>
                      </p>
                      <div className="h-2.5 overflow-hidden rounded-full bg-brand-100">
                        <div
                          className={cn(
                            "h-full rounded-full [print-color-adjust:exact]",
                            top ? "bg-brand-600" : "bg-brand-300",
                          )}
                          style={{ width: `${Math.max(2, interest.score)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {report.areas.length > 0 && (
            <div data-testid="report-careers" className="mt-8">
              <p className="mb-3 text-xs font-bold tracking-wide text-muted uppercase">
                Your strongest areas, in order
              </p>
              <ol className="grid gap-4 lg:grid-cols-3" data-testid="report-holland">
                {report.areas.map((area, index) => (
                  <li key={area.type} className="rounded-[22px] border border-line bg-paper p-5">
                    <div className="mb-3.5 flex items-center justify-between">
                      <Letter letter={area.type} bg={TYPE_BG[area.type]} />
                      <span className="text-xs font-bold tracking-wide text-brand-600 uppercase">#{index + 1}</span>
                    </div>
                    <h3 className="font-display text-[21px] leading-tight font-medium tracking-[-0.3px] text-ink">
                      {area.name} <span className="text-[15px] font-medium text-muted">{area.score}</span>
                    </h3>
                    <p className="mt-1.5 text-sm leading-[1.55] text-body">{area.description}</p>
                    <p className="mt-3 text-xs font-bold tracking-wide text-muted uppercase">Careers to explore</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {area.families.map((family) => (
                        <li
                          key={family}
                          className="rounded-full bg-brand-100 px-3 py-1.5 text-[13px] font-semibold text-brand-700"
                        >
                          {family}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Section>

        {/* 03 Strengths and growth: from the persona (D88) */}
        <Section
          id="rp-str"
          testId="report-strengths"
          number="03"
          eyebrow="Strengths and growth"
          title="What you’re great at, and what to build next"
          lead={personaLead(report.flat)}
        >
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <div className="rounded-3xl border border-brand-100 bg-brand-50 p-5 sm:p-7">
              <p className="flex items-center gap-2.5 font-display text-[21px] font-medium text-ink">
                <span
                  className="grid size-8.5 place-items-center rounded-full bg-brand-600 text-white"
                  aria-hidden="true"
                >
                  <Star className="size-4.5" />
                </span>
                Your strengths
              </p>
              <PersonaList items={persona.strengths} />
            </div>
            <div className="rounded-3xl border border-sun-200 bg-sun-100 p-5 sm:p-7">
              <p className="flex items-center gap-2.5 font-display text-[21px] font-medium text-ink">
                <span
                  className="grid size-8.5 place-items-center rounded-full bg-sun-500 text-white"
                  aria-hidden="true"
                >
                  <TrendingUp className="size-4.5" />
                </span>
                Areas to grow
              </p>
              <PersonaList items={persona.growth} />
            </div>
          </div>
        </Section>

        {/* 04 Courses */}
        <Section
          id="rp-crs"
          testId="report-courses"
          number="04"
          eyebrow="Course suggestions"
          title={report.coursesAreFallback ? "Popular courses to start with" : "Courses that may suit you"}
        >
          <ul className="grid gap-4 lg:grid-cols-3">
            {report.courses.map((course) => (
              <li
                key={course.slug}
                className="group relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-paper transition-[border-color,box-shadow] hover:border-brand-200 hover:shadow-lift has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-3 has-[a:focus-visible]:outline-brand-600"
              >
                <CourseCover course={course} className="h-36 sm:h-40" />
                <div className="flex flex-1 flex-col gap-2 p-5">
                  {course.category && (
                    <p className="text-[11px] font-bold tracking-[1.2px] text-brand-700 uppercase">{course.category}</p>
                  )}
                  {/* Stretched link: its ::after covers the whole card, so a tap anywhere opens the course. */}
                  <CourseLink
                    href={`/learn/${course.slug}`}
                    className="line-clamp-2 font-display text-xl leading-tight font-medium tracking-[-0.3px] text-ink outline-none group-hover:text-brand-600 after:absolute after:inset-0 after:content-['']"
                  >
                    {course.title}
                  </CourseLink>
                  <p className="line-clamp-2 text-sm leading-[1.55] text-body">{course.tagline}</p>
                  <span className="mt-auto pt-2 text-sm font-bold text-brand-700" aria-hidden>
                    View course →
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <ButtonLink href="/learn" className="mt-6 print:hidden">
            Explore all courses
          </ButtonLink>
        </Section>

        {children}

        <HelplineLink className="justify-center rounded-full bg-brand-100 px-6 py-3.5 text-[15px] text-ink" />
        <div className="flex items-start gap-3.5 rounded-[20px] bg-mist px-5 py-4" role="note">
          <span
            className="grid size-8.5 flex-none place-items-center rounded-full bg-white text-brand-600"
            aria-hidden="true"
          >
            <Sparkles className="size-4.5" />
          </span>
          <p className="text-[13px] leading-[1.65] text-body" data-testid="report-footer">
            {report.footer}
          </p>
        </div>
        <div className="flex flex-col items-center gap-2 print:hidden">
          <ButtonLink href="/discover" variant="secondary" data-testid="report-retake">
            Take it again
          </ButtonLink>
          <p className="text-[13px] text-muted">Want a fresh result? A new quiz makes a new report.</p>
        </div>
      </div>
      <ReportPrint report={report} />
    </>
  );
}
