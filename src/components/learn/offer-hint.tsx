import { Tag } from "lucide-react";
import { cn, formatPaise } from "@/lib/format";
import type { Offer } from "@/modules/commerce/types";

/** "Get it for ₹X with code Y": a hint only. The code is applied at checkout, never automatically (D84). */
export function OfferHint({ offer, className }: { offer: Offer; className?: string }) {
  return (
    <p
      data-testid="offer-hint"
      className={cn("flex items-center gap-1.5 text-[13px] leading-snug text-success", className)}
    >
      <Tag className="size-3.5 shrink-0" aria-hidden />
      <span>
        Get it for <strong className="font-bold">{formatPaise(offer.amountPaise)}</strong> with code{" "}
        <strong className="font-bold tracking-wide">{offer.code}</strong>
      </span>
    </p>
  );
}
