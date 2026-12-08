// Browser side of a video thumbnail (docs/specs/admin-redesign.md, R2). While the uploader opens the chosen file to
// read its length, it also grabs one frame: seek to about 10%, draw it into a 640x360 canvas, save as JPEG. Everything
// here is a bonus and fails soft: no thumbnail never blocks the upload, and the length still comes back.
import {
  CUSTOM_THUMBNAIL_HEIGHT,
  CUSTOM_THUMBNAIL_WIDTH,
  THUMBNAIL_HEIGHT,
  THUMBNAIL_MAX_BYTES,
  THUMBNAIL_WIDTH,
  coverCrop,
  thumbnailSeekSec,
} from "@/modules/catalog/thumbnail-rules";

export type VideoProbe = {
  /** Whole seconds, at least 1, or null when this browser cannot read the file. */
  durationSec: number | null;
  /** A JPEG of one frame, or null (could not be decoded, took too long, or came out too big). */
  thumbnail: Blob | null;
};

const CAPTURE_TIMEOUT_MS = 6000;
const QUALITIES = [0.8, 0.6, 0.4]; // try again smaller until it fits the 300 KB limit

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    } catch {
      resolve(null);
    }
  });
}

/** Draws the current frame and returns a JPEG within the size limit, or null. */
async function frameToJpeg(probe: HTMLVideoElement): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = THUMBNAIL_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context || probe.videoWidth <= 0 || probe.videoHeight <= 0) return null;
  const { sx, sy, sw, sh } = coverCrop(probe.videoWidth, probe.videoHeight, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
  context.drawImage(probe, sx, sy, sw, sh, 0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
  for (const quality of QUALITIES) {
    const blob = await canvasToJpeg(canvas, quality);
    if (blob && blob.size > 0 && blob.size <= THUMBNAIL_MAX_BYTES && blob.type === "image/jpeg") return blob;
  }
  return null;
}

/** Waits for the seek to land, with a time limit so a stuck decoder cannot hold the upload. */
function seekTo(probe: HTMLVideoElement, seconds: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(false), CAPTURE_TIMEOUT_MS);
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      probe.onseeked = null;
      probe.onerror = null;
      resolve(ok);
    };
    probe.onseeked = () => finish(true);
    probe.onerror = () => finish(false);
    probe.currentTime = seconds;
  });
}

/**
 * Opens the file once: reads the length and, if it can decode a frame, captures the thumbnail. Never throws. The length
 * is the part that matters to the uploader; the thumbnail is best effort.
 */
export function probeVideo(file: Blob): Promise<VideoProbe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    let durationSec: number | null = null;
    const done = (thumbnail: Blob | null) => {
      URL.revokeObjectURL(url);
      probe.removeAttribute("src");
      probe.load();
      resolve({ durationSec, thumbnail });
    };
    probe.preload = "auto";
    probe.muted = true;
    probe.playsInline = true;
    probe.onerror = () => done(null);
    probe.onloadedmetadata = async () => {
      if (Number.isFinite(probe.duration)) durationSec = Math.max(1, Math.round(probe.duration));
      if (durationSec === null) return done(null);
      try {
        const landed = await seekTo(probe, thumbnailSeekSec(probe.duration));
        done(landed ? await frameToJpeg(probe) : null);
      } catch {
        done(null);
      }
    };
    probe.src = url;
  });
}

/**
 * Turns a picture the admin chose (PNG, JPG or WebP, any size) into the lesson thumbnail: a centred 16:9 crop shrunk to
 * 1280x720 and saved as JPEG within the size limit. Null when the browser cannot read the picture or it cannot be made
 * small enough. A transparent PNG gets a white background (JPEG has no transparency).
 */
export async function imageToThumbnail(file: Blob): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = CUSTOM_THUMBNAIL_WIDTH;
    canvas.height = CUSTOM_THUMBNAIL_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context || bitmap.width <= 0 || bitmap.height <= 0) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const { sx, sy, sw, sh } = coverCrop(bitmap.width, bitmap.height, canvas.width, canvas.height);
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const blob = await canvasToJpeg(canvas, quality);
      if (blob && blob.size > 0 && blob.size <= THUMBNAIL_MAX_BYTES && blob.type === "image/jpeg") return blob;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
