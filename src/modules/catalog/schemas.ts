// Zod schemas for the video feature's inputs (docs/specs/video.md, "Zod at every boundary"). Shared by the service and
// the server actions, so the limits are written once.
import { z } from "zod";
import {
  COURSE_DESCRIPTION_MAX,
  COURSE_DESCRIPTION_MIN,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  RESOURCE_TITLE_MAX,
} from "./content-rules";
import { MAX_DURATION_SEC, MAX_TITLE_LENGTH, MAX_VIDEO_BYTES } from "./limits";

export const lessonId = z.uuid();
export const videoId = z.uuid();
export const title = z.string().trim().min(1).max(MAX_TITLE_LENGTH);
// Only the shape: whether the course exists is a database question, so the service asks `courseSlugExists` (async).
export const courseSlug = z.string().min(1).max(100);
export const sizeBytes = z.number().int().min(1).max(MAX_VIDEO_BYTES);
export const durationSec = z.number().int().min(1).max(MAX_DURATION_SEC);
export const positionSec = z.number().int().min(0);

export const description = z.string().trim().min(DESCRIPTION_MIN).max(DESCRIPTION_MAX);
// The service cleans and limits the list with normalizeSkills (stricter: 1 to 8, length of each label); this only stops absurd input.
export const skillList = z.array(z.string().max(200)).max(30);

export const createLessonInput = z.object({
  courseSlug,
  title,
  description,
  skills: skillList,
  isPreview: z.boolean().optional(),
});
export const updateLessonInput = z.object({
  lessonId,
  title: title.optional(),
  description: description.optional(),
  skills: skillList.optional(),
  isPreview: z.boolean().optional(),
});
export const lessonIdInput = z.object({ lessonId });
// The type and size are checked by validateThumbnail (thumbnail-rules.ts); this only stops absurd input.
export const startLessonThumbnailInput = z.object({
  lessonId,
  contentType: z.string().max(200),
  sizeBytes: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export const completeLessonThumbnailInput = z.object({ lessonId, key: z.string().min(1).max(300) });

export const resourceId = z.uuid();
export const resourceTitle = z.string().trim().min(1).max(RESOURCE_TITLE_MAX);
// File names, types and sizes are checked by validateResourceFile (resources.ts); this only stops absurd input.
export const startResourceUploadInput = z.object({
  lessonId,
  fileName: z.string().min(1).max(300),
  contentType: z.string().max(200),
  sizeBytes: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  title: resourceTitle.optional(),
});
export const completeResourceUploadInput = z.object({ resourceId });
export const renameResourceInput = z.object({ resourceId, title: resourceTitle });
export const deleteResourceInput = z.object({ resourceId });
export const getResourceDownloadInput = z.object({ resourceId });
export const moveLessonInput = z.object({ lessonId, direction: z.enum(["up", "down"]) });
export const setPublishedInput = z.object({ lessonId, published: z.boolean() });
// The thumbnail is optional and never blocks the video: thumbnail-rules.ts (validateThumbnail) does the real checks.
// `.catch(undefined)`: a malformed picture field is dropped instead of failing the whole upload.
export const thumbnailFileInput = z.object({ contentType: z.string().max(100), sizeBytes: z.number() });
export const startVideoUploadInput = z.object({
  lessonId,
  sizeBytes,
  thumbnail: thumbnailFileInput.optional().catch(undefined),
});
export const completeVideoUploadInput = z.object({
  videoId,
  durationSec,
  thumbnailKey: z.string().min(1).max(300).optional().catch(undefined),
});
export const previewVideoInput = z.object({ videoId });
export const reorderLessonsInput = z.object({ courseSlug, orderedIds: z.array(lessonId).min(1).max(500) });
export const makeVideoLiveInput = z.object({ videoId });
export const saveProgressInput = z.object({ lessonId, positionSec });
export const getPlaybackInput = z.object({ lessonId, anonymousId: z.uuid().optional() });

// The service cleans the lines with normalizeOutcomes (1 to 8 lines, 3 to 120 characters each); this only stops absurd input.
export const setCourseContentInput = z.object({
  courseSlug,
  description: z.string().trim().min(COURSE_DESCRIPTION_MIN).max(COURSE_DESCRIPTION_MAX),
  outcomes: z.array(z.string().max(500)).max(30),
});

// Course details. Loose on purpose: validateCourseDetails (course-rules.ts) does the real checks and reports every field;
// this only stops absurd input and wrong types.
const courseDetailsShape = {
  title: z.string().max(500),
  tagline: z.string().max(1000),
  category: z.string().max(50),
  level: z.string().max(20),
  price: z.number(),
  instructorName: z.string().max(500),
  riasecTypes: z.array(z.string().max(5)).max(10).optional(),
  priority: z.number().optional(),
};
const courseSlugText = z.string().max(100);
export const createCourseInput = z.object({ slug: courseSlugText, ...courseDetailsShape });
export const updateCourseInput = z.object({ slug: courseSlugText, ...courseDetailsShape });
export const courseSlugInput = z.object({ slug: courseSlugText });
export const startCoverUploadInput = z.object({
  slug: courseSlugText,
  fileName: z.string().min(1).max(300),
  contentType: z.string().max(200),
  sizeBytes: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export const completeCoverUploadInput = z.object({ slug: courseSlugText, key: z.string().min(1).max(300) });
