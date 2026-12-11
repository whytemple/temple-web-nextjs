"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CircleHelp, CreditCard, PhoneCall, TicketPercent, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/format";

type Item = { label: string; href: string | null; icon: LucideIcon };

// Sections without a page yet have no href: they show as "Soon" until their module lands.
const ITEMS: Item[] = [
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Courses", href: "/admin/courses", icon: BookOpen },
  { label: "Purchases", href: "/admin/purchases", icon: CreditCard },
  { label: "Callbacks", href: "/admin/callbacks", icon: PhoneCall },
  { label: "Coupons", href: "/admin/coupons", icon: TicketPercent },
  { label: "Help", href: "/admin/help", icon: CircleHelp },
];

const row = "flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-semibold";

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      <p className="mb-1.5 px-3 text-[11px] font-bold tracking-[0.16em] text-brand-300 uppercase">Manage</p>
      {ITEMS.map(({ label, href, icon: Icon }) =>
        href ? (
          <Link
            key={label}
            href={href}
            onClick={onNavigate}
            aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
            className={cn(
              row,
              "transition-colors",
              pathname === href || pathname.startsWith(`${href}/`)
                ? "bg-brand-800 text-sun-300"
                : "text-sun-500 hover:bg-brand-800 hover:text-sun-300",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </Link>
        ) : (
          <span key={label} aria-disabled="true" className={cn(row, "text-brand-300")}>
            <Icon className="size-[18px]" aria-hidden />
            <span className="flex-1">{label}</span>
            <span className="rounded-full bg-brand-800 px-2 py-0.5 text-[10px] font-bold tracking-wide text-brand-200 uppercase">
              Soon
            </span>
          </span>
        ),
      )}
    </nav>
  );
}
