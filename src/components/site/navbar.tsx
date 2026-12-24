"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Menu, X } from "lucide-react";
import { UserMenu, useLogout } from "@/components/site/user-menu";
import { Button, ButtonLink } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/misc";
import { usePassUi } from "@/components/pass/pass-ui-context";
import { brand } from "@/config/brand";
import { passName, passPrices, rs } from "@/config/pass";
import { cn } from "@/lib/format";
import type { SessionView } from "@/modules/auth/types";

// V5 header (D91): Career Discovery, Courses, My Learning, then Log in or the account menu.
// The saved report is reached from Career Discovery and the My TEMPLE card (E5-S4), so it has no nav link.
// My Learning shows no course count until purchases come from the server (commerce): the old count read this
// browser's demo storage, so on a shared device it showed someone else's purchases.
// With the Phase 1B Pass screens on (PASS_UI), the Pass has one entry: the gold pill at the end of the bar (on phones
// too, beside the menu button). It opens the Pass page, which holds the prices and the buy button. My Learning shows
// only once logged in.
type NavLink = { href: string; label: string; exact?: boolean };
const LINKS: NavLink[] = [
  { href: "/discover", label: "Career Discovery", exact: true },
  { href: "/learn", label: "Courses" },
  { href: "/my-self", label: "My Learning" },
];
const passLinks = (loggedIn: boolean): NavLink[] => [
  { href: "/discover", label: "Career Discovery", exact: true },
  { href: "/learn", label: "Courses" },
  ...(loggedIn ? [{ href: "/my-self", label: "My Learning" }] : []),
];

function NavLinks({
  links = LINKS,
  pathname,
  onNavigate,
  vertical,
}: {
  links?: NavLink[];
  pathname?: string;
  onNavigate?: () => void;
  vertical?: boolean;
}) {
  return (
    <>
      {links.map((link) => {
        const active =
          pathname === link.href || (!link.exact && link.href !== "/" && pathname?.startsWith(link.href + "/"));
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 font-semibold transition-colors hover:text-sun-300",
              vertical ? "rounded-[14px] px-4 text-base" : "text-[15px]",
              active ? "text-sun-300 underline decoration-sun-500 decoration-2 underline-offset-8" : "text-sun-500",
              vertical && active && "bg-brand-800 underline-offset-4",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

function ActiveNavLinks(props: { links: NavLink[]; onNavigate?: () => void; vertical?: boolean }) {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} {...props} />;
}

export function Navbar({ session }: { session: SessionView | null }) {
  const [open, setOpen] = useState(false);
  const pass = usePassUi();
  const links = pass ? passLinks(session !== null) : LINKS;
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
      <header ref={header} className="sticky top-0 z-50 border-b border-sun-500/30 bg-brand-700 shadow-lift">
        <nav
          className="mx-auto flex max-w-7xl items-center gap-3 px-4.5 py-2.5 sm:px-6 md:gap-7 lg:px-8"
          aria-label="Main"
        >
          <Link
            href="/"
            aria-label={`${brand.name} home`}
            className="mr-auto inline-flex min-h-11 shrink-0 items-center"
          >
            <Wordmark className="text-2xl sm:text-[28px]" />
          </Link>

          <div className="hidden items-center gap-5.5 md:flex">
            <Suspense fallback={<NavLinks links={links} />}>
              <ActiveNavLinks links={links} />
            </Suspense>
          </div>

          {session ? (
            <span className="hidden md:block">
              <UserMenu session={session} />
            </span>
          ) : (
            <Link
              href="/login"
              className="hidden min-h-11 items-center text-[15px] font-semibold text-sun-500 transition-colors hover:text-sun-300 md:inline-flex"
            >
              Log in
            </Link>
          )}
          {pass && (
            <ButtonLink href="/pass" variant="sun" size="sm" data-testid="nav-pass">
              {passName}
              {/* The new-learner price, for visitors only: a logged-in learner may already hold a Pass. */}
              {!session && (
                <span className="hidden rounded-full bg-brand-900 px-2 py-0.5 text-xs font-extrabold text-sun-300 lg:inline">
                  {rs(passPrices.yearlyNewLearner)}
                </span>
              )}
            </ButtonLink>
          )}

          <button
            ref={menuButton}
            type="button"
            className="-mr-1.5 grid size-11 place-items-center rounded-full text-sun-500 hover:bg-brand-800 md:hidden"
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
              className="overflow-hidden border-t border-brand-800 bg-brand-700 md:hidden"
            >
              {/* scrolls inside itself on short phones, since the page behind is locked */}
              <div
                style={{ maxHeight: `calc(100dvh - ${Math.ceil(menuTop)}px)` }}
                className="flex flex-col gap-1 overflow-y-auto overscroll-contain px-4.5 py-4"
              >
                <Suspense fallback={<NavLinks links={links} vertical onNavigate={() => setOpen(false)} />}>
                  <ActiveNavLinks links={links} vertical onNavigate={() => setOpen(false)} />
                </Suspense>
                {session ? (
                  <div className="mt-3 rounded-[20px] border border-brand-600 bg-brand-800 p-3">
                    <p className="text-sm text-brand-200">
                      Logged in as{" "}
                      <span className="font-semibold text-sun-500">{session.name || session.phoneMasked}</span>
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
                  <ButtonLink href="/login" className="mt-3" onClick={() => setOpen(false)}>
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
