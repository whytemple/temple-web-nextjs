# Open questions and flags

Update the status and date as items close. When an item closes, record the outcome in [decisions.md](decisions.md).

## Flags (need research or an external action)
| Item | Owner | Needed by | Status |
|---|---|---|---|
| Mixpanel plans, pricing and free-tier limits; request India data residency (region is fixed per project, so ask before creating it) | Lead architect | Week 1 | open |
| SMS provider choice and DLT registration under the client's legal entity. **The client handles DLT himself (Nov 2, 2026).** From him we need the approved sender name and the exact approved OTP template text; the SMS provider choice is still open. **Nov 27, 2026 (D102):** ask for the template to end with a last line `@<our domain> #{code}` (WebOTP), so Android Chrome fills the checkout and login code in by itself; this needs the final domain | Client + lead | Start week 1 | client doing DLT; provider open |
| ORVIS licence and Holland mapping: the 2010 paper (Pozzebon et al.) calls ORVIS public domain throughout; mapping matches its appendix. See [requirements/item-sources.md](requirements/item-sources.md) | Team | Before launch | **done 2026-11-03** |
| Day-1 AWS checks in Mumbai: ECS Express Mode (MediaConvert check dropped, D95; Bedrock check dropped, D62) | Developers | Day 1 | open |
| **Students' numbers from institutions (D107):** confirm with the client that each institution has its students' (or, for minors, parents') consent to share mobile numbers with us for its offer (DPDP Act 2023), and add a privacy-policy line saying we keep only a keyed hash and the last 4 digits. Also create `PHONE_MATCH_KEY` per environment in the secrets store and **never rotate it while list codes are live** (rotation breaks them; see the spec) | Client + lead | Before the first list upload in production | open |
| Repo `Kunj-Prakash-Sharma/cdl-prototype` is **public**: recommend making it private before production code lands (no branch protection; team follows branch + PR + green CI) | Kunj | Before real code is pushed | open |
| How code reaches AWS: CI only checks and builds the image, there is no deploy step. CI runs on PRs into `dev` and pushes to `dev` only; add `main` when there is a release flow | Lead architect | Before first deploy | open |
| AWS account owner and credits (client's account, or ours with a later handover) | Lead + client | Day 1 | open |
| Refund tail: after a refund a signed video link already issued still plays for up to 2 hours (D96), a resource link for its short life. Accepted, no code. Say so in the launch notes | Team | Before launch | accepted 2026-12-07 |
| Database upgrade trigger (single zone → second zone) | CTO / tech lead | Before launch | open |
| ~~Video quality ladder and default quality~~ | Developers | End of week 1 | **closed 2026-11-19** (D95): client supplies fixed 720p MP4, no ladder |
| Confirm the vendors and AWS products we assumed but the docs never named: Sentry (error tracking), ECR (image registry), Secrets Manager, CloudWatch, GitHub Actions. See `architecture/integrations.md` | Lead architect | Week 1 | open |
| IPIP permission page read by Tanu (open to use, commercial use allowed, no attribution asked). Quote in [requirements/item-sources.md](requirements/item-sources.md) | Tanu | Before launch | done 2026-10-30 |
| Email O\*NET: is commercial use allowed, and which licence covers reworded items? (their pages disagree: CC BY 4.0 vs CC BY-ND). Draft written 2026-10-30. Only needed to upgrade RIASEC to the Mini-IP; no O\*NET wording is copied now | Tanu sends | Not blocking launch | draft ready, not sent |
| Migration `0011` seeds the two real courses (`interview-modules`, `resume-masterclass-modules`) with placeholder text into every new database, including deployed dev. We want dev to start empty so the admin creates courses fresh. **Do not edit or delete 0011** (it also creates the `courses` and `course_content` tables, and several tests use those slugs: `tests/e2e/admin-courses.spec.ts`, `video-admin.spec.ts`, `learner-lesson-details.spec.ts`, `catalog/*.int.test.ts`). Options: (a) leave it and delete the two rows by hand on dev, (b) a NEW later migration that removes them only when they have no lessons, (c) edit only the two INSERTs out of 0011 and update the tests. Noted 2026-12-07, not decided | Dev team | Before launch | open |
| **Serve images through CloudFront.** Course covers, lesson thumbnails and learner pictures are S3 presigned links (1 hour) from `storage.viewUrl`, straight from the private bucket in ap-south-1; only video can use CloudFront (signed URLs, `integrations/video`). To build: sign CloudFront URLs for images the way video does (same key pair, a path behaviour for `covers/`, `thumbnails/`, `lesson-thumbnails/`), keep the S3 link as the dev fallback, and update `architecture/integrations.md`. Faster pages and no per-request signing against S3. Agreed 2026-12-15, not started | Developers | Before launch | open |
| **Real Cloudflare Turnstile keys.** `.env.example` and dev use Cloudflare's public test keys (invisible widget, always passes), so the bot check on OTP send and admin login blocks nothing. Before launch: create a Turnstile widget for the production domain, put `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in the production secrets store (never the test keys), and check that env validation refuses the test keys in production. Needs the final domain | Lead + client (domain) | Before launch | open |

## Client inputs
From the Scope of Work. Dates are "to give" unless stated.
| Input | Needed by | Status |
|---|---|---|
| First 3 to 4 courses (videos, PDFs, descriptions). Not blocking the build: we use sample videos until they arrive (D67) | Nov 5, 2026 | agreed |
| Video file spec (D95): MP4 and 720p confirmed Nov 19, 2026. Still to confirm in writing: H.264 + AAC, bitrate (about 2.5 Mbps or less), **fast-start** (`moov` at the front, or we fix with `ffmpeg -movflags +faststart`), a poster per lecture (optional), and a sheet mapping each file to course and order. Planning size 4 courses x 10 lectures x 40 min; real size not known | to give date | partly confirmed |
| Brand name, logo, colours, website address, name shown in login SMS | to give date | open |
| Brand name, logo, colours, website address, name shown in login SMS | to give date | **name and logo given 2026-11-24** (D93: TEMPLE). **Colours: navy and gold from the logo (D94).** Still open: website address, SMS sender name |
| Payment account in the client's business name (KYC; GST status) | to give date | open |
| Privacy, terms and refund pages | to give date | pages built (D114, draft, not lawyer-reviewed). Client fills `src/config/legal.ts` placeholders and a lawyer reads the copy |
| Approval of the 50-question bank wording, scoring cut-offs and report cards (style B, "Balanced" middle cards) | to give date | **approved 2026-11-03** (D69). Client's one change: even answer labels, applied |
| Approval of the question sources (the pool) | to give date | **approved 2026-11-03** as part of the bank approval |
| Sign-off on the scoring rules that are our own choices (bands 37/63, spread 13, minimum 80%, tie order R-I-A-S-E-C, straight-lining) | to give date | **approved 2026-11-03** (D69). The quiz stays at 2 questions per trait or type, so the thresholds fit as designed |
| Report footer wording about validity ("a first look ... not a validated test ... based on Holland's six interest types") | to give date | **temporary line in use; confirm with the client and a lawyer later** |
| Variants: the approved pool has one wording per question. For the 22 live questions we draft 2 more wordings each (3 per question, D62/D69); the client sees them before launch | Lead + client | drafts by us, client review open |
| Helpline link and wording (also for the self-harm stop message), plus the blocked-word list for the name check (chat spec). A dummy helpline stays in place until the client gives the real one | to give date | open |
| Final prices, bundles, maximum discounts, refund policy | to give date | open |
| Payments (D99): which bundles to sell and their prices; launch coupons; turn on **auto-capture** in the Razorpay dashboard; live keys and the production webhook URL after KYC; GST status for receipts and invoices | to give date | open (test account exists) |
| Orders and user deletion: orders block deleting a user (financial record). How long orders are kept, and what a deletion request does to them (anonymise?), needs the client and a lawyer | to give date | open |
| One team email address for callback alerts | to give date | open |
| Confirmation: no raw chat text stored (D18) | to give date | open |
| Final domain (needed for SES DKIM/SPF and sender name) | to give date | open |
| Confirm: free lecture previews need **no login** (D66, direction from us on Nov 2, 2026; the client has not confirmed). Replaces the earlier "first lesson needs login" question | to give date | open |
| Confirm: login by phone **or email** with the same OTP (D65, Nov 2, 2026). Spec comes later; email needs the final domain for SES | to give date | open |
| Admin phone numbers: how many and which (expect 2 to 4); they get the admin role at login (D64) | to give date | open |
| Confirm the video protection level with the client: watermark code plus signed links, no DRM, no download button (D40, D96). The signed URL can still be shared for up to 2 hours | to give date | open |
| Wording of the learner notice "Lessons are watermarked with your learner ID" (video spec, D96) and where it also appears in the terms. DRAFT in `src/config/` until the client and a lawyer confirm | Us + client | Before launch | open |
| Legal review: no age gate with many users under 18 (DPDP Act) | client | open |
| Report personality cards (15) are **DRAFT text** (D72). Copy the client-approved wording from the client sample page into `report-copy.ts` and remove the draft marker before any real learner sees a report | Us | Before launch | open |
| Persona copy for the 7 personas (D81, D88): names, taglines, 3 strengths and 2 growth areas each. **DRAFT** in `report-copy.ts` until approved | Us + client | Before launch | open |
| RIASEC-to-course mapping for the 8 V5 sample courses (D86) is temporary; client supplies the real tags per course (#4665). The rule is built (D114, [specs/course-suggestions.md](specs/course-suggestions.md)); client still to confirm 3/2/1 points, top-3 shown, and the flat-profile fallback | Client | with the real courses | open |
| V5 Home mini-chat (4 own personas) duplicates Discover: recommend replacing it with a "Start discovery" button | Design + client | before the Home build | open |
| Legal review of the under-18 consent route (D71): the login/terms line telling parents to log in for a learner under 18, and the age-based consent wording on the callback form. Exact wording needs the client's lawyer | client | open |

## V5 design vs earlier decisions (D91, Nov 17, 2026)
The V5 screens show things that earlier decisions rule out or that have no data yet. Settled item by item in D92 (Nov 18, 2026); two items stay open until their screen is built.
| Item in V5 | Conflicts with / needs | Backend change if accepted | Status |
|---|---|---|---|
| Guide is called **"MIRA"** | Docs and code say Meera | No (one value in `src/config/brand.ts`) | **Decided (D92):** Mira |
| **Certificates** (course card meta, "Your certificates", certificate dialog) | Out of Phase 1 (CLAUDE.md, design-system) | Yes: completion records, certificate issuing | **Decided (D92):** not built |
| **Payment method and bank picker** on the course page | Card data never touches our servers; hosted checkout only | Yes: `commerce` module with Razorpay hosted checkout (V5 screen can only be the review step) | **Decided (D92):** not built; hosted checkout only |
| **"How we score"** page | D72 skipped it (V2 sample) | No for a static page | **Decided (2026-11-18):** not built for now; no link to it anywhere (report, quiz rail). Add it back only when the client asks |
| **Coupon NEWYEAR26 and 25% off prices**, offer bar | Final prices and discounts are an open client input | Yes for real coupons (`commerce`); no for a static offer bar | **Decided (D92, D100):** the code is sample content; it shows a "with code" price only when an admin coupon with that code exists. One price per course, no struck-out price. **Dec 3, 2026 (D108):** the bar is admin data now; the admin picks its coupon and text |
| **Student stories** with names on the home page | Needs real, approved stories (no invented people or stats) | No | **Decided (D111):** 8 real testimonials, "In their own words" (`src/content/testimonials.ts`) |
| Report **persona title** ("The Curious Thinker") and **scored strengths** ("Problem solving 94") | Not in the report data; wording needs client approval (like D69) | Yes: `chat` report data and `report-copy.ts` | **Decided (D92), then D88:** the persona (name, tagline, 3 strengths, 2 growth areas, DRAFT wording) is real report data, shown on the report and PDF since 2026-11-20. Scored strengths are not built |
| **"Choose two"** answer type in the quiz | Question set has single-choice and scale only; scoring and stored answers assume one value | Yes: `chat` question set, answer storage, scoring | **Decided (D92):** sample UI, answer not stored or scored |
| **Courses, course page, My Learning** with real data | Courses are a static file; no orders, entitlements or progress yet | Yes: `catalog`, `commerce`, `video` modules (big features, spec first) | **Decided (D92):** V5 on sample data now, wired later |
| **Course search** on V5 Courses | E7 says search is not in Phase 1 | No (client-side filter of the list) | **Decided (2026-11-18):** kept, client-side filter |
| **"Book a free call"** on the home page (phone form, no report needed) | Callbacks need a finished report and a logged-in learner (D71) | Yes: `leads` (anonymous callback request with consent, rate limit and bot check) | **Decided (D85, D90):** a logged-in learner books from Home with no report; anyone else goes to login and back to Home. Built 2026-11-20; the phone is the verified login number, not a typed one
| **Career coach card** (name, "free 15-min call", "English or Hindi", "replies within a day") | Real coach and call terms are client inputs | No | **Sample content** in `content/samples.ts` until the client confirms (home, 2026-11-18)
| **Home hero chat** runs inside the home page, with typed free text | Client feedback 4973: chat starts on /discover. No free text in the chat (name only) | No | **Decided (2026-11-18):** hero links to /discover; the card on the home page is a static preview
| **Course prices, 25% off, Hit/Blockbuster tags, cart and Buy now** on the home shop | Prices and discounts are open; purchase counts are learner counts (out of Phase 1); no `commerce` | Yes: `catalog`, `commerce` | open: home shows real catalog courses with no prices until row 8 / `commerce`

## Chat inactivity timeout
Config `CHAT_INACTIVITY_MINUTES`, default 30. Client may tune it. (Decision D58.)

## Payments + video merge (Dec 2, 2026): read before touching either flow
`feat/payments` (PR #6) was merged into `feat/video-s3`. Entitlements are the seam between the two: a paid order writes them, the video player and downloads read them. Decisions: D99–D103 (payments D95–D98 were renumbered D99–D102; D103 is the entitlements rule).

**Rules a change must not break**
| Rule | Why | Where |
|---|---|---|
| Entitlements allow SEVERAL active rows per user and course (one per paid order, plus at most one manual row). Never add a one-active-row-per-course index back. | A bundle that holds an owned course must still grant it, and refunding the single order must not take away what the bundle paid for (D103) | `commerce/schema.ts`, test "refunding the SINGLE order" |
| A purchase row always has an `order_id`; a manual row never has one (database check). Paid grants only go through `repo.markPaid`; `grantAccess` is manual only. | Traceability, idempotency (webhook vs browser confirm race) | `commerce/repo.ts`, `service.ts` |
| Access is read only through `commerce.hasAccess` / `ownedCourseSlugs`. | One source of truth for the player, downloads, cards and My Learning | all callers |
| Orders are never deleted; an order blocks deleting its user. | Financial record (D17, D99) | `orders.user_id` restrict |
| New integration tests must NOT use a user id starting `commerce-test-`; the payments test cleans that prefix. Video's entitlement test uses `entitlements-test-`. | Files run in parallel against one DB | `service.int.test.ts` |
| Migrations: `0014_payments_orders_coupons` replaces payments' own `0008`. A database that ran payments' `0008` must be reset. After any pull: `npm run db:migrate` and `npm run db:test:setup`. | Two branches both made `entitlements` | `drizzle/` |

**Open items (found while merging; none blocks the merge)**
| Item | Owner | Needed by | Status |
|---|---|---|---|
| **Real (database) courses cannot be bought yet.** Checkout sells sample courses and fixed bundles from `courses.ts` only; real courses keep disabled "coming soon" Buy buttons. To build: price read from `courses.price` at order time (the order already snapshots it), refuse unpublished (D98) and unpriced courses, still grant if a payment lands after an unpublish, check slug clashes between sample and real | Developers | Before launch | in progress (2026-12-07): [payments.md, Real courses](specs/payments.md#real-courses-added-2026-12-07) |
| **Sample courses and sample bundles are sellable in production and have no lessons there** (dev seed only; the catalog lists samples in every environment). A buyer would pay for an empty course. Decide: hide samples and bundles in production, or replace them with real courses before launch (E14-S5) | Owner + client | Before launch | open |
| **Price display conflict:** real courses still have an admin "List price" and a struck-out price on their page; D100 says one price, no struck-out price. Cards already show one price. Decide: drop the list price from real courses, or relax D100 | Owner | Before real courses are sold | open |
| **Admin Revoke on a bought course has no warning** and ends all active access, paid included. Build the warning; decide what a refund should do to a manual grant beside it (today: nothing, it stays) | Developers | Before live payments | open |
| **Refund vs playback:** a refund ends access at once, but a signed playback link stays valid up to 2 hours (D96) and a resource download link until it expires; the learner is not told. Accept, or shorten links for refunded learners | Owner | Before live payments | open |
| **One worker runs the receipt email AND the video jobs** (purge, upload sweep). The worker is not a production service yet (hardening 4), so receipts would silently stop if it is down. Needs the infra session: run the worker as a service plus an alert when it stops | Kunj / infra | Before launch | open |
| **Razorpay webhook through CloudFront and the ALB:** `/api/webhooks/razorpay` must pass POST bodies through untouched and uncached (the signature is checked on the raw body); `TRUSTED_PROXY_HOPS` must match the real chain. Register the production webhook URL after KYC | Kunj | Before live payments | open |
| **Rate limits are per app instance** (checkout, coupon checks, playback, progress). With several ECS tasks the real cap is limit × tasks: fine against floods, not a billing control. Decide if a shared store is needed | Developers | Before scale-out | open |
| **Deleting a buyer's account is blocked by their orders** (financial record). The account-deletion / data-privacy flow has to anonymise instead of delete | Owner + legal | Before launch | open |
| **`catalog` and `commerce` import each other** (playback needs `hasAccess`, checkout needs product prices). It works because the calls happen at run time; no top-level code may use the other module. Consider moving `hasAccess` behind a small interface | Developers | Later | open |
| **Hand-test list for this merge (not done):** the merged course card (fade and Sample badge on `/learn` and Home, Buy now popup on a sample course, "View course" on a real one), full checkout on a sample course with the fake gateway then opening its lesson video, a refund then the lesson locking again, admin Course access with a bought row | Owner | Before the next merge to `dev` | open |

## Live sessions (D119, Dec 18, 2026)
Spec: [specs/live-sessions.md](specs/live-sessions.md). The `P2-*` boards carry sample choices; these are the ones still open.
| Item | Owner | Needed by | Status |
|---|---|---|---|
| **One-day phone test** of LiveKit (and IVS as the fallback) on 5–10 real phones: budget Android on 4G, iPhone Safari, a link opened from WhatsApp. Measure data per hour, sound after a tap, Wi-Fi → 4G recovery. Decides the vendor before signing up | Developers | Before slice 2 | open |
| **LiveKit Cloud account:** whose account (client's or ours with a handover), Ship plan ($50 a month), ask support to lock the project to the India region, webhook URL, the egress IAM user (PutObject on `live-recordings/*` only). Send the vendor questions from the research report | Lead + client | Before slice 2 in production | open |
| **SES adapter** (separate story, first): needs the final domain, DKIM/SPF and the sandbox exit (same blockers as D55) | Developers + client (domain) | Before slice 1 is switched on | open |
| Session prices, the first sessions' dates and the coaches (names shown to learners, mobile numbers; each coach logs in once before being added as a host) | Client | Before the first session is published | open |
| **Refund policy for sessions:** the spec refunds automatically on an admin cancel and offers a self-serve refund after a reschedule. Anything else (a learner who cannot come) follows the refund policy through Help. Add a sessions line to `/refund-policy` (D114) | Client + lawyer | Before paid sessions | open |
| **Recording:** default 30 days available, files deleted 30 days after the end date. Confirm both numbers | Client | Before slice 3 | open |
| **Privacy policy lines:** live questions are stored 30 days, attendance (join times, minutes) is kept, recordings include the voices of learners who speak. Update `/privacy` | Us + lawyer | Before the first live session | open |
| **Under-18 learners speaking on a recorded session** (DPDP Act): the "invited to speak" consent line is the only notice. Legal review, like the other under-18 items | Client + lawyer | Before talk mode is used | open |
| **Wording (DRAFT):** the 5 emails, the recording notice on the session page, the "invited to speak" line, the removed and cancelled messages | Us + client | Before launch | open |
| **Seats and the 1,000-connection project limit:** `LIVE_MAX_SEATS` defaults to 500; overlapping sessions share LiveKit's 1,000 connections (the admin sees a warning, not a block). Confirm the largest expected session | Client | Before slice 1 is switched on | open |
| **`live` and `commerce` import each other** at run time (commerce reads a session's price, live reads access), the same pattern as `catalog` ↔ `commerce`. No top-level code may use the other module | Developers | Later | open |
