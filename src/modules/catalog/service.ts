// PUBLIC interface of modules/catalog. Other modules and pages import only this file.
import { courseSlugExists } from "./course-admin";
export { completeCoverUpload, removeCover, startCoverUpload } from "./course-cover";

export { coursesForInterests } from "./course-suggestions";
/** True when a course with this slug exists in any state: a sample course (courses.ts) or a real one (database). */
export const courseExists = (slug: string): Promise<boolean> => courseSlugExists(slug);
export type { CourseSuggestion, RiasecType } from "./suggestions";
// Products for sale (commerce, D86, D99, docs/specs/payments.md "Real courses"): sample courses and fixed bundles
// (static, products.ts) and published real courses (the `courses` table, sale.ts).
export { bundlesForCourse, listBundles } from "./products";
export type { Bundle, ProductForSale, ProductKind } from "./products";
export { courseTitles, getProductForSale, isSampleProduct, listProductOptions, productTitles } from "./sale";
export type { ProductOption } from "./sale";

// Video lessons (docs/specs/video.md). Admin functions assume the caller already ran requireAdmin().
export {
  FILES_PURGE_JOB,
  LESSON_PURGE_JOB,
  UPLOAD_SWEEP_CRON,
  UPLOAD_SWEEP_JOB,
  VIDEO_PURGE_JOB,
  filesPurgeHandler,
  lessonPurgeHandler,
  uploadSweepHandler,
  videoPurgeHandler,
} from "./jobs";
export {
  completeVideoUpload,
  createLesson,
  deleteLessonForever,
  getCourseAdminStats,
  getSkillVocabulary,
  listLessons,
  listVideoHistory,
  makeVideoLive,
  listTrash,
  moveLesson,
  previewVideo,
  reorderLessons,
  removeLesson,
  restoreLesson,
  setPublished,
  startVideoUpload,
  updateLesson,
} from "./lessons";
export { completeLessonThumbnailUpload, resetLessonThumbnail, startLessonThumbnailUpload } from "./lesson-thumbnail";
export { listAudit, type AuditAction, type AuditEntry } from "./audit";
export { getCourseContent, setCourseContent } from "./course-content";
// Real courses and the read layer for both kinds (docs/specs/add-course.md).
export {
  courseSlugExists,
  createCourse,
  getCourseSummary,
  listCourses,
  publishCourse,
  unpublishCourse,
  updateCourse,
} from "./course-admin";
export { courseLearning, getPlayback, lastTouchedLesson, listProgress, saveProgress } from "./playback";
export type { CourseLearning } from "./playback";
export {
  completeResourceUpload,
  deleteResource,
  getResourceDownload,
  listCourseResources,
  listCourseResourcesForLearners,
  renameResource,
  startResourceUpload,
} from "./resources-service";
export type {
  CatalogErrorCode,
  CatalogResult,
  CourseAdminStats,
  CourseContentView,
  CourseFormResult,
  CourseKind,
  CourseSummary,
  LessonView,
  PlaybackResult,
  ProgressView,
  ResourceDownloadResult,
  ResourceView,
  TrashedLessonView,
  VideoHistoryEntry,
  VideoStateView,
} from "./types";
