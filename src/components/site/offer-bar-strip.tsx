import { Gift } from "lucide-react";
import { CopyCode } from "@/components/site/copy-code";
import type { OfferBarView } from "@/modules/commerce/types";

// V5 offer bar (D108): a near-black (ink) strip above the header. Presentational only, shared by the site (offer-bar.tsx)
// and the admin's live preview (offer-bar-form.tsx), so the two cannot drift apart. The admin's texts are rendered as
// plain text (React escapes them). Container queries instead of screen breakpoints: the strip is full width on the site,
// so it looks the same there, and the admin's 375px preview shows the phone layout even on a desktop screen.
// The code is advertised and copied, never applied for the learner (D84).
export function OfferBarStrip({ leadText, highlight, code, lastDay }: OfferBarView) {
  return (
    <div className="@container bg-sun-500 text-brand-900 print:hidden" data-testid="offer-bar">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-4.5 py-2 text-center text-sm font-semibold @min-[40rem]:px-6 @min-[64rem]:px-8">
        <Gift className="hidden size-4.5 shrink-0 @min-[40rem]:block" aria-hidden />
        <span className="min-w-0 break-words">
          {leadText} <b className="font-extrabold">{highlight}</b> with code
        </span>
        <CopyCode code={code} note={`ends ${lastDay}`} />
      </div>
    </div>
  );
}
