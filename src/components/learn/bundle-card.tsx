import { Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCourse } from "@/modules/catalog/courses";
import type { Bundle } from "@/modules/catalog/service";
import { cn, formatPrice } from "@/lib/format";
import { cta } from "@/lib/analytics-names";

/**
 * A fixed bundle (D86): its courses, its price with the list price struck through, and a button that opens the same
 * checkout modal as a single course. The price shown is the catalog's; the server prices the order again on Pay.
 */
export function BundleCard({ bundle, onBuy, className }: { bundle: Bundle; onBuy: () => void; className?: string }) {
  const courses = bundle.courseSlugs.flatMap((slug) => getCourse(slug) ?? []);
  return (
    <article
      data-testid="bundle-card"
      className={cn("flex flex-col gap-4 rounded-[20px] border border-line bg-white p-5", className)}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-sun-100 text-sun-700">
          <Layers className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[1.2px] text-brand-600 uppercase">
            Bundle · {courses.length} courses
          </p>
          <h3 className="mt-0.5 text-[19px] leading-tight font-semibold text-ink">{bundle.title}</h3>
          <p className="mt-1 text-sm leading-normal text-body">{bundle.tagline}</p>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm text-body">
        {courses.map((c) => (
          <li key={c.slug} className="flex gap-2">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-600" />
            {c.title}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <span className="mr-auto font-display text-[22px] leading-tight font-medium text-ink">
          {formatPrice(bundle.price)}
        </span>
        <Button {...cta("bundle_buy")} size="sm" onClick={onBuy}>
          Get the bundle
        </Button>
      </div>
    </article>
  );
}
