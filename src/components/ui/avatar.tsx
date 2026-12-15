import { User } from "lucide-react";
import { cn } from "@/lib/format";

/**
 * A round profile picture, or the first letter of the name on a brand-coloured circle when there is no picture (and a
 * person icon when there is no name yet). The picture is a short-lived signed storage link, so it is a plain `<img>`.
 * Decorative: the name is always written next to it.
 */
export function Avatar({
  url,
  name,
  className,
}: {
  url: string | null;
  name: string;
  /** Size and text size, for example `size-24 text-4xl`. */
  className?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-600 font-display font-medium text-white",
        className,
      )}
      data-testid="avatar"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage link: not an optimizable static asset
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      ) : initial ? (
        initial
      ) : (
        <User className="size-[45%]" strokeWidth={1.6} />
      )}
    </span>
  );
}
