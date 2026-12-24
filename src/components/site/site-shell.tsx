import { Suspense } from "react";
import { PassUiProvider } from "@/components/pass/pass-ui-context";
import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { NavbarSession } from "@/components/site/navbar-session";
import { OfferBar } from "@/components/site/offer-bar";
import { passUiOn } from "@/config/pass-ui";

// The learner-facing frame: offer bar, navbar, page, footer. Used by the (public), (learner) and (quiz) route groups.
// The admin area has its own shell and must not show the public navbar or footer. The offer bar is request-time data
// (D108), so it streams in after the shell; with no bar, nothing is shown. PASS_UI (display only) switches on the
// Phase 1B Pass screens everywhere inside the frame.
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pass = passUiOn();
  return (
    <PassUiProvider on={pass}>
      <Suspense fallback={null}>
        <OfferBar />
      </Suspense>
      <Suspense fallback={<Navbar session={null} />}>
        <NavbarSession />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Footer pass={pass} />
    </PassUiProvider>
  );
}
