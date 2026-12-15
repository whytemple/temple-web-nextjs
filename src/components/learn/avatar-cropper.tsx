"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_ZOOM, MIN_ZOOM, clampOffset, sourceRect, type Offset, type Size } from "./crop-math";

// The "adjust your photo" step, as on professional sites: the chosen picture sits behind a round window. Drag to move
// it, slide (or press + and -) to zoom, then Save. Only what is inside the circle is kept: it is drawn to a 512px square
// JPEG here in the browser (phone photos lose their location data this way) and handed to `onSave`. Nothing leaves the
// browser until then. Keyboard: arrow keys move the picture when the window is focused.

const VIEW = 280; // the window, in screen pixels
const OUT = 512; // the saved picture, in pixels
const NUDGE = 12;
const ZOOM_STEP = 0.1;

export function AvatarCropper({
  file,
  saving,
  onCancel,
  onSave,
}: {
  file: File;
  saving: boolean;
  onCancel: () => void;
  onSave: (picture: Blob) => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; from: Offset } | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  // The picture is read from the learner's own file through a temporary local address, freed when the step closes.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      imageRef.current = probe;
      setSize({ w: probe.naturalWidth, h: probe.naturalHeight });
      setSrc(url);
    };
    probe.onerror = () => setFailed(true);
    probe.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const move = (next: Offset, z = zoom) => size && setOffset(clampOffset(next, size, VIEW, z));
  const zoomTo = (value: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    setZoom(z);
    if (size) setOffset((o) => clampOffset(o, size, VIEW, z));
  };

  function save() {
    const img = imageRef.current;
    if (!img || !size) return;
    const { sx, sy, size: side } = sourceRect(offset, size, VIEW, zoom);
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const context = canvas.getContext("2d");
    if (!context) return setFailed(true);
    context.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
    canvas.toBlob((blob) => (blob ? onSave(blob) : setFailed(true)), "image/jpeg", 0.9);
  }

  const scale = size ? (VIEW / Math.min(size.w, size.h)) * zoom : 1;

  return (
    <div className="flex flex-col items-center gap-5 p-6 sm:p-8" data-testid="avatar-cropper">
      <div className="w-full pr-8">
        <h2 className="font-display text-2xl font-normal text-ink">Adjust your photo</h2>
        <p className="mt-1 text-sm text-muted">Drag to move it, and zoom so your face fits the circle.</p>
      </div>

      {failed ? (
        <p role="alert" className="py-10 text-center text-sm text-danger">
          We could not read that picture. Please go back and choose a different one.
        </p>
      ) : (
        <>
          <div
            role="group"
            tabIndex={0}
            aria-label="Photo position. Drag, or use the arrow keys, to move the picture."
            className="relative touch-none overflow-hidden rounded-2xl bg-mist outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            style={{ width: VIEW, height: VIEW, cursor: size ? "grab" : "progress" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, from: offset };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              move({
                x: drag.current.from.x + e.clientX - drag.current.x,
                y: drag.current.from.y + e.clientY - drag.current.y,
              });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => zoomTo(zoom - e.deltaY * 0.002)}
            onKeyDown={(e) => {
              const step: Record<string, Offset> = {
                ArrowLeft: { x: NUDGE, y: 0 },
                ArrowRight: { x: -NUDGE, y: 0 },
                ArrowUp: { x: 0, y: NUDGE },
                ArrowDown: { x: 0, y: -NUDGE },
              };
              const delta = step[e.key];
              if (!delta) return;
              e.preventDefault();
              move({ x: offset.x + delta.x, y: offset.y + delta.y });
            }}
          >
            {src && size && (
              // eslint-disable-next-line @next/next/no-img-element -- a local object URL of the learner's own file
              <img
                src={src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{
                  width: size.w * scale,
                  height: size.h * scale,
                  left: VIEW / 2 + offset.x - (size.w * scale) / 2,
                  top: VIEW / 2 + offset.y - (size.h * scale) / 2,
                }}
              />
            )}
            {/* The round window: everything outside the circle is dimmed. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-ink/55 [mask-image:radial-gradient(circle_closest-side,transparent_calc(100%-1px),black_100%)] [-webkit-mask-image:radial-gradient(circle_closest-side,transparent_calc(100%-1px),black_100%)]"
            />
            <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/90" />
          </div>

          <div className="flex w-full max-w-70 items-center gap-3">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => zoomTo(zoom - ZOOM_STEP * 2)}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <input
              type="range"
              aria-label="Zoom"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => zoomTo(Number(e.target.value))}
              className="h-11 min-w-0 flex-1 accent-brand-600"
              data-testid="avatar-zoom"
            />
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => zoomTo(zoom + ZOOM_STEP * 2)}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-ink"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </>
      )}

      <div className="flex w-full flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || !size || failed} data-testid="avatar-save" data-autofocus>
          {saving ? "Saving…" : "Save photo"}
        </Button>
      </div>
    </div>
  );
}
