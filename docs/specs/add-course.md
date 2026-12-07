# Spec: Add course (admin creates and runs real courses)

- **Status:** approved by the owner on 2026-12-01 (decision D98) and BUILT in six steps (2026-12-01); hand-test and recheck list: handoff sections 19 and 20. Interest-type chips are IN the dialog (optional). Build progress: see the end of this file.
- **Owner:** Tanu (with Claude)
- **Related decisions:** D67 (sample courses), D83 (entitlements), D96 (lessons live under a course slug), D97 (course content), D86 (instructors table: not now)
- **Builds on:** [course-content.md](course-content.md), [video.md](video.md). Resolved with the owner on 2026-12-01 (handoff section 18): minimal fields, draft state, cover image, no whole-course delete (unpublish only).

## Goal
An admin can create a real course, fill in its basic details, add lessons, and publish it, without a developer editing `courses.ts`. Today a course is a code entry; only the two real courses (Interview Modules, Resume Masterclass) exist, and their price, tagline and instructor are placeholders that only a code change can fix.

## The core idea (one picture)
- **Sample courses (9)** stay exactly as they are in `courses.ts`. Nothing about them changes (D67).
- **Real courses** move into a new database table `courses`. The two existing ones are copied into it by a migration with the same slug, so their lessons, buyers and progress keep working.
- One read layer in `modules/catalog` answers "list the courses" and "get this course" for both kinds, so pages do not care where a course lives.

## Scope

### 1. The `courses` table (real courses only)
| Column | Rules |
|---|---|
| `slug` | primary key, 3 to 60 chars, lowercase letters, digits and hyphens, **locked after creation** (lessons, entitlements and progress point at it by text, with no foreign key: a rename would orphan them). Must not collide with a sample course slug. |
| `title` | required, 3 to 80 |
| `tagline` | required, 10 to 160: the short text on course cards |
| `category` | one of the 8 existing categories |
| `level` | Beginner or Intermediate |
| `price` | whole rupees, 0 to 100,000. A course needs a price of at least ₹1 to be published, and a live course cannot be edited to ₹0 (D100, video-payment-closeout T1). `list_price` is **unused since D100**: the column stays (NOT NULL, a committed migration is never edited), the repo writes it as a copy of `price`, nothing reads it, and there is no list price field or struck-out price |
| `instructor_name` | required, 2 to 60 (no instructors table yet, D86 later); initials are computed |
| `riasec_types` | optional list of Holland letters (R I A S E C), strongest first, max 3; empty means "never suggested by the chat" |
| `cover_key` | optional: storage key of the cover image |
| `state` | `draft` (default) or `published` |
| `created_at`, `updated_at`, `published_at` | |

- **Hours** are not typed: shown as the sum of the lengths of the published lessons' live videos (rounded to 0.5 hour, "Under 1 hr" if less).
- **Full description and "What you'll learn"** stay in `course_content` (D97, "Edit course page"); a new course starts with no row and the learner page shows only what exists (no placeholder text).
- Ratings, reviews and learner counts are not shown for real courses (Phase 1 excludes them).

### 2. Create, edit, publish
- **Add course** (button on `/admin/courses`) opens a dialog: title, slug (suggested from the title, editable until Create), tagline, category, level, price, instructor name. Creates a **draft**; the admin lands on the course's admin page to add lessons.
- **Edit details** dialog on the course admin page: everything above except the slug (shown read-only with a one-line reason). Edits are visible to learners at once (same as lessons, D97).
- **Publish gate:** a course can be published only with at least one **published lesson** (code `no_lessons`). Everything else is already required at creation.
- **Unpublish** returns it to draft: hidden from the catalog and from learner pages at once. **Buyers keep their entitlement** and, if they open the link, see "This course is not available right now" (not a 404 that looks like a lost purchase); My Learning still lists it dimmed. Nothing is deleted.
- **No delete course** in this feature (decided 2026-12-01). A draft with no lessons and no buyers can be deleted later if needed.
- Every admin action starts with `requireAdmin()`; inputs are zod-validated with constants shared with the dialogs (same pattern as `content-rules.ts`).

### 3. Cover image (optional)
- PNG, JPG or WebP, up to 2 MB, one per course. Same private bucket, key `covers/<courseId>/<safe name>`, same direct-upload flow as lesson files (presigned PUT with signed type and size, then a "complete" call that checks the object). Replacing a cover queues the old file for the delayed erase (7 days).
- Shown on cards, the course page header and the admin list through a **short-lived signed link** created on the server at render. Without a cover the generated gradient art is used (as today).
- Minimum size not enforced; shown cropped to 16:9 (`object-cover`).

### 4. Readers switch to the unified read layer
- New async functions in `modules/catalog` (public through `service.ts`): `listCourses({ includeDrafts })`, `getCourse(slug)`, `courseExists(slug)`. They return a **plain** `CourseSummary` (no icon component, so it can cross from server to client): slug, title, tagline, category, level, hours, price, listPrice, instructorName, coverUrl, riasecTypes, kind (`sample` or `real`), state.
- Switch: the catalog page, course cards and thumbnails (they receive a summary instead of looking up by slug), the home page shop strip, chat suggestions (`coursesForInterests` also ranks published real courses with riasec types), the learn page and generated metadata, the admin pages, `real-course.tsx`, commerce `courseExists`, and the zod `courseSlug` check in catalog schemas (becomes an async check).
- Public listing shows only `published` real courses plus the samples; real courses stay first (as today).
- `generateStaticParams` no longer lists real courses (they are request-time).

### 5. Learner-side states for a draft or hidden course
- Anonymous or non-admin visitor on a draft course: standard not found. Admin on a draft course: the page works, with a "Draft: only admins see this" strip.
- Entitled learner on an unpublished course: the "not available right now" panel above.

## Build order (each step green and committed on its own)
1. **Migration `0011`** (table, enum, the two existing real courses copied with their current placeholder values and `published` state) + pure rules (`course-rules.ts`: slug, price, field limits; slug suggestion from a title) + unit tests.
2. **Server:** repo, service (`createCourse`, `updateCourse`, `publishCourse`, `unpublishCourse`, summaries, async `courseExists`), admin actions, integration tests (slug locked, collision with sample slug, publish gate, draft hidden, unpublish keeps entitlement).
3. **Readers switch** to the unified layer (item 4), the two real courses removed from `courses.ts`, the existing e2e and integration tests updated (they use these slugs).
4. **Admin UI:** Add course dialog, Edit details dialog, Publish/Unpublish with one-line hints, status chips on the list.
5. **Cover image:** upload, signed display, fallback art, replace.
6. **Learner states** (draft strip, "not available" panel) + e2e (desktop and 375px) + docs, memory and handoff.

## Out of scope
- Deleting a course; instructors table or photos; bundles; coupons; ratings and reviews; reordering the catalog by hand (real courses sort by `published_at`, newest first, after the samples' rule stays "real first"); categories and levels editable by admin; moving the 9 sample courses to the database; payments.

## Risks and things to recheck
- Many readers change at once: the catalog, cards, home, chat result and checkout all touch courses. Step 3 is the risky one; run the whole unit, integration and Playwright suites after it.
- `lessons.course_slug` and entitlements still have no foreign key. A DB check at write time (course exists) is the only guard; consider a real foreign key as a later hardening item.
- Signed cover links are created per render: do not cache a page that embeds one beyond its expiry.
- A new course with no `riasec_types` is never suggested by the chat: tell the admin in the dialog hint.

## Build progress
- **Step 1 DONE (2026-12-01, uncommitted):** migration `0011` (table `courses`, enum `course_state`; copies the two real courses and keeps/creates their `course_content` rows, safe to run twice), `catalog/schema.ts` table, `catalog/course-rules.ts` (+ 25 unit tests, mutation-checked). Applied to the TEST database only; the dev database needs `npm run db:migrate` before step 3 lands.
- **Step 1 committed** (0186c1b, 28f1e5c, 0fa7cc3).
- **Step 2 DONE (2026-12-01, uncommitted):** `catalog/course-admin.ts` (`createCourse`, `updateCourse`, `publishCourse`, `unpublishCourse`, `listCourses`, `getCourseSummary`, `courseSlugExists`), repo functions (`insertCourseRow` uses the primary key so 8 simultaneous creates give 1 winner; `publishCourseRow` checks for a published, non-Trash lesson under the course lock; `videoSecondsByCourse`), zod schemas, types (`CourseSummary`, `CourseFormResult`, codes `slug_taken` and `no_lessons`), four admin actions. `course-admin.int.test.ts` 16 tests, mutation-checked (sample-slug guard, Trash filter, hours filter, publish repeat, conflict guard). The read layer already lists each course once: code entries flagged `real` are skipped because the database owns them.
- **Known gap to close in step 3:** the zod `courseSlug` check in `schemas.ts` (used by `createLesson`, `setCourseContent` and others) and `courseExists` in `service.ts` still look only at the static list, so a NEW database course cannot get lessons or course text until step 3 makes them async and database-aware. `getCourseContent` and `lessons.ts` also use the static `getCourse`.
- **Step 3 DONE (2026-12-01, uncommitted):** every reader now uses the async read layer. `courses.ts` holds only the 9 sample courses (the `real` flag and `isRealCourse` are gone); the two real courses are database rows. Changes: `course-summary.ts` (pure `sampleSummary`, client-safe), `CourseSummary` gained `lessonCount` and `skills` (the old card read the lesson count from the static curriculum, and catalog search matched skills); `course-suggestions.ts` (async `coursesForInterests` over published real + sample courses; the pure ranking `rankCourses` stays in `suggestions.ts`); `courseExists` and the lesson/course-text slug checks are async and database-aware; `getCourseContent` shows NO text for a real course without saved text (never placeholders); `CourseCard` takes a summary; `/learn`, the home strip, My Learning (still samples + demo store), `/learn/[slug]`, the admin pages and `scripts/seed.ts` were switched. A draft or unknown real course is "not found" for visitors (admins can open a draft; the strip and the buyer panel are step 6).
- **Owner choices in step 3 (2026-12-01):** home strip is "real first" (it shows 8 courses, so 2 real + 6 samples now); a course with no video shows no hours (`formatHours`).
- **Known behaviour changes:** (1) a real course URL that does not exist now answers with the not-found page but status 200 (the lookup needs the database, so it runs inside Suspense and the status is already sent); (2) sample course pages no longer call the database; (3) the draft-title guard in `generateMetadata` is a redundant safety net (Next shows the not-found title anyway; the mutation survives).
- **Step 3 committed** (e4feb46, 4c7c388, f4137ec, 4c5b409).
- **Step 4 DONE (2026-12-01, uncommitted):** admin UI. `admin/course-dialog.tsx` (one form for Add course and Edit details; the web address follows the title until typed in and is read-only on edit; interest chips ranked by tick order, max 3; all errors at once with focus on the first; field errors from the server go under their field; uses the same `validateCourseDetails` as the server), `admin/course-controls.tsx` (`AddCourseButton` on the course list; `CourseControls` on a course page: Draft/Published chip, Edit details, Publish, Unpublish with a confirm and a one-line hint under each), `admin/course-errors.ts` (wording for course error codes and rule codes), `RIASEC_LABELS` in `course-rules.ts`, `useRun` takes an optional wording map, the course list shows a Draft chip, the course page header takes a `CourseSummary`. Publish is NOT greyed out when the course is not ready: the server refuses (`no_lessons`) and the page explains. Browser test `tests/e2e/admin-courses.spec.ts` (desktop and 375px, runs in the learner projects after the other specs because it publishes a course): errors, auto slug, price rule, chips, taken slug (a real course and a sample course), draft hidden from a visitor, publish refused then allowed, edit with read-only address, unpublish confirm, list chip. Mutation-checked (slug field mapping, publish error shown, unpublish asks first).
- **Step 4 committed** (e986c8f, 4a35455, 55644d0).
- **Step 5 DONE (2026-12-01, uncommitted):** cover image. Storage gained `viewUrl` (a signed link that shows a file inline; fake adapter points at a dev route that returns a tiny PNG). `cover-rules.ts` (PNG/JPG/WebP only, no SVG, 2 MB, one folder per upload `covers/<slug>/<uploadId>/<name>`, a key must sit in the course's own folder). `course-cover.ts`: `startCoverUpload` (signed PUT, nothing stored yet), `completeCoverUpload` (head check, size limit, key folder check, sets the cover under a row lock, queues the OLD file for erase after 7 days, repeat is a no-op), `removeCover` (same erase rule, repeat is a no-op), `coverViewUrl` (1-hour signed link). `CourseSummary.coverUrl` now carries the link for real courses. UI: `admin/cover-control.tsx` on the course page (preview, Choose/Replace, Remove with confirm, progress, plain-words errors), card image on the catalog/home/recommendation cards, thumbnail on the admin list, `uploadCoverFile` in `upload-client.ts`. Owner choices: cover on cards only (not on the course page header, which would push the player down); Replace AND Remove. 25 new tests: 11 unit (rules), 14 integration (incl. eight simultaneous replacements: every file but the winner queued exactly once), 2 storage unit; browser flow in `admin-courses.spec.ts` (bad type, too big, upload, visitor sees it on the card, replace, remove) at desktop and 375px. Mutation-checked (folder check, no purge of old, size limit, row lock, purge the new file, card ignores cover, no refresh after upload); one survivor by design: the browser-side image check is redundant with the server's (the same messages come back).
- **Bug found by the phone test:** the cover control's "Choose image" button could not wrap and pushed the whole course page wider than 375px. Fixed (preview stacks above the controls on small screens); the admin course spec asserts the page fits the screen.
- **Step 5 committed** (c0f68f2, f352072, d29dee8, 6b2e961).
- **Step 6 DONE (2026-12-01, uncommitted):** learner states for an unpublished course (section 5). `real-course.tsx`: an admin sees the course with a "Draft: only admins can see this course" strip linking to its admin page (gone once it is published); a learner who already owns it sees "This course is not available right now. Your access is safe" with a link back to the catalog (not a lost page); anyone else, logged in or not, gets not found. Browser tests: admin strip on a draft, none on a published course, strip again after Unpublish (`admin-courses.spec.ts`); a logged-in non-buyer gets not found, then after a grant sees the panel with the course name, no lessons and no admin strip (`learner-lesson-details.spec.ts`). Test hardening found on the way: the cover-input step and the Home reply taps now retry until the page's handlers exist (a click right after load can arrive before React has attached them): this fixed the `home.spec.ts` flake (8 of 8 full runs clean, it failed about 1 run in 3 before).
- **Feature complete.** What is left are the recheck and hand-test items (handoff 19, 20), not code.
