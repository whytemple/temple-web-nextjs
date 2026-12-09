// Safe to import from client components: types and constants only, no server code.
import type { ActionResult } from "@/lib/action-result";
import type { CourseDetailsField, CourseFieldError, CourseLevel } from "./course-rules";
import type { CourseCategory, RiasecType } from "./courses";

/** The UI owns all wording. Codes are the contract (docs/specs/video.md). */
export type CatalogErrorCode =
  | "invalid_input"
  | "not_found"
  | "no_video" // publish needs a ready current video
  | "upload_failed" // the file is missing, empty or not the declared size
  | "invalid_state" // e.g. completing an upload that is not "uploading"
  | "file_removed" // the chosen previous video's file was already erased
  | "incomplete" // publish needs a description and at least one skill
  | "slug_taken" // a course with this slug already exists (real or sample)
  | "no_lessons" // a course can be published only with at least one published lesson
  | "no_price" // a live course needs a price of at least 1 rupee
  | "no_interest_tags" // a course needs at least one interest tag to be published (else no report suggests it)
  | "last_published_lesson" // would leave a published course with no published lesson
  | "too_many_resources" // a lesson holds at most 10 resource files
  | "file_type_not_allowed" // not one of the allowed resource types, or the declared type does not match
  | "file_too_large" // over the resource size limit
  | "login_required"
  | "not_entitled"
  | "unavailable"
  | "rate_limited";

export type CatalogResult<T extends object = object> = ActionResult<T, CatalogErrorCode>;

export type VideoStateView = "none" | "uploading" | "ready" | "failed";

export type LessonView = {
  id: string;
  courseSlug: string;
  title: string;
  position: number;
  isPreview: boolean;
  published: boolean;
  durationSec: number | null;
  videoState: VideoStateView;
  fastStart: boolean | null;
  description: string;
  skills: string[];
  /** True for a lesson that has no description or no skill yet (made before those became required). */
  needsContent: boolean;
  /**
   * A signed 1-hour link to the lesson's thumbnail (the picture the admin chose, else the frame captured from the live
   * video), or null (the page shows a placeholder). Learners get it too (the lesson list shows pictures).
   */
  thumbnailUrl: string | null;
  // Admin-only extras (docs/specs/admin-redesign.md). Learner lists always carry the empty values: null, 0, 0, 0, false.
  /** True when `thumbnailUrl` is a picture the admin chose (so "Use video frame" has something to reset). */
  hasCustomThumbnail: boolean;
  /** ISO: when the last previous video of this lesson is erased (latest `replaced_at` + 7 days, files still there). */
  olderVideoUntil: string | null;
  /** Ready uploads that are not live, counted the way the Previous versions dialog lists them (expired ones too). */
  previousVersionCount: number;
  /** Files attached to the lesson (uploading and ready; failed ones are not counted). */
  fileCount: number;
  /** Learners who have saved progress on this lesson (a count only, no names). Shown in the Remove confirm. */
  progressLearners: number;
};

/** One upload in a lesson's Video history. `restorableUntil` is set only for "previous". */
export type VideoHistoryEntry = {
  id: string;
  status: "live" | "previous" | "expired";
  uploadedAt: string; // ISO
  durationSec: number | null;
  sizeBytes: number | null;
  restorableUntil: string | null; // ISO
  /** A signed 1-hour link to this version's thumbnail; null when it has none or its file was erased. */
  thumbnailUrl: string | null;
};

/** What the admin course list shows next to a course. `soonestEraseOn` is the earliest day anything of it is erased for good (ISO), or null. */
export type CourseAdminStats = { trashedCount: number; olderVideoCount: number; soonestEraseOn: string | null };

/** A lesson in Trash: hidden from learners, kept until `eraseOn`, restorable until then. */
export type TrashedLessonView = {
  id: string;
  title: string;
  position: number;
  deletedAt: string; // ISO
  eraseOn: string; // ISO
  videoCount: number; // ready videos whose file is still stored
  fileCount: number;
  thumbnailUrl: string | null; // of the live video
  /** Learners whose saved progress "Delete permanently" would erase (a count only). */
  progressLearners: number;
};

export type AccessFailCode = "not_found" | "login_required" | "not_entitled" | "unavailable";
export type PlaybackFailCode = AccessFailCode | "rate_limited";
export type PlaybackResult =
  | { ok: true; url: string; expiresAt: string; resumeSec: number; watermarkId: string | null }
  | { ok: false; code: PlaybackFailCode; retryAfterSec?: number };

export type ResourceStateView = "uploading" | "ready" | "failed";

/** A resource file as the pages see it. Never carries the storage key or a link. */
export type ResourceView = {
  id: string;
  lessonId: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number | null;
  state: ResourceStateView;
  position: number;
};

export type ResourceDownloadResult =
  { ok: true; url: string; fileName: string } | { ok: false; code: PlaybackFailCode; retryAfterSec?: number };

export type ProgressView = { positionSec: number; completed: boolean };

/** The text of a course page. `skills` is computed (never typed); `customised` is false while the page still shows the courses.ts text. */
export type CourseContentView = {
  description: string;
  outcomes: string[];
  skills: string[];
  customised: boolean;
};

/** Where a course lives: `sample` = demo course in courses.ts (D67), `real` = a row in the `courses` table (D98). */
export type CourseKind = "sample" | "real";

/**
 * One course as the pages see it, for both kinds. Plain data only (no icon component, no storage key), so it can go
 * from a server page to a client component. `hours` is computed for a real course (0 = no video yet).
 */
export type CourseSummary = {
  slug: string;
  kind: CourseKind;
  state: "draft" | "published"; // a sample course is always published
  title: string;
  tagline: string;
  category: CourseCategory;
  level: CourseLevel;
  hours: number;
  /** Published lessons (a sample course: its demo lessons). */
  lessonCount: number;
  price: number;
  instructorName: string;
  riasecTypes: RiasecType[];
  /** Suggestion tie-break, 1 to 50 for a real course (lower first). A sample course sits after every real one (1000 +). */
  priority: number;
  /** When a real course went live, in epoch milliseconds (0 for a draft or a sample course). Final tie-break: newer first. */
  publishedAt: number;
  /** For catalog search: a sample course's own skills, or a real course's computed skills (published lessons, max 12). */
  skills: string[];
  coverUrl: string | null; // a short-lived signed link (step 5); null until the cover feature exists or when there is none
};

/** A course form's result: like a catalog result, plus the field errors when the input was not valid. */
export type CourseFormResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; code: CatalogErrorCode; fields?: Partial<Record<CourseDetailsField, CourseFieldError>> };
