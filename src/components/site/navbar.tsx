"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Menu, X } from "lucide-react";
import { UserMenu, useLogout } from "@/components/site/user-menu";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/misc";
import { brand } from "@/config/brand";
import { cta, type CtaId } from "@/lib/analytics-names";
import { cn } from "@/lib/format";
import type { SessionView } from "@/modules/auth/types";

// V5 header (D91): Career Discovery, Courses, My Learning, then Log in or the account menu.
// The saved report is reached from Career Discovery and the My TEMPLE card (E5-S4), so it has no nav link.
// My Learning shows no course count until purchases come from the server (commerce): the old count read this
// browser's demo storage, so on a shared device it showed someone else's purchases.
const LINKS: { href: string; label: string; exact?: boolean; cta: CtaId }[] = [
  { href: "/discover", label: "Career Discovery", exact: true, cta: "nav_discover" },
  { href: "/learn", label: "Courses", cta: "nav_courses" },
  { href: "/my-self", label: "My Learning", cta: "nav_my_learning" },
];

function NavLinks({
  pathname,
  onNavigate,
  vertical,
}: {
  pathname?: string;
  onNavigate?: () => void;
  vertical?: boolean;
}) {
  return (
    <>
      {LINKS.map((link) => {
        const active =
          pathname === link.href || (!link.exact && link.href !== "/" && pathname?.startsWith(link.href + "/"));
        return (
          <Link
            {...cta(link.cta)}
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 font-semibold transition-colors hover:text-brand-600",
              vertical ? "rounded-[14px] px-4 text-base" : "text-[15px]",
              active ? "text-brand-600" : "text-ink",
              vertical && active && "bg-brand-50",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

function ActiveNavLinks(props: { onNavigate?: () => void; vertical?: boolean }) {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} {...props} />;
}

export function Navbar({ session }: { session: SessionView | null }) {
  const [open, setOpen] = useState(false);
  const { run: runLogout, pending: loggingOut } = useLogout();
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const [menuTop, setMenuTop] = useState(72);

  // While the phone menu is open: the page behind it does not scroll, Escape closes it (focus goes back to the
  // button), and it closes by itself if the window grows to the desktop layout.
  useEffect(() => {
    if (!open) return;
    const { body, documentElement: root } = document;
    const previous = { body: body.style.overflow, root: root.style.overflow };
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const onResize = () => desktop.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);
    return () => {
      body.style.overflow = previous.body;
      root.style.overflow = previous.root;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <>
      {/* Dims the page under the open phone menu; a tap on it closes the menu. */}
      <AnimatePresence>
        {open && (
          <m.div
            key="menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-ink/40 md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
        )}
      </AnimatePresence>
      <header ref={header} className="sticky top-0 z-50 border-b border-line bg-white">
        <nav
          className="mx-auto flex max-w-7xl items-center gap-3 px-4.5 py-2.5 sm:px-6 md:gap-7 lg:px-8"
          aria-label="Main"
        >
          <Link
            href="/"
            aria-label={`${brand.name} home`}
            className="mr-auto inline-flex min-h-11 shrink-0 items-center"
          >
            <Logo preload className="h-8 sm:h-9" />
          </Link>

          <div className="hidden items-center gap-5.5 md:flex">
            <Suspense fallback={<NavLinks />}>
              <ActiveNavLinks />
            </Suspense>
          </div>

          {session ? (
            <span className="hidden md:block">
              <UserMenu session={session} />
            </span>
          ) : (
            <Link
              {...cta("nav_login")}
              href="/login"
              className="hidden min-h-11 items-center text-[15px] font-semibold text-ink transition-colors hover:text-brand-600 md:inline-flex"
            >
              Log in
            </Link>
          )}

          <button
            ref={menuButton}
            type="button"
            className="-mr-1.5 grid size-11 place-items-center rounded-full text-ink hover:bg-mist md:hidden"
            onClick={() => {
              // The offer bar above the header can push the menu down; measure where the header ends so the menu's
              // height cap leaves its bottom (Log out) on screen.
              if (!open) setMenuTop(header.current?.getBoundingClientRect().bottom ?? 72);
              setOpen((o) => !o);
            }}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </nav>

        <AnimatePresence>
          {open && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              id="mobile-menu"
              className="overflow-hidden border-t border-line bg-white md:hidden"
            >
              {/* scrolls inside itself on short phones, since the page behind is locked */}
              <div
                style={{ maxHeight: `calc(100dvh - ${Math.ceil(menuTop)}px)` }}
                className="flex flex-col gap-1 overflow-y-auto overscroll-contain px-4.5 py-4"
              >
                <Suspense fallback={<NavLinks vertical onNavigate={() => setOpen(false)} />}>
                  <ActiveNavLinks vertical onNavigate={() => setOpen(false)} />
                </Suspense>
                {session ? (
                  <div className="mt-3 rounded-[20px] border border-line bg-paper p-3">
                    <p className="text-sm text-muted">
                      Logged in as <span className="font-semibold text-ink">{session.name || session.phoneMasked}</span>
                      {session.role === "admin" && " (admin)"}
                    </p>
                    {session.role === "admin" && (
                      <ButtonLink href="/admin" variant="ghost" className="mt-1 w-full" onClick={() => setOpen(false)}>
                        Admin
                      </ButtonLink>
                    )}
                    <Button
                      variant="secondary"
                      className="mt-2 w-full"
                      onClick={() => {
                        setOpen(false);
                        runLogout();
                      }}
                      disabled={loggingOut}
                    >
                      {loggingOut ? "Logging out…" : "Log out"}
                    </Button>
                  </div>
                ) : (
                  <ButtonLink {...cta("nav_login")} href="/login" className="mt-3" onClick={() => setOpen(false)}>
                    Log in
                  </ButtonLink>
                )}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
