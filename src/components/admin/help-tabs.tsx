import Link from "next/link";
import { cn } from "@/lib/format";

// The two parts of the admin Help section: the FAQ and the team's contact details (E11-S4).
const TABS = [
  { key: "faq", label: "FAQ", href: "/admin/help" },
  { key: "contact", label: "Contact details", href: "/admin/help/contact" },
] as const;

export function HelpTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Help section" className="flex flex-wrap gap-2">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors",
            tab.key === current
              ? "bg-brand-700 text-white"
              : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-ink",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
