import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/modules/content/service";

/**
 * The question list (accordion built on <details>, no client code). Used by the home page and /help; the text is plain
 * and rendered as text, never as HTML. `group` makes the items an exclusive group: opening one closes the others.
 */
export function FaqList({ items, group }: { items: Pick<FaqItem, "id" | "question" | "answer">[]; group: string }) {
  return (
    <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-3" data-testid="faq-list">
      {items.map((f, i) => (
        <details
          key={f.id}
          name={group}
          className="group rounded-[20px] border border-line bg-white transition-[border-color,box-shadow] duration-300 open:border-brand-200 open:shadow-lift hover:border-brand-200 [&_summary::-webkit-details-marker]:hidden"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 px-5.5 py-5 text-left text-[17px] font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
            <span
              aria-hidden
              className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-mist text-[13px] font-bold text-muted transition-colors group-open:bg-brand-100 group-open:text-brand-800"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="flex-1">{f.question}</span>
            <span
              aria-hidden
              className="grid size-9 flex-none place-items-center rounded-full bg-mist text-ink transition-[transform,background-color,color] duration-300 group-open:rotate-180 group-open:bg-brand-500 group-open:text-white motion-reduce:transition-none"
            >
              <ChevronDown className="size-5" />
            </span>
          </summary>
          <p className="px-5.5 pb-5.5 text-base leading-relaxed whitespace-pre-line text-body min-[641px]:pl-18">
            {f.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
