import { ArrowRight, Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, LogoMark } from "@/components/ui/misc";
import { brand } from "@/config/brand";
import { listFaq } from "@/modules/content/service";
import { FaqList } from "./faq-list";

const FACTS = ["Career discovery is free during launch", "First lesson of every course is free"];

/**
 * The home page FAQ section (V5, D91). The questions are the team's, edited at /admin/help; with none visible the whole
 * section is left out. A database read, so the page wraps it in Suspense.
 */
export async function HomeFaq() {
  const items = await listFaq();
  if (items.length === 0) return null;
  return (
    <section id="faq" className="scroll-mt-20 border-y border-line bg-white py-18">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-[clamp(32px,5vw,72px)] px-[clamp(18px,4vw,48px)]">
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-6 self-start max-[860px]:gap-5.5 min-[861px]:sticky min-[861px]:top-24">
          <div>
            <Eyebrow className="mb-3.5">FAQ</Eyebrow>
            <h2 className="font-display text-[clamp(30px,3.8vw,46px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
              Questions, answered.
            </h2>
            <p className="mt-4 max-w-[380px] text-[clamp(16px,1.5vw,18px)] leading-relaxed text-body">
              What students and parents ask us most before they start.
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {FACTS.map((f) => (
              <li key={f} className="flex items-center gap-3 text-[15px] font-semibold text-ink">
                <i
                  aria-hidden
                  className="grid size-7 flex-none place-items-center rounded-full bg-brand-100 not-italic"
                >
                  <Check className="size-4 text-brand-600" strokeWidth={2.5} />
                </i>
                {f}
              </li>
            ))}
          </ul>
          <div className="relative isolate flex flex-col gap-4.5 overflow-hidden rounded-3xl bg-brand-950 p-6 text-white">
            <span
              aria-hidden
              className="absolute -top-20 -right-20 -z-10 size-60 rounded-full bg-[radial-gradient(circle,var(--color-brand-400)_0%,transparent_70%)] opacity-45"
            />
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden
                className="relative grid size-[46px] flex-none place-items-center rounded-full bg-white ring-4 ring-brand-300/35"
              >
                <LogoMark className="size-6" />
                <i className="absolute right-0 bottom-px size-[11px] rounded-full border-2 border-brand-950 bg-success" />
              </span>
              <span>
                <b className="block text-[17px]">Still curious?</b>
                <span className="text-sm text-white/75">{brand.guideName}, our career guide, answers in seconds.</span>
              </span>
            </div>
            <ButtonLink href="/discover" variant="light" className="self-start">
              Ask {brand.guideName} — free <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
        </div>

        <FaqList items={items} group="home-faq" />
      </div>
    </section>
  );
}
