// Catalog tables for video lessons (docs/specs/video.md). Courses stay static in courses.ts (no courses table), so
// `course_slug` is checked against courses.ts in the service, not by a foreign key.
//
// Boundary exception (same as chat/schema.ts): imports `authUser` for the foreign key ONLY, so a deleted user takes
// their progress with them. No catalog code reads or writes auth tables.
import { sql } from "drizzle-orm";
import {
  bigint,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  boolean,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { authUser } from "@/modules/auth/schema";

export const videoState = pgEnum("video_state", ["uploading", "ready", "failed"]);
export const resourceState = pgEnum("resource_state", ["uploading", "ready", "failed"]);
export const courseState = pgEnum("course_state", ["draft", "published"]);

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseSlug: text("course_slug").notNull(),
    title: text("title").notNull(),
    position: integer("position").notNull(),
    isPreview: boolean("is_preview").notNull().default(false),
    // What a learner reads about the lesson, and the skills it teaches (docs/specs/course-content.md). Both are required
    // for new and edited lessons and for publishing; the default only lets lessons made before that rule exist.
    description: text("description").notNull().default(""),
    skills: text("skills")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // No foreign key: lessons and videos would point at each other. The service sets it inside a transaction.
    currentVideoId: uuid("current_video_id"),
    // A picture the admin chose for this lesson. Set = shown instead of the frame captured from the video, and it stays
    // when the video is replaced. Null = use the video's own frame (docs/specs/admin-redesign.md).
    customThumbnailKey: text("custom_thumbnail_key"),
    publishedAt: timestamp("published_at", { withTimezone: true }), // null = draft
    // Set = in Trash: hidden from learners at once, kept 30 days, then erased (docs/specs/course-content.md).
    // Every list, count and progress calculation must filter `deleted_at is null`.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lessons_course_position_idx").on(t.courseSlug, t.position),
    index("lessons_course_visible_idx").on(t.courseSlug, t.deletedAt, t.position),
  ],
);

export const videos = pgTable(
  "videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // value of VIDEO_PROVIDER when the video was created
    providerRef: text("provider_ref").notNull(), // opaque: only the adapter reads or builds it
    state: videoState("state").notNull().default("uploading"),
    declaredSizeBytes: bigint("declared_size_bytes", { mode: "number" }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    durationSec: integer("duration_sec"),
    fastStart: boolean("fast_start"),
    // Storage key of the picture the browser captured at upload (admin-only). Null = none: the page shows a placeholder.
    thumbnailKey: text("thumbnail_key"),
    replacedAt: timestamp("replaced_at", { withTimezone: true }), // set when a newer video became current
    purgedAt: timestamp("purged_at", { withTimezone: true }), // set when the delayed purge removed the file ("Expired")
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readyAt: timestamp("ready_at", { withTimezone: true }),
  },
  (t) => [index("videos_lesson_idx").on(t.lessonId)],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    // Auth user id only: no name, phone or email here (PII stays in auth).
    userId: text("user_id")
      .notNull()
      .references(() => authUser.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    positionSec: integer("position_sec").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

/**
 * Who did what to lessons and videos, so a mistake can be traced (docs/specs/admin-redesign.md, hardening item 5).
 * Ids and times only: no names, titles or text. There is no foreign key, so a row outlives a lesson that was erased.
 */
export const catalogAuditLog = pgTable(
  "catalog_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    actorId: text("actor_id").notNull(), // the admin's auth user id
    action: text("action").notNull(), // one of AUDIT_ACTIONS (audit.ts)
    courseSlug: text("course_slug"),
    lessonId: uuid("lesson_id"),
    videoId: uuid("video_id"),
  },
  (t) => [index("catalog_audit_created_idx").on(t.createdAt)],
);

/** Optional files for a lesson (PDF and others). Stored in the same private bucket; learners get short-lived signed links. */
export const lessonResources = pgTable(
  "lesson_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(), // already made safe by the service (letters, digits, space . _ -)
    contentType: text("content_type").notNull(),
    declaredSizeBytes: bigint("declared_size_bytes", { mode: "number" }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    storageKey: text("storage_key").notNull(), // opaque outside the storage adapter
    state: resourceState("state").notNull().default("uploading"),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readyAt: timestamp("ready_at", { withTimezone: true }),
  },
  (t) => [index("lesson_resources_lesson_idx").on(t.lessonId, t.position)],
);

/** The text of a real course's page, written by the admin. A course without a row falls back to courses.ts. */
export const courseContent = pgTable("course_content", {
  courseSlug: text("course_slug").primaryKey(), // checked against courses.ts in the service, like lessons.course_slug
  description: text("description").notNull(),
  outcomes: text("outcomes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`), // the "What you'll learn" lines
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * A REAL course (docs/specs/add-course.md, D98). The nine sample courses stay in courses.ts. `slug` never changes after
 * creation: lessons, entitlements and progress point at it by text, with no foreign key.
 * Hours are not stored: they are computed from the published lessons' videos.
 */
export const courses = pgTable("courses", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  tagline: text("tagline").notNull(), // the short text on course cards
  category: text("category").notNull(), // one of CATEGORIES (checked by the service)
  level: text("level").notNull(), // Beginner or Intermediate (checked by the service)
  price: integer("price").notNull(), // whole rupees
  listPrice: integer("list_price").notNull(), // UNUSED since D100 (one price). Still NOT NULL, so the repo writes it as a copy of `price`; nothing reads it.
  instructorName: text("instructor_name").notNull(), // a person's name (PII), shown publicly on the course by design
  riasecTypes: text("riasec_types")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`), // strongest first, max 3; a course needs at least one to be published
  priority: integer("priority").notNull().default(50), // 1 to 50, lower shows first; only breaks ties between equal matches (docs/specs/course-suggestions.md)
  coverKey: text("cover_key"), // storage key of the optional cover image
  state: courseState("state").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
