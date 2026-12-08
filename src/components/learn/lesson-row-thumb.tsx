import { Lock, Play } from "lucide-react";
import { formatClock } from "@/lib/format";

/**
 * The small 16:9 picture on a lesson row of the course list, like a playlist. The admin's own picture, else a frame
 * from the video, else a plain tile with a play icon. A locked lesson is dimmed with a lock on top. Decoration only:
 * the title next to it names the lesson.
 */
export function LessonRowThumb({
  url,
  durationSec,
  locked,
}: {
  url: string | null;
  durationSec: number | null;
  locked: boolean;
}) {
  return (
    <span
      aria-hidden
      data-testid="lesson-row-thumb"
      className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-brand-800 ring-1 ring-line sm:w-32"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage link: not an optimizable static asset
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-sun-500">
          <Play className="size-5 fill-current" />
        </span>
      )}
      {locked && (
        <span className="absolute inset-0 grid place-items-center bg-ink/50 text-white">
          <Lock className="size-4" />
        </span>
      )}
      {durationSec ? (
        <span className="absolute right-1 bottom-1 rounded-md bg-ink/80 px-1.5 text-[11px] leading-5 font-semibold text-white">
          {formatClock(durationSec)}
        </span>
      ) : null}
    </span>
  );
}
