"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Testimonial } from "@/content/testimonials";

// "Ask the leaders we've trained" carousel. The only client code on the home page besides the course cards: two arrow buttons
// that scroll a CSS scroll-snap rail. The testimonials are real and live in `src/content/testimonials.ts`.

const arrowClass =
  "grid size-12 place-items-center rounded-full border-[1.5px] border-line-strong bg-white text-ink transition-colors hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

export function TestimonialRail({ testimonials, children }: { testimonials: Testimonial[]; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const scroll = (dir: -1 | 1) => rail.current?.scrollBy({ left: dir * 380, behavior: "smooth" });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        {children}
        <div className="flex gap-2.5 max-sm:hidden">
          <button type="button" aria-label="Previous testimonials" onClick={() => scroll(-1)} className={arrowClass}>
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <button type="button" aria-label="Next testimonials" onClick={() => scroll(1)} className={arrowClass}>
            <ArrowRight className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <div
        ref={rail}
        tabIndex={0}
        role="region"
        aria-label="Testimonials"
        className="no-scrollbar -mx-1 mt-9 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pt-1 pb-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        {testimonials.map((t) => (
          <figure
            key={t.name}
            className="flex w-[clamp(280px,82vw,360px)] flex-none snap-start flex-col gap-5 rounded-3xl border border-line bg-white p-6 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift motion-reduce:transition-none"
          >
            <span aria-hidden className="-mb-2 block font-display text-6xl leading-[0.5] text-brand-600">
              “
            </span>
            <blockquote className="text-base leading-[1.6] text-ink">{t.quote}</blockquote>
            <figcaption className="mt-auto flex items-center gap-3.5 border-t border-mist pt-5">
              <Image
                src={t.photo}
                alt=""
                width={56}
                height={56}
                sizes="56px"
                className="size-14 flex-none rounded-full object-cover"
              />
              <span className="flex flex-col">
                <span className="text-[15px] font-bold text-ink">{t.name}</span>
                <span className="mt-0.5 text-[13px] leading-snug text-muted">{t.role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
