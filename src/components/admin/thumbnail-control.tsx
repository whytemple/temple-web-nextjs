"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resetLessonThumbnailAction } from "@/modules/catalog/actions";
import type { LessonView } from "@/modules/catalog/types";
import { uploadLessonThumbnail } from "./upload-client";

/**
 * Choose a lesson's own thumbnail, or go back to the frame captured from its video. The picture is cropped to 16:9 in
 * the browser and goes straight to storage; the thumbnail changes only after the server has seen the file, so a failed
 * upload leaves the current one alone. Learners see this picture in the lesson list.
 */
export function LessonThumbnailControl({ lesson }: { lesson: Pick<LessonView, "id" | "hasCustomThumbnail"> }) {
  const router = useRouter();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null); // 0 to 1 while uploading
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null || resetting;

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProgress(0);
    const result = await uploadLessonThumbnail({ lessonId: lesson.id, file, onProgress: setProgress });
    setProgress(null);
    if (input.current) input.current.value = ""; // so choosing the same file again still fires
    if (!result.ok) return setError(result.message);
    router.refresh();
  }

  async function reset() {
    setError(null);
    setResetting(true);
    try {
      const result = await resetLessonThumbnailAction({ lessonId: lesson.id });
      if (!result.ok) return setError("Could not go back to the video frame. Try again.");
      router.refresh();
    } catch {
      setError("Could not go back to the video frame. Try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2" data-testid="thumbnail-control">
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => void choose(e.target.files?.[0])}
          disabled={busy}
          data-testid="thumbnail-input"
        />
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          <ImageIcon className="size-4" aria-hidden />
          {progress !== null ? "Uploading…" : lesson.hasCustomThumbnail ? "Replace thumbnail" : "Change thumbnail"}
        </Button>
        {lesson.hasCustomThumbnail && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void reset()} data-testid="thumbnail-reset">
            Use video frame
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">
        {lesson.hasCustomThumbnail
          ? "Learners see your picture."
          : "Learners see a frame from the video. Choose a picture to replace it."}{" "}
        PNG, JPG or WebP, shown cropped to 16:9.
      </p>
      {progress !== null && (
        <div
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="h-2 w-full max-w-60 overflow-hidden rounded-full bg-mist"
        >
          <div className="h-full bg-brand-600" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-danger" data-testid="thumbnail-error">
          {error}
        </p>
      )}
    </div>
  );
}
