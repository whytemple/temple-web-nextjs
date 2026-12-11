import Link from "next/link";
import { ArrowLeft, Menu } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { LogoutButton } from "@/components/admin/logout-button";
import { Wordmark } from "@/components/ui/misc";
import type { SessionView } from "@/modules/auth/types";

function Account({ session }: { session: SessionView }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-brand-800 p-3 ring-1 ring-brand-600">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full bg-sun-500 font-bold text-brand-900"
        aria-hidden
      >
        {(session.name || "A").charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-sun-300">{session.name || session.phoneMasked}</p>
        <p className="text-xs text-brand-200">Administrator</p>
      </div>
      <LogoutButton />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-sun-500 hover:bg-brand-800 hover:text-sun-300"
    >
      <ArrowLeft className="size-4" aria-hidden /> Back to the learner site
    </Link>
  );
}

// The admin frame: a fixed sidebar on desktop, a compact top bar with a menu on phones.
// It replaces the public navbar and footer (see src/app/(admin)/layout.tsx).
export function AdminShell({ session, children }: { session: SessionView; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-paper text-ink lg:flex-row print:bg-white">
      <aside className="hidden w-64 shrink-0 flex-col gap-7 border-r border-sun-500/30 bg-brand-700 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen print:hidden!">
        <div className="flex items-center justify-between px-2">
          <Wordmark className="text-xl" />
          <span className="rounded-full bg-sun-500 px-2.5 py-1 text-[11px] font-bold text-brand-900">Admin</span>
        </div>
        <AdminNav />
        <div className="mt-auto flex flex-col gap-3">
          <BackLink />
          <Account session={session} />
        </div>
      </aside>

      <header className="border-b border-sun-500/30 bg-brand-700 lg:hidden print:hidden">
        <details className="group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between px-4 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-3">
              <Wordmark className="text-xl" />
              <span className="rounded-full bg-sun-500 px-2.5 py-1 text-[11px] font-bold text-brand-900">Admin</span>
            </span>
            <span className="grid size-11 place-items-center rounded-full text-sun-500 group-open:bg-brand-800">
              <Menu className="size-5" aria-hidden />
              <span className="sr-only">Menu</span>
            </span>
          </summary>
          <div className="flex flex-col gap-4 border-t border-brand-800 p-4">
            <AdminNav />
            <BackLink />
            <Account session={session} />
          </div>
        </details>
      </header>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 print:p-0">{children}</main>
    </div>
  );
}
