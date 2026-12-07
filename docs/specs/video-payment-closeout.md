# Spec: Video and payment close-out (MVP)

- **Status:** draft (decisions approved by the owner 2026-12-07; the plan is to be re-checked against the new branch before building, see Phase 0)
- **Owner:** Tanu
- **Related decisions:** D17 (orders are not entitlements), D96 (watermark, 2-hour signed link), D98 (real courses in the `courses` table), D99 to D103 (payments, entitlements), D100 (one price, no struck-out price). Specs: `video.md`, `course-content.md`, `add-course.md`, `admin-redesign.md`, `payments.md`.

## Goal
A learner can find a real course, pay for it, land on the unlocked course, find it again under My Learning and continue at the lesson they last watched. An admin cannot publish or leave live a course that is empty or has no price. Nobody can pay for a demo course.

## How a new session must use this file (READ FIRST)
This spec was written on 2026-12-07 from a read of `dev`. The owner will continue on another branch that holds a teammate's work, so some of this may already exist, be done differently, or be broken by newer code. **Do not build anything before Phase 0 is finished and the owner has confirmed the refreshed task list.**

### Phase 0: re-analyse, refresh, confirm (no code written)
1. **Orient.** `git status`, `git branch --show-current`, `git log --oneline -30`, `git fetch` then `git log --oneline dev..HEAD` and `HEAD..origin/dev`. Note which branch this is and what the teammate changed (`git diff --stat <merge-base>..HEAD`). Remote branches seen on 2026-12-07 that may carry related work: `feat/admin-purchases`, `feat/coupon-once-per-person`.
2. **Treat `docs/handoff.md` as stale.** It was written 2026-12-02 on `feat/video-s3`, which is merged into `dev` (PR #7). It is untracked (not in git) on purpose. Use it only for history (sections 19, 22b, 23, 24 hold the original gap list). The code wins over every doc.
3. **For each task below (T1 to T4 and its sub-items), decide one of: DONE / PARTLY / NOT DONE / DONE DIFFERENTLY,** with the file and line that proves it. The "Where to look" lines under each task say where. A task is DONE only if code AND a test cover it.
4. **Hunt for new gaps and loopholes** the teammate's work or the merge may have opened. Minimum checklist:
   - Every place that calls `getProductForSale`, `getCourse(`, `hasAccess`, `grantAccess`, `revokeAccess`, `listAccess`: do they still agree on "real course = database row, sample = static file"?
   - Any new way to create an order or an entitlement (admin grant of purchases, institution codes `enrolFree`, bundles): does it skip the rules in T1 and T2?
   - Webhook, refund and receipt paths: still idempotent, signature-checked, amount-checked?
   - Playback and download access: still `signed + expiring + entitlement` (CLAUDE.md invariant)? Any new route that hands out a video or file link?
   - Migrations: numbering after `0018_institution_phone_lists`; any conflict with new ones.
   - New env vars, new worker jobs (the one worker runs receipts AND video jobs).
   - Tests: run `npm run lint && npm run typecheck && npm test && npm run test:int`. Report failures before trusting any "done".
5. **Write the result** as a short table (task, status, evidence) plus a list of new gaps, in the reply AND appended to the "Phase 0 result" section at the bottom of this file. Ask the owner, one question at a time (AskUserQuestion, simple words, recommended option first), about any new gap that needs a product decision.
6. **Wait for the owner to confirm** the refreshed task list. Only then start the first NOT DONE task.

## Owner decisions already made (2026-12-07), do not re-ask unless Phase 0 shows they no longer fit
| Topic | Decision |
|---|---|
| Buy scope | **Single real course, one price** read from the database at order time. Refuse unpublished and unpriced courses. **Drop "List price" and the struck-out price** for real courses (D100). **No bundles of real courses** in the MVP. |
| After buying | Pay, then land on the **unlocked course**. **My Learning shows real tickets** with a Continue link. **`?lesson=<id>` in the URL.** Resume at the **last-touched lesson**. |
| Course rules | **Publish needs a price and at least 1 published lesson. Removing or unpublishing the last published lesson of a live course is refused** with a plain message. |
| Money safety | **Refuse sample courses and sample bundles at checkout outside dev. Warn before Revoke of a bought access.** The 2-hour video link after a refund is **accepted** and written in the launch notes. |

## Order of work
T1 course rules, T2 real course buyable, T3 safety fixes, T4 resume / lesson URL / My Learning, then one hand-test pass with the owner. T1 first because it makes the later steps safe (a sellable course must have a price and a lesson).

---

## T1. Course rules: no empty or unpriced live course
**Behaviour.**
- `publishCourse` already needs 1 published lesson. Add: needs a price greater than 0 (see T2 for how a free course is handled; MVP: a real course with price 0 cannot be published, the admin message says "Set a price first").
- `unpublishLesson`, `removeLesson` (to Trash) and any other action that would leave a **published course with zero published, non-trashed lessons** is refused with code `last_published_lesson` and the message "This is the last live lesson. Unpublish the course first." The admin can still unpublish the course, then the lesson.
- Moving a lesson out of the course, if it exists, follows the same rule. `deleteLessonForever` only works on Trash items, so it needs no new check.
- The check and the change must happen in one transaction with a row lock on the course (two admins removing the last two lessons at once must not both pass).

**Where to look.** `catalog/repo.ts` (`publishCourseRow` about line 567, `unpublishLesson` about 161, `unpublishCourseRow`), `catalog/lessons.ts` (`removeLesson`), `catalog/course-admin.ts` (`publishCourse` about line 115), `catalog/course-rules.ts` (pure rules), admin error mapping in `components/admin/course-errors.ts`, lesson controls in `components/admin/` (workbench, lesson detail).

**Edge cases.** Restore from Trash re-adds a lesson (never blocked). Unpublished course ignores the rule. A draft course may hold zero lessons. A lesson with no ready video is still "published" for this count (publish of a lesson already needs a ready video, check `rules.ts`). The learner side keeps its "empty" fallback text as a last resort.

**Tests.** Pure rule unit test (counts, price, drafts). Integration: refuse last lesson unpublish, refuse last lesson remove, allow when another published lesson exists, allow after course unpublish, concurrent removals leave at least one. Admin e2e (desktop and 375px): the message shows. Mutation-check each guard.

## T2. Real course buyable (single course, one price)
**Behaviour.**
- Checkout accepts `{kind: "course", slug}` for a **published database course** with price > 0. The price in paise comes from the `courses` row at `startCheckout` time (never from the client); the order already snapshots `pricePaise`, `productTitle`, `courseSlugs`.
- Refused with fixed codes: unknown course `not_found`; draft or unpublished `not_found` (do not reveal drafts); price 0 or null `not_for_sale`; already owned `already_owned` (exists).
- **A payment that was started before an unpublish still grants** when the webhook arrives (grant is by order, not by publish state). Keep and test this.
- Coupons and institution codes (D105 to D107) must keep working on real courses, including the ₹0 `enrolFree` path. A real course at price 0 is not for sale, but a coupon that brings a priced course to ₹0 follows the existing free-enrolment path.
- **Price display (D100):** real courses show one price. Remove the admin "List price" field and the struck-out price on the real course page and cards (`course-dialog.tsx`, `real-course-experience.tsx`, `real-course.tsx`, `course-summary.ts`, `types.ts`, `schemas.ts`, `course-rules.ts`). The `list_price` column stays (never edit a migration); stop writing and reading it. Existing rows keep their value, unused.
- **Buy buttons become real** on the real course page, locked lesson card, Up next card and player lock: the strings "Payments coming soon" and "Buy to unlock — coming soon" are replaced by the real Buy flow (see the existing checkout modal for sample courses and reuse its server calls; the modal itself belongs to the demo store, check whether it can be reused or needs a real-course twin). Logged-out buyer: login first, return to the course (same-site path check). A buyer needs name and contact email (D101): reuse the existing `details_required` handling.
- The product lookup is the core change: `getProductForSale` (`catalog/products.ts`) is synchronous and static. It needs an async path that reads the database for real courses and the static file for samples, exposed only through `catalog/service.ts`. `commerce` must not import catalog repo or schema (module rules).

**Where to look.** `catalog/products.ts`, `commerce/service.ts` (`priceFor` about line 263, `startCheckout` about 449, `enrolFree`, `applyPaymentEvent`), `commerce/actions.ts`, `catalog/course-summary.ts`, `catalog/courses.ts` (samples only), the Buy placeholders (`grep -rn "coming soon" -i src`), `docs/specs/payments.md`.

**Edge cases.** Price edited between preview and Pay: the order uses the price at Pay, the preview was only a preview (state this in the UI if the amount changed). Course unpublished while the checkout popup is open: payment grants, learner sees "not available right now" panel but keeps access (D98). Two tabs buying the same course: second gets `already_owned` or returns the same pending order (check existing behaviour). Refund: ends only its own order's entitlement rows (exists). Bundle checkout for samples stays as is, behind T3.

**Tests.** Unit: price from DB row, refusal codes. Integration: start checkout on published priced course, draft refused, unpriced refused, owned refused, paid webhook grants and unlocks playback, paid after unpublish still grants, amount mismatch ignored, refund revokes, coupon on a real course, free enrolment by code on a real course. Playwright with the fake payment provider (desktop and 375px): buy, land unlocked, play. Analytics: `checkout_started`, `payment_succeeded` fire with ids only.

## T3. Safety fixes
**T3a. Samples not sellable outside dev.**
- `startCheckout`, `previewCheckout`, `enrolFree` refuse sample courses and sample bundles when the environment is not development or test (use the existing env config in `src/config`, never `process.env` directly). Code `not_found`. In production the catalog may still LIST samples faded (owner may later hide them: ask in Phase 0 if the catalog still shows them); they must not show an active Buy button.
- A bundle that contains any sample course is a sample bundle. Real-course bundles do not exist in MVP.
- Existing paid orders for samples (if any in a real database) are untouched; the check is on new orders only.

**T3b. Revoke warning on bought access.**
- In `/admin/users` Course access (`components/admin/course-access.tsx`, source from `commerce/service.ts` `listAccess`), when the active access includes a purchase, the Revoke confirm says: "This learner paid for this course. Revoke ends their access but does not refund them. To refund, use Razorpay." and needs an explicit confirm. For manual-only access the existing confirm stays.
- Also add the order link or order id (no personal text) if the admin orders screen (`admin-orders.ts`) already supports it; do not build a new screen.
- Check the teammate's `feat/admin-purchases` work in Phase 0: this may already exist in another form.

**T3c. Refund tail (accepted, document only).** A refund ends access at once, but a signed video link already issued plays up to 2 hours (`PLAYBACK_URL_SEC`, D96) and a resource link for its own short life. Add one line to `docs/specs/payments.md` and the launch checklist. No code.

**Tests.** Integration: sample course and sample bundle refused in a production-like env, allowed in test env, a real course unaffected. Component or e2e: Revoke on a purchase shows the warning text, on manual access shows the normal one. Mutation-check the env gate.

## T4. Resume, lesson URL and My Learning on real data
Needs its own short design note at the top of the work (5 bullets) because the owner has not set the exact rule yet; propose it from the text below and confirm with the owner.

**T4a. Lesson in the URL.** `real-course-experience.tsx` keeps the chosen lesson as client state. Keep `?lesson=<id>` in the URL as the learner switches lessons (`history.replaceState`, no new history entry per click or auto-advance). On load, validate the id against the lessons the viewer may see; an unknown, trashed or unpublished id falls back to the resume lesson without an error. The existing `?lesson=` read for the return from login stays.

**T4b. Resume rule.** Open at the **last-touched lesson** by this learner in this course (`lesson_progress.updated_at`, already stored), unless it is completed AND a later lesson is unfinished, then the next unfinished lesson after it. No progress yet: first lesson. A learner without a ticket (free preview only): first lesson, no resume. A read function in `catalog/service.ts` (`lastTouchedLesson(userId, courseSlug)` or inside the existing course-page data load); no new table.

**T4c. My Learning on real data.** `components/learn/my-learning.tsx` (page `(learner)/my-self/page.tsx` area, confirm the route) now shows the demo store and sample courses. Change it to list the learner's **active entitlements** (`commerce/service.ts` `listAccess`) joined with course summaries from the database (title, cover via signed link, lesson count, completed count, percent), each with **Continue** linking to `/learn/<slug>?lesson=<lastTouchedId>`. An unpublished real course still shows (dimmed, "not available right now", no Continue). Sample courses owned through the demo store may stay for the demo path; decide in Phase 0 whether the demo store is still wired anywhere real, and remove the mixing if it is not.
- Progress numbers come from `listProgress` / repo functions in catalog; commerce stays the only source of "owned" (`ownedCourseSlugs`).
- Covers are signed links that live 1 hour: the page must be per-request (never cached longer).

**T4d. After-payment landing.** The success state of T2 sends the buyer to `/learn/<slug>` (unlocked, resume rule applies: first lesson for a new buyer). The receipt email (existing job) may link the same URL; check `commerce/jobs.ts`.

**Edge cases.** A lesson removed while the page is open stays in the list until reload (accepted, known). Two devices: last-touched wins. Admin viewing a course sees the first lesson (admin has no ticket; do not write admin progress rows into learner stats). Very old progress rows for lessons since trashed are ignored. Progress write on a lesson the learner can no longer open is already refused by `checkAccess`.

**Tests.** Unit: the resume rule (table of cases). Integration: last-touched query, My Learning list for owned real course, unpublished course dimmed, no entitlement none. Playwright (desktop and 375px): URL changes on lesson click, reload keeps the lesson, bad id falls back, Continue from My Learning opens the right lesson.

---

## Rules and invariants that apply
Modules talk only through `service.ts` (catalog and commerce already import each other at run time: no top-level use). Every admin server action starts with `requireAdmin()`. zod at every boundary. No personal data in logs or events (ids only). Webhooks signature-checked and idempotent. Card data never touches our servers. Orders and entitlements stay separate (D17). Never edit a committed migration: generate a new one. Video access stays signed + expiring + entitlement-checked.

## Out of scope (kept for later, in this order of urgency)
1. **Worker as a production service with a stop alert** (infra session). One worker runs receipt emails AND video jobs (purge, upload sweep). If it is down, receipts silently stop. Launch blocker, not code in this spec.
2. Prod CloudFront, bucket, IAM role, CI/CD to ECR/ECS. Razorpay webhook must pass through CloudFront and the ALB with the raw body, uncached. `TRUSTED_PROXY_HOPS` and `x-forwarded-for` must be set by the proxy (they feed the anonymous playback limit).
3. Anonymous playback limit (30 an hour per IP, per instance): keep for MVP, re-decide before launch.
4. Watermark is a 4-spot jump, not the D96 drift: accepted for now.
5. Bundles of real courses; admin bundle screen.
6. Small loose ends: orphan `covers/` and `thumbnails/` files never swept; audit log has no screen; no foreign key from `lessons.course_slug` or entitlements to `courses`; a removed lesson stays in an open page until reload; unknown course URL answers 200 (soft 404); dev warning about `params` outside Suspense on `/learn/[slug]`; placeholder courses in report recommendations; flaky drag test `admin-workbench.spec.ts:125`; wording of locked-lesson text after Buy goes live.
7. Not hand-tested yet by the owner (see `docs/handoff.md` 22b item 12 and `docs/testing-guide.md`): the admin redesign, the ticket-holder view of an unpublished course, logged-in file download on the real bucket, real seeking and fullscreen.
8. Docs cleanup at the end: `course-content.md` status, `integrations.md`, memory, delete `docs/handoff.md` when acted on.

## Verification (end to end)
- Commands: `nvm use` (Node 22), `docker start cdl-prototype-db-1` (never `down -v`), `npm run db:migrate` (dev DB) and `npm run db:test:setup`, then `npm run lint && npm run typecheck && npm test && npm run test:int`, browser `npx playwright test` (about 12 minutes, desktop and 375px, needs internet for Turnstile). Playwright uses port 3100; the dev server stays on 3000 (bucket CORS).
- **CI and hooks (CLAUDE.md, newer than this spec's first draft):** browser tests do NOT run on pull requests; a `pre-push` hook runs lint, typecheck, format, unit tests and the e2e specs your changes touch plus `@smoke` tests (needs `docker compose up -d db`; `wip/*` branches skip it). Run `npm run test:e2e` once in full before calling a task done. Add ` @smoke` to the title of at most a few critical new tests (buy a real course, resume). Extend the path-to-spec table in `scripts/e2e-changed.mjs` if new paths are not mapped. Ask the owner to add the `full-e2e` label on the PR (payments, migrations).
- Decisions are now D1 to D109 (D104 to D109: free enrolment, coupons once per person, institution codes, offer bar). Read them in Phase 0: T2 must keep every one of them working on real courses.
- Tests use `self_test` only. The dev database `self` is the owner's.
- **Final hand test with the owner** (one pass, planned around risk): admin creates a course, cannot publish without price or lesson, publishes; cannot remove the last lesson; learner (fake SMS) buys it with the fake or Razorpay test mode, lands unlocked, watches, reloads (same lesson), opens My Learning, Continue; admin refunds or revokes (warning shown); sample course Buy is refused in a production-like run.
- Analytics: `checkout_started`, `payment_succeeded`, `payment_failed` (ids and amounts only), existing video events.

## Working agreements for the session
- Commit only when the owner asks, in related parts (code, tests, docs), message ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. The owner pushes. Never commit `docs/handoff.md`, `docs/testing-guide.md`.
- One question at a time, simple words, recommended option first. Before each non-trivial piece ask ONE prediction question (see `CLAUDE.local.md`), log it in `/home/fiftyfive/Desktop/SELF/learning/known-concepts.md`.
- Mutation-check every new rule: break the code on purpose, see a test fail, restore from a COPY and compare with `cmp`; never `git checkout` a file with uncommitted work. Never run `prettier --write` on a folder.
- Browser tests: first interaction after `goto` needs `expect(...).toPass()` (hydration race). Check phone width by element right edges. Test data must be cleaned (a stray published course changes the catalog counts).
- Say openly when a doc and the code disagree, and when you find your own mistake.

## Phase 0 result
Date 2026-12-07. Branch `feat/real-course-payments` (2 teammate commits ahead of `dev`: `5b23565`, `b822204`). Owner confirmed the refreshed list the same day.

### Status after the build (2026-12-07, nothing committed yet, browser tests NOT run yet)
| Task | Status | Evidence |
|---|---|---|
| T1 price needed to publish; no price 0 on a live course | BUILT + tested | `course-rules.ts` `checkPublishable`; `repo.ts` `publishCourseRow`, `updateCourseRow`; `course-admin.int.test.ts` |
| T1 last published lesson guard (row lock, one transaction) | BUILT + tested | `repo.ts` `lockedLessonForRemoval`; int tests incl. two-admin races; e2e `admin-workbench.spec.ts` (passed once in the first full run) |
| T2 real course buyable, price from DB, refusals | DONE by teammate | `catalog/sale.ts`, `real-course-sale.int.test.ts` |
| T2 List price removed | BUILT + tested | admin dialog, course page, rules, schemas; `list_price` written as a copy of `price` (NOT NULL) |
| T2 free enrolment by code on a real course | BUILT + tested | `real-course-sale.int.test.ts` |
| T3a samples refused where real money can move | BUILT + tested | `commerce/sample-gate.ts`; rule: NODE_ENV production AND provider not fake (owner's choice, so the deployed dev site still works); UI hides Buy via `sales-context.tsx` |
| T3b Revoke warning on bought access | BUILT, unit test; e2e written, not run | `components/admin/revoke-copy.ts`; the order link was not added (`listAccess` carries no order id) |
| T3c refund tail | DONE (docs) | `payments.md` edge cases, `open-questions.md` |
| T4a `?lesson=` in the URL (`replaceState`) | BUILT; e2e written, not run | `real-course-experience.tsx` |
| T4b resume rule | BUILT + tested | `catalog/resume-rules.ts`, `playback.ts` `lastTouchedLesson`; completing now also bumps `updated_at` |
| T4c My Learning real data | BUILT; e2e written, not run | `my-self/page.tsx`, `course-card.tsx` (progress, Continue, dimmed when unpublished) |
| T4d landing after payment | ALREADY THERE | checkout success has "Start learning" to `/learn/<slug>` (owner chose a button, not an auto-redirect) |

Open: the e2e `admin-courses.spec.ts` failed once on `learner-desktop` after the List price edit (error text lost to a timeout); not yet diagnosed. Flaky integration tests seen: an auth OTP timeout, and an assertion on `mine[0]` status "new".

New gaps found: (1) an admin could publish a ₹0 course (closed by T1); (2) editing a live course's price to 0 (closed by T1); (3) `lesson_progress.updated_at` was not touched by completion (fixed).
