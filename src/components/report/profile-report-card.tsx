import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import type { LatestReport } from "@/modules/chat/service";
import { CourseCover } from "./course-cover";
import { Letter, TYPE_BG } from "./report-parts";

const dayFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/**
 * The learner's career result on their profile: who the report says they are (persona, interest code, top strengths),
 * the course it suggests first, and a way to open the full report or take the questions again. With no report yet it
 * invites them to start. The report is read from chat's own service by user id, never by an id from the page.
 */
export function ProfileReportCard({ report }: { report: LatestReport | null }) {
  if (!report) {
    return (
      <section
        className="flex flex-col gap-4 rounded-[20px] border border-dashed border-line-strong bg-white p-5.5 shadow-soft sm:p-7"
        data-testid="profile-report-empty"
      >
        <p className="text-xs font-bold tracking-[1.4px] text-brand-600 uppercase">Career discovery</p>
        <h2 className="font-display text-2xl font-normal text-ink">Find your fit</h2>
        <p className="text-body">
          Answer a few quick questions and your personal career report is saved here, ready to open any time.
        </p>
        <ButtonLink href="/discover" className="self-start" data-testid="profile-report-start">
          Start the questions
        </ButtonLink>
      </section>
    );
  }
  const next = report.courses[0];
  return (
    <section
      className="flex flex-col gap-5 rounded-[20px] border border-line bg-white p-5.5 shadow-soft sm:p-7"
      data-testid="profile-report"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-[1.4px] text-brand-600 uppercase">Your career profile</p>
        <p className="text-[13px] text-muted">Taken {dayFormat.format(new Date(report.completedAt))}</p>
      </div>

      <div>
        <h2 className="font-display text-[28px] leading-[1.1] font-normal tracking-[-0.8px] text-ink sm:text-[32px]">
          {report.persona.name}
        </h2>
        <p className="mt-2 text-body">{report.persona.tagline}</p>
      </div>

      {!report.flat && report.hollandLetters.length > 0 && (
        <div className="flex flex-wrap items-center gap-3.5">
          <div className="flex gap-1.5" aria-label={`Interest code ${report.hollandLetters.join("")}`}>
            {report.hollandLetters.map((type) => (
              <Letter key={type} letter={type} bg={TYPE_BG[type] ?? "bg-brand-600"} size="md" />
            ))}
          </div>
          <p className="text-sm font-semibold text-ink">{report.areas.map((a) => a.name).join(" · ")}</p>
        </div>
      )}

      {report.persona.strengths.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Your strengths</p>
          <ul className="flex flex-wrap gap-2">
            {report.persona.strengths.slice(0, 3).map((strength) => (
              <li
                key={strength.title}
                className="rounded-full bg-brand-50 px-3.5 py-1.5 text-sm font-semibold text-brand-700"
              >
                {strength.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      {next && (
        <Link
          href={`/learn/${next.slug}`}
          className="group flex items-center gap-3.5 rounded-2xl border border-line p-2.5 pr-4 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
          data-testid="profile-next-course"
        >
          <CourseCover course={next} className="size-16 shrink-0 rounded-xl" />
          <span className="min-w-0">
            <span className="block text-[11px] font-bold tracking-[1.2px] text-muted uppercase">Suggested for you</span>
            <span className="line-clamp-2 block font-semibold text-ink group-hover:text-brand-700">{next.title}</span>
          </span>
        </Link>
      )}

      <div className="flex flex-wrap gap-2">
        <ButtonLink href="/discover/report" size="sm" data-testid="profile-report-open">
          Open full report
        </ButtonLink>
        <ButtonLink href="/discover" variant="secondary" size="sm">
          Take it again
        </ButtonLink>
      </div>
    </section>
  );
}
