import Link from "next/link";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { BackLink } from "@/components/legal/back-link";
import { TocLink } from "@/components/legal/toc-link";
import { Eyebrow } from "@/components/ui/misc";
import { legal } from "@/config/legal";

// Shared layout for the legal pages, in the same frame as Help and Profile (1200px, same side padding): a Back link, the
// heading, then on desktop a sticky "On this page" column next to the text in a card; on a phone it folds into one row
// above the text. Server components, except the Back link and the jump links (client: they must not grow the history).

const linkClass = "font-semibold text-brand-600 underline underline-offset-2 hover:text-brand-800";

type SectionProps = { id?: string; number?: number; title: string; children: ReactNode };

/** The anchor of a section: its own id, else `s-<number>`. */
const idOf = (p: SectionProps) => p.id ?? (p.number ? `s-${p.number}` : undefined);

/** Reads the sections out of the page's children, so the contents list is never typed twice. */
function sectionsOf(children: ReactNode) {
  return Children.toArray(children)
    .filter((c): c is ReactElement<SectionProps> => isValidElement(c))
    .map((c) => c.props)
    .filter((p) => idOf(p) && p.title)
    .map((p) => ({ id: idOf(p)!, label: `${p.number ? `${p.number}. ` : ""}${p.title}` }));
}

function ContentsList({ items }: { items: { id: string; label: string }[] }) {
  return (
    <ol className="space-y-0.5">
      {items.map((s) => (
        <li key={s.id}>
          <TocLink
            id={s.id}
            className="flex min-h-9 items-center rounded-lg px-3 text-[13.5px] leading-snug text-body hover:bg-mist hover:text-brand-600"
          >
            {s.label}
          </TocLink>
        </li>
      ))}
    </ol>
  );
}

export function LegalPage({
  eyebrow,
  title,
  accent,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  const sections = sectionsOf(children);
  return (
    <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,48px)] py-8 sm:py-10">
      <BackLink />
      <header className="mt-3">
        <Eyebrow className="mb-3.5">{eyebrow}</Eyebrow>
        <h1 className="font-display text-[clamp(32px,4.2vw,52px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
          {title} <span className="text-brand-600">{accent}</span>
        </h1>
        <p className="mt-3 text-sm text-muted" data-testid="legal-updated">
          Last updated: {legal.effectiveDate}
        </p>
      </header>

      <div className="mt-8 lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-[clamp(32px,4vw,56px)]">
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
          {/* Phone: the contents fold away. Desktop: always open, below the page links. */}
          <details className="group rounded-2xl border border-line bg-white lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
              On this page
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-line px-1 py-2">
              <ContentsList items={sections} />
            </div>
          </details>
          <div className="hidden lg:block">
            <p className="mb-2 text-xs font-bold tracking-[1.2px] text-muted uppercase">On this page</p>
            <ContentsList items={sections} />
          </div>
        </aside>

        <article className="mt-6 min-w-0 rounded-[20px] border border-line bg-white px-5.5 py-7 sm:px-9 sm:py-10 lg:mt-0">
          {intro && <div className="mb-8">{intro}</div>}
          <div className="max-w-[760px] space-y-9">{children}</div>
        </article>
      </div>
    </div>
  );
}

export function LegalSection({ id, number, title, children }: SectionProps) {
  const anchor = idOf({ id, number, title, children });
  return (
    <section id={anchor} aria-labelledby={anchor ? `${anchor}-h` : undefined} className="scroll-mt-24">
      <h2
        id={anchor ? `${anchor}-h` : undefined}
        className="font-display text-[clamp(22px,2.4vw,28px)] leading-snug font-normal text-ink"
      >
        {number ? `${number}. ` : ""}
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-base leading-[1.7] text-body">{children}</div>
    </section>
  );
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-brand-600">{children}</ul>;
}

export function Callout({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <p className="rounded-2xl bg-brand-50 px-4.5 py-4 text-base leading-normal text-brand-700" data-testid={testId}>
      {children}
    </p>
  );
}

/** A link inside the text. Between legal pages it replaces the history entry, so Back still leaves the legal pages. */
export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  const legalPage = /^\/(terms|refund-policy|privacy)(#|$)/.test(href);
  return (
    <Link href={href} replace={legalPage} className={linkClass}>
      {children}
    </Link>
  );
}
