import Link from "next/link";
import { Wordmark } from "@/components/ui/misc";
import { brand } from "@/config/brand";
import { helpline } from "@/config/helpline";
import { passName } from "@/config/pass";

// V5 footer, single-row form (D91), in the navbar's navy and gold: the wordmark, gold links, a faint gold rule.
// The legal pages (docs/specs/legal-pages.md): Terms also holds About Us.
const LINKS = [
  { href: "/help", label: "Help & FAQ" },
  { href: "/learn", label: "Courses" },
  { href: "/terms", label: "About & Terms" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/privacy", label: "Privacy" },
];

/** `pass`: the Phase 1B Pass screens are on (PASS_UI), so the Pass page leads the links. */
export function Footer({ pass = false }: { pass?: boolean }) {
  const links = pass ? [{ href: "/pass", label: passName }, ...LINKS] : LINKS;
  return (
    <footer className="border-t border-sun-500/30 bg-brand-700 text-brand-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-10 gap-y-2 px-4.5 py-8 sm:px-6 lg:px-8">
        <span className="mr-auto w-full sm:w-auto">
          <Wordmark className="text-2xl sm:text-[28px]" />
        </span>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-sun-500 transition-colors hover:text-sun-300"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="w-full text-[13px] text-brand-300 sm:w-auto">
          © 2026 {brand.name} · India{pass && " · Prices include GST"}
        </p>
        <p className="w-full border-t border-brand-600 pt-4 text-[13px] text-brand-200" data-testid="footer-helpline">
          {helpline.prompt}{" "}
          <a
            href={helpline.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-sun-500 underline underline-offset-2 hover:text-sun-300"
          >
            {helpline.name}
          </a>{" "}
          <a href={`tel:${helpline.phone}`} className="font-semibold text-sun-500 hover:text-sun-300">
            {helpline.phoneDisplay}
          </a>
        </p>
      </div>
    </footer>
  );
}
