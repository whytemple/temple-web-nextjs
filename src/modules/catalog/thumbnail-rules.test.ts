import { describe, expect, it } from "vitest";
import {
  THUMBNAIL_MAX_BYTES,
  coverCrop,
  thumbnailSeekSec,
  isLessonThumbnailKeyFor,
  isThumbnailKeyFor,
  lessonThumbnailKey,
  thumbnailContentTypeOf,
  thumbnailKey,
  validateThumbnail,
} from "./thumbnail-rules";

const ID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("validateThumbnail", () => {
  it("accepts jpeg and webp up to the limit", () => {
    expect(validateThumbnail({ contentType: "image/jpeg", sizeBytes: 1000 })).toEqual({
      ok: true,
      contentType: "image/jpeg",
      extension: "jpg",
    });
    expect(validateThumbnail({ contentType: " IMAGE/WEBP ", sizeBytes: THUMBNAIL_MAX_BYTES })).toMatchObject({
      ok: true,
      extension: "webp",
    });
  });
  it("refuses other types, empty, and oversized files", () => {
    for (const contentType of ["image/png", "image/svg+xml", "text/html", ""]) {
      expect(validateThumbnail({ contentType, sizeBytes: 100 })).toEqual({ ok: false, code: "file_type_not_allowed" });
    }
    expect(validateThumbnail({ contentType: "image/jpeg", sizeBytes: 0 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(validateThumbnail({ contentType: "image/jpeg", sizeBytes: 1.5 })).toEqual({
      ok: false,
      code: "invalid_input",
    });
    expect(validateThumbnail({ contentType: "image/jpeg", sizeBytes: THUMBNAIL_MAX_BYTES + 1 })).toEqual({
      ok: false,
      code: "file_too_large",
    });
  });
});

describe("thumbnail keys", () => {
  it("builds one folder per video and recognises only its own key", () => {
    expect(thumbnailKey(ID, "jpg")).toBe(`thumbnails/${ID}/thumb.jpg`);
    expect(isThumbnailKeyFor(ID, thumbnailKey(ID, "jpg"))).toBe(true);
    expect(isThumbnailKeyFor(ID, thumbnailKey(ID, "webp"))).toBe(true);
    expect(isThumbnailKeyFor(ID, thumbnailKey(OTHER, "jpg"))).toBe(false);
    expect(isThumbnailKeyFor(ID, `thumbnails/${ID}/../x/thumb.jpg`)).toBe(false);
    expect(isThumbnailKeyFor(ID, `thumbnails/${ID}/thumb.png`)).toBe(false);
    expect(isThumbnailKeyFor(ID, `covers/x/${ID}/thumb.jpg`)).toBe(false);
  });
  it("finds the content type from the key", () => {
    expect(thumbnailContentTypeOf(thumbnailKey(ID, "jpg"))).toBe("image/jpeg");
    expect(thumbnailContentTypeOf(thumbnailKey(ID, "webp"))).toBe("image/webp");
    expect(thumbnailContentTypeOf("x.png")).toBeUndefined();
  });
});

describe("thumbnailSeekSec", () => {
  it("is about 10% in, between 1 and 10 seconds", () => {
    expect(thumbnailSeekSec(60)).toBe(6);
    expect(thumbnailSeekSec(600)).toBe(10); // long video: capped
    expect(thumbnailSeekSec(15)).toBe(1.5);
    expect(thumbnailSeekSec(5)).toBe(1); // the first second is often black
  });
  it("stays inside a very short video, and copes with bad lengths", () => {
    expect(thumbnailSeekSec(1)).toBe(0.5);
    expect(thumbnailSeekSec(0)).toBe(0);
    expect(thumbnailSeekSec(Number.NaN)).toBe(0);
    expect(thumbnailSeekSec(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("coverCrop", () => {
  it("keeps a 16:9 picture whole", () => {
    expect(coverCrop(1920, 1080, 640, 360)).toEqual({ sx: 0, sy: 0, sw: 1920, sh: 1080 });
  });
  it("crops the sides of a wider picture and the top and bottom of a taller one, centred", () => {
    expect(coverCrop(2000, 1000, 640, 360)).toEqual({
      sx: (2000 - 1000 * (16 / 9)) / 2,
      sy: 0,
      sw: 1000 * (16 / 9),
      sh: 1000,
    });
    expect(coverCrop(1000, 2000, 640, 360)).toEqual({
      sx: 0,
      sy: (2000 - 1000 / (16 / 9)) / 2,
      sw: 1000,
      sh: 1000 / (16 / 9),
    });
  });
  it("does not divide by zero for an unreadable video", () => {
    expect(coverCrop(0, 0, 640, 360)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
  });
});

describe("a lesson's own thumbnail key", () => {
  const lessonId = "11111111-1111-4111-8111-111111111111";
  const uploadId = "22222222-2222-4222-8222-222222222222";

  it("lives in the lesson's own folder, one file per upload", () => {
    expect(lessonThumbnailKey(lessonId, uploadId, "jpg")).toBe(`lesson-thumbnails/${lessonId}/${uploadId}.jpg`);
  });

  it("accepts only this lesson's own keys with a picture extension", () => {
    expect(isLessonThumbnailKeyFor(lessonId, lessonThumbnailKey(lessonId, uploadId, "jpg"))).toBe(true);
    expect(isLessonThumbnailKeyFor(lessonId, lessonThumbnailKey(lessonId, uploadId, "webp"))).toBe(true);
    const other = "33333333-3333-4333-8333-333333333333";
    expect(isLessonThumbnailKeyFor(lessonId, lessonThumbnailKey(other, uploadId, "jpg"))).toBe(false);
    expect(isLessonThumbnailKeyFor(lessonId, `lesson-thumbnails/${lessonId}/${uploadId}.png`)).toBe(false);
    expect(isLessonThumbnailKeyFor(lessonId, `lesson-thumbnails/${lessonId}/../${other}/${uploadId}.jpg`)).toBe(false);
    expect(isLessonThumbnailKeyFor(lessonId, `thumbnails/${lessonId}/thumb.jpg`)).toBe(false);
    expect(isLessonThumbnailKeyFor(lessonId, `lesson-thumbnails/${lessonId}/x.jpg`)).toBe(false);
  });
});
