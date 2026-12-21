# Spec: Live sessions (Phase 2, LiveKit)

- **Status:** draft (Dec 18, 2026). Interview done, nothing built. Build in 3 slices (below), each its own PR into `dev`, behind `LIVE_SESSIONS_ENABLED`.
- **Owner:** Tanvi
- **Related decisions:** **D119** (this spec's choices), D40 and D96 (signed links, watermark), D46 (typed input), D55 (email), D70 (helpline), D83 (buying needs login), D84 and D108 (coupons, offer bar), D99 (refunds), D101 and D102 (checkout popup, name and email), D103 (entitlements), D105 (₹0 enrolment), D114 (refund policy), D116 (where full phone numbers show)
- **Design:** the 13 `P2-*` boards at the bottom of the V5 canvas, https://claude.ai/artifact/LZQHUV8x22RTPgQTFGPwbh (learner row, phone and email row, admin and host row). The boards are a proposal: **where a board and this spec differ, this spec wins.**
- **Vendor research:** [reports/Managed live video services compared.md](../../reports/Managed%20live%20video%20services%20compared.md). LiveKit Cloud first, Amazon IVS as the backup adapter.

## Goal
A learner finds an upcoming live class on `/live`, registers (free) or buys it (paid), gets email reminders, and joins it **inside our own page** on a phone or laptop. In the room they watch the coach, ask private questions and, when the host allows it, speak. Afterwards they watch the recording until a date the admin sets. Admins create, publish, reschedule and cancel sessions (a cancel refunds everyone). Coaches run them from a host studio.

## Decisions from the interview (Dec 18, 2026)
| Topic | Decision |
|---|---|
| Access | Each session has its own price, or ₹0 for free. Free still needs login and a Register tap, and is stored as a **₹0 order** (provider `free`, as D105). One registration per learner per session |
| Delivery | Always LiveKit inside our page. One optional **backup link** (Meet, Zoom or Teams) that the host switches on during an outage. It is shown only to registered learners, only inside the room and only while it is switched on. That link can be forwarded: accepted risk, outage only |
| Interaction | **Private typed questions** to the host. **Talk mode** is a per-session switch: the learner raises a hand, the host invites them, microphone only (never camera), at most 2 learners speaking at once |
| Recording | LiveKit records to our S3 in Mumbai. **Registered learners only**, in our player with their watermark, until the admin's date. No sale after the session |
| Admin cancel | **Automatic full refund** for every paid order, through the payments wrapper (a job, idempotent). Amends D99 for session cancels only |
| Reschedule | The seat is kept. The "time changed" email and the session page offer **"Can't make the new time? Get a full refund"** until the new start |
| Discounts | **Coupons only.** A coupon can name one session. A coupon with no product never applies to a session. No institution offers on sessions |
| Hosts | Admin adds 1 to 3 **hosts per session by mobile number** (the coach must have logged in once). A host sees only their own sessions' studio and has no admin access. Admins can open any studio |
| Email | The **SES adapter is a separate story, built first** (it also makes receipts real). This spec adds the session templates. Slices work on the fake adapter until SES lands |
| Questions | **Stored:** max 300 characters, plain text, abuse-word check, a self-harm phrase is not sent and shows the helpline (as D70). The host sees the **first name only**. Private answers appear in My Learning. Rows are **deleted 30 days after the session**. Never in logs or analytics |
| Seats | **"Only X seats left" when fewer than 20 remain**, and "Full". No registered count anywhere a learner can see |
| Build | One spec, **3 slices**, each its own PR |

## Words used here
- **Session:** one scheduled live class (table `live_sessions`). Not the login session.
- **Registration:** the learner's access to a session (`session_access`, owned by `commerce`), always tied to an order (paid or ₹0).
- **Host:** a coach listed on the session, or any admin.
- **Room:** the LiveKit room for one session. Its name is opaque (`live-<sessionId>`), stored as `room_ref`.
- **State** (derived by a pure function `sessionState(session, now)`, never stored):

| State | Rule |
|---|---|
| `draft` | `status = draft` |
| `cancelled` | `status = cancelled` |
| `scheduled` | published, now < `starts_at` − 15 min |
| `open` | published, join window open (now ≥ `starts_at` − 15 min), not live yet, not ended |
| `live` | `went_live_at` set, `ended_at` empty |
| `ended` | `ended_at` set, or now > scheduled end + 30 min |

Scheduled end = `starts_at` + `duration_min`.

## Timing rules (all shown in India time, "IST" printed next to every time)
| What | When |
|---|---|
| Register or buy | From publish until the scheduled end, while seats remain |
| Learner **Join** button | From `starts_at` − 15 min until the session ends. Late join is allowed |
| Host studio (rehearsal) | From `starts_at` − 60 min |
| **Go live** allowed | From `starts_at` − 15 min until the scheduled end |
| Auto end | Scheduled end + 30 min, if still live or never started (job) |
| 24 h reminder | Once `starts_at` − 24 h has passed, before `starts_at` − 2 h, only for registrations made before `starts_at` − 24 h |
| 1 h reminder | Once `starts_at` − 60 min has passed, before `starts_at`, only for registrations made before `starts_at` − 60 min |
| Reschedule refund | Until the new `starts_at` |
| Recording | Ready a few minutes after the end, watchable until 23:59 IST on `recording_until` |
| Question text deleted | 30 days after the session ended |
| Recording file deleted | 30 days after `recording_until`. The admin may extend the date before then |

Constants live in `src/config/live.ts` (one place, easy to tune): `JOIN_OPENS_MIN = 15`, `HOST_OPENS_MIN = 60`, `AUTO_END_AFTER_MIN = 30`, `SEATS_LEFT_SHOW_UNDER = 20`, `QUESTION_MAX = 300`, `ANSWER_MAX = 1000`, `QUESTIONS_KEEP_DAYS = 30`, `MAX_SPEAKERS = 2`, `MAX_HOSTS = 3`, `RECORDING_DEFAULT_DAYS = 30`, `RECORDING_DELETE_AFTER_DAYS = 30`, `RECORDING_MAX_DAYS = 365`, `DURATIONS = 30..180 step 15`, `BACKUP_LINK_HOSTS`.

## Scope (by slice)

### Slice 1: Sell (admin, pages, registration, emails)
1. **Admin sessions list** `/admin/live` (P2-Admin-Sessions): tabs Upcoming, Drafts, Past, Cancelled. Tiles: upcoming sessions, registrations in the next 30 days, net session revenue (paid minus refunded). Table: title, date and time IST, hosts, price, "registered / seats", state, links (Edit, Studio, Report). "Live sessions" item in the admin nav.
2. **Create and edit** `/admin/live/new`, `/admin/live/[id]` (P2-Admin-Session-Edit). Fields and rules:
   - title 5–80, summary 20–160, description 20–2,000 (plain text, never HTML), optional cover image (same upload as course covers, key `covers/live/<id>/…`)
   - slug made from the title, editable while draft, **locked after publish**
   - date and start time (IST, 15-minute steps, in the future), duration 30–180 min
   - price ₹0 (free) or ₹1–₹50,000; seats 1–`LIVE_MAX_SEATS`
   - hosts 1–3: mobile number plus the name shown to learners (2–40 letters)
   - switches: questions (on), talk mode (off), record (on); recording available until (default session date + 30 days, max + 365 days)
   - backup link: optional, https only, host in `BACKUP_LINK_HOSTS` (`meet.google.com`, `zoom.us`, `*.zoom.us`, `teams.microsoft.com`, `teams.live.com`), max 300 characters
   - **publish checklist:** all required fields, at least one host, start in the future
   - warning (not a block) when another published session overlaps in time: one LiveKit project allows 1,000 connections in total
   - **after publish:** changing the start or the duration is a **reschedule** (sets `rescheduled_at`, sends "time changed", opens the refund offer); a price change affects new buyers only; seats cannot go below active registrations
   - **delete:** drafts only
   - **cancel:** a published session that has not ended, or one that ended without going live. Confirm dialog with an optional note to learners (max 300 characters, plain); then refunds and the cancel email (below)
3. **Public list** `/live` (P2-Sessions): server-rendered, no login. Upcoming sessions (cards: date tile, title, hosts, time IST, duration, price or Free, "Only X seats left", Full, "Registered" for a logged-in learner) and a Past tab (titles and dates only; "Recording" badge for the learner's own). Filter: All, Free, Paid. A month calendar view of the same data (no extra API). Cancelled and draft sessions are not listed. "Live sessions" link in the site header.
4. **Session page** `/live/[slug]` (P2-Session, P2-Phone-Session): public, server-rendered, with a small client island for the learner's own state. The 5 states on the board: not registered, registered (countdown, "Add to calendar", Join from 15 min before), live now (Join), ended (recording or "recording soon"), full. Plus cancelled ("This session was cancelled", the note, "Refund on its way" for buyers). The page always says "This session is recorded" when recording is on, and the recording end date.
5. **Register or buy** through the existing checkout popup (`components/learn/checkout-modal.tsx`, D101/D102): login by OTP inside it, name and email required. **Free:** "Register for free", never opens Razorpay (₹0 order, provider `free`). **Paid:** normal Razorpay flow with product kind `session`. Refuses: `already_registered`, `session_full`, `session_closed` (ended, cancelled or not published).
6. **Add to calendar:** `GET /live/[slug]/calendar.ics` (public, no personal data: title, start, end, page URL) and a Google Calendar link built on the page.
7. **My Learning, Live sessions tab** `/my-self/live` (P2-MySessions): next session with countdown and Join, other upcoming ones, past ones (recordings arrive in slice 3), cancelled and refunded ones. Slice 2 adds "Your questions and answers".
8. **Emails** (templates in the email wrapper; sent by a job): registered (with the calendar link), 24 h reminder, 1 h reminder, time changed (old and new time, refund button), cancelled (note, refund line for buyers). Sent to the profile's `contactEmail`. Idempotent per (session, learner, kind, start time).
9. **Refunds:** a new commerce refund job (D99 amended): admin cancel refunds every paid order of the session; a learner's reschedule refund refunds their own; a duplicate paid registration refunds the second order. ₹0 registrations are just ended. Access ends at once; the money side is applied by the existing `refund.processed` webhook.
10. **Coupons:** the admin coupon form can target one session. The offer bar's "with code" line shows on a session page only when the bar's coupon targets that session.
11. **Feature switch:** `LIVE_SESSIONS_ENABLED` (server env, default `false`). When it is off, the header link, `/live`, `/live/*`, `/my-self/live` and `/host/*` are hidden (404). Admin pages always work, so sessions can be prepared before launch.

### Slice 2: Run (room, host studio, questions, attendance)
12. **Live wrapper** `src/integrations/live/` with a `fake` and a `livekit` adapter (interface below), plus the signed webhook `POST /api/webhooks/livekit`.
13. **Learner room** `/live/[slug]/room` (P2-Live-Desktop, P2-Phone-Waiting, P2-Phone-Live, P2-Phone-States). Login plus registration required.
    - **waiting screen** before go-live: countdown, "The coach will start soon", sound test, data-saver switch
    - **stage:** screen share large with the camera in a corner, or the camera alone; LIVE badge and elapsed time
    - **drifting watermark** with the learner's `watermark_id` (the same component as lessons, D96)
    - **"Tap for sound"** overlay when the browser blocks audio (iPhone)
    - **quality menu:** Auto, Data saver (lowest simulcast layer), Audio only (video unsubscribed)
    - **fullscreen** on the wrapper, so the watermark stays
    - **Questions panel:** ask, see your own questions and private answers
    - **Leave** button
    - **states:** reconnecting; "Opened on another device" (LiveKit duplicate identity); removed by the host; coach not connected; session ended ("Recording will be ready soon")
    - **backup link card** when the host switches it on
    - banner in WhatsApp, Instagram or Facebook in-app browsers: "Open in Chrome or Safari for the best video"
    - unsupported browser: "Your browser can't play live video. Open this page in Chrome or Safari"
14. **Host studio** `/host/[sessionId]` (P2-Host-Studio), and `/host` (the coach's own sessions; "Host studio" in the user menu when they host an upcoming session).
    - **rehearsal:** from 60 min before; learners waiting do not see or hear the host
    - **Go live / End session** (with confirm)
    - **media:** camera, microphone, screen share, device picker
    - **switches** (pushed to learners at once): questions open, talk mode (only if the session allows it), backup link on
    - **Questions inbox:** tabs New, Answered, Hidden; per question: Answer privately, Answered live, Hide
    - **People panel:** connected learners by first name, count connected / registered, Remove (kicks them for the rest of this session)
15. **Questions:** stored, checked, sent to the hosts live (signal), answers sent to the learner live and kept in My Learning until deleted.
16. **Attendance:** from LiveKit webhooks (joined, left, room finished) into `live_attendees`: first joined, seconds connected, connections.
17. **Auto end** job, so a forgotten session does not keep a room open.

### Slice 3: Talk, recording, report
18. **Talk mode.** The learner taps "Raise hand" and the host sees it (People and Hands). The host taps Invite, and the learner sees "You're invited to speak. This session is recorded, so your voice will be in the recording." The learner taps "Turn on mic" or "No thanks". The host's Stop ends speaking.
    - At most 2 speakers at once; the server checks this.
    - Microphone only: a learner never gets camera or screen share.
    - "Talk mode is off" note in the Hands tab when the switch is off.
19. **Recording:** starts at Go live, stops at End (or auto end) when `record` is on.
    - LiveKit room-composite egress (built-in `speaker` layout, 720p) writes an MP4 to the video bucket. If the recorder restarts, there may be several parts, played in order.
    - Playback: `/live/[slug]/recording` (also reached from My Learning), through the existing signed-URL player with the watermark, 2-hour links refreshed (D96).
    - Purge job deletes the files 30 days after `recording_until`.
20. **Admin report** `/admin/live/[id]/report` (P2-Admin-Session-Report):
    - attendance table: name, registered at, paid ₹ or Free, joined yes/no, first joined, minutes, spoke; no phone numbers, per D116
    - CSV download, same rules as the callbacks CSV: UTF-8 with BOM, IST, cells starting with `= + - @` neutralised
    - questions table until they are deleted (then "Questions are deleted 30 days after the session")
    - recording card: parts, length, preview, change the until date
    - money: paid orders, net, refunded
    - emails sent per kind
21. **Question purge** job (30 days after the session).

## Out of scope (not in any slice)
- Public chat, polls, reactions, breakout rooms, learner cameras, learner screen share
- Waitlist, session series or bundles of sessions, a "recording only" product
- Free access for course owners, institution offers on sessions, admin manual registration (comp seats)
- Learner self-cancel outside a reschedule: refunds follow the refund policy, asked through Help, done by the team in the Razorpay dashboard. The existing webhook ends access
- A whole session delivered on Zoom, Meet or Teams (only the backup link)
- SMS or WhatsApp reminders, calendar sync, captions, dial-in, HLS large-audience mode, a custom recording layout
- Certificates, ratings, learner counts, viewer counts shown to learners
- The SES adapter itself (separate story, first)

## Files and interfaces

### New module `src/modules/live/`
Files: `schema.ts`, `repo.ts`, `service.ts`, `actions.ts`, `rules.ts` (pure: `sessionState`, `joinWindow`, `seatsLeftLabel`, `validateSessionInput`, `isAllowedBackupLink`, `rescheduleRefundEligible`, `icsFor`), `limits.ts`, `jobs.ts`, `emails.ts`, `events.ts` (analytics), tests next to them. Split at about 300 lines.

**Schema** (slice 1 unless marked):
- `live_status` enum: `draft`, `published`, `cancelled`. `live_end_reason`: `host`, `auto`. `live_role`: `learner`, `host`. `live_question_status`: `new`, `answered_private`, `answered_live`, `hidden`. `live_email_kind`: `registered`, `reminder_24h`, `reminder_1h`, `rescheduled`, `cancelled`. `live_recording_state`: `recording`, `ready`, `failed`, `deleted`.
- **`live_sessions`**
  - `id` uuid pk, `slug` text unique, `title`, `summary`, `description`, `cover_key` null
  - `starts_at` timestamptz, `duration_min` int, `price_paise` int (0 = free), `seats` int, `status`
  - `questions_enabled` bool (true), `talk_enabled` bool (false), `record` bool (true), `recording_until` date null (IST day)
  - `backup_url` text null; runtime switches `questions_open` (true), `talk_on` (false), `backup_on` (false)
  - `provider` text, `room_ref` text
  - `published_at`, `went_live_at`, `ended_at`, `end_reason`, `rescheduled_at`, `cancelled_at` (all null)
  - `cancel_note` text null (≤300, plain, shown to learners)
  - `created_by` text, `created_at`, `updated_at`
  - index (`status`, `starts_at`)
- **`live_session_hosts`**: `session_id` fk cascade, `user_id` fk `auth_user` cascade, `display_name` text (**PII**: the coach's public name), `added_at`. pk (`session_id`, `user_id`).
- **`live_emails`**: `session_id`, `user_id` (fk cascade), `kind`, `key` text (the `starts_at` the email was about, ISO), `sent_at`. pk (`session_id`, `user_id`, `kind`, `key`). This is the idempotency record; no addresses stored.
- **`live_attendees`** (slice 2):
  - `id`, `session_id`, `user_id` fk cascade, `role`
  - `identity` text: random `p_` + 12 characters for learners, `h_` + 12 for hosts, made at first join. Never the user id, name or phone
  - `first_token_at`, `first_joined_at`, `open_since` (null when disconnected), `seconds_connected` int 0, `connections` int 0
  - `spoke` bool false (slice 3), `removed_at`
  - unique (`session_id`, `user_id`), unique (`session_id`, `identity`)
- **`live_questions`** (slice 2): `id`, `session_id`, `user_id` fk cascade, `text` (**free text, may hold personal data: max 300, deleted 30 days after the session, never logged**), `status`, `answer` null (≤1000), `answered_by` null, `created_at`, `answered_at`. index (`session_id`, `created_at`).
- **`live_events`** (slice 2): `provider`, `event_id`, `type`, `received_at`. pk (`provider`, `event_id`). Webhook idempotency only, no payload.
- **`live_recordings`** (slice 3): `id`, `session_id`, `part` int, `provider_ref` (the egress id), `file_ref` (video wrapper `providerRef`), `state`, `started_at`, `ended_at`, `duration_sec`, `size_bytes`. unique (`session_id`, `part`).

**Service** (`service.ts`; every function that needs a role calls `requireUser`/`requireAdmin` in the action and checks again inside, like D105). Results are `{ ok: true, … } | { ok: false, code }`, never thrown for expected cases (D64).

Public and learner:
- `listPublicSessions(input: { tab: "upcoming" | "past"; filter: "all" | "free" | "paid"; userId: string | null; now?: Date }): Promise<SessionCard[]>`
- `getSessionPage(slug: string, userId: string | null, now?: Date): Promise<SessionPageView | null>`: state, price, `seatsLabel` (`null | "few" | "full"` plus the number for "few"), `registered`, `joinOpensAt`, `canJoin`, `rescheduleRefund: { until: Date } | null`, recording summary
- `getSessionForSale(slug: string, now?: Date): Promise<SessionForSale | null>`: `{ sessionId, slug, title, pricePaise, seats, startsAt }`, only while registration is open (commerce calls it)
- `calendarFile(slug: string): Promise<string | null>` (ICS text)
- `mySessions(userId: string, now?: Date): Promise<MySessionsView>`: upcoming, past, cancelled; questions and answers from slice 2
- `requestRescheduleRefund(userId: string, slug: string): Promise<Result>`: checks the window, calls `commerce.refundSessionOrder`. Codes: `not_eligible`, `window_closed`
- `joinSession(userId: string, slug: string, device: "phone" | "desktop"): Promise<Result<{ url: string; token: string; expiresAt: Date; watermarkId: string; room: RoomStateView }>>`. Codes: `not_registered`, `not_open_yet`, `ended`, `cancelled`, `removed`, `rate_limited` (slice 2)
- `roomState(userId: string, slug: string): Promise<Result<RoomStateView>>`: phase (`waiting | live | ended`), `questionsOpen`, `talkOn`, `backupOn`. Used on reconnect, and polled by the fake client (slice 2)
- `backupLink(userId: string, slug: string): Promise<Result<{ url: string }>>`: only registered, only while `backup_on` (slice 2)
- `askQuestion(userId: string, slug: string, text: string): Promise<Result<{ questionId: string }>>`. Codes: `questions_closed`, `too_long`, `empty`, `rephrase` (abuse word), `self_harm` (UI shows the helpline from `src/config/helpline.ts`), `rate_limited` (slice 2)
- `myQuestions(userId: string, slug: string): Promise<MyQuestion[]>` (slice 2)
- `raiseHand(userId, slug, up: boolean)`, `respondToInvite(userId, slug, accept: boolean)` (slice 3)
- `recordingPlayback(userId: string, slug: string, part: number): Promise<Result<{ url: string; expiresAt: Date }>>`. Codes: `not_registered`, `not_ready`, `expired` (slice 3)

Host (each checks: admin, or listed in `live_session_hosts`):
- `hostSessions(userId: string, now?: Date): Promise<HostSessionCard[]>`
- `hostJoin(userId, sessionId): Promise<Result<{ url; token; expiresAt; room: RoomStateView }>>`. Codes: `not_host`, `too_early`, `ended`, `cancelled`
- `goLive(userId, sessionId)`, `endSession(userId, sessionId)`. Go live sets `went_live_at`, room phase `live` and starts recording (slice 3). End sets `ended_at`, `end_reason = host`, stops recording and closes the room
- `setRoomSwitches(userId, sessionId, input: { questionsOpen?: boolean; talkOn?: boolean; backupOn?: boolean })`. `talkOn` is refused unless `talk_enabled`; `backupOn` is refused without a `backup_url`
- `hostQuestions(userId, sessionId): Promise<HostQuestion[]>` (first name, text, time, status, answer)
- `answerQuestion(userId, questionId, input: { mode: "private"; text: string } | { mode: "live" } | { mode: "hide" })`
- `roomPeople(userId, sessionId): Promise<RoomPerson[]>` (identity, first name, hand, speaking)
- `removeFromSession(userId, sessionId, identity)`; `inviteToSpeak`, `stopSpeaker` (slice 3; refused at `MAX_SPEAKERS`)

Admin:
- `listSessionsForAdmin(filters: { tab: "upcoming" | "drafts" | "past" | "cancelled" }): Promise<AdminSessionsView>`
- `getSessionForEdit(id)`, `createSession(input)`, `updateSession(id, input)` (detects a reschedule), `publishSession(id)`, `deleteDraft(id)`, `cancelSession(id, input: { note: string | null })`
- `addHost(id, input: { phone: string; displayName: string })`. Code `no_account` ("Ask the coach to log in once at /login"). `removeHost(id, userId)`
- `sessionReport(id)`, `sessionReportCsv(id)`, `setRecordingUntil(id, date)` (slice 3)

Events and jobs:
- `applyLiveEvent(event: LiveEvent): Promise<void>`: idempotent on `live_events`. Joined: set `open_since`, `first_joined_at`, `connections + 1`. Left: add the seconds and clear `open_since` (a left with no open interval is ignored). Room finished: close open intervals at `ended_at`. Recording ended: mark the part `ready` or `failed` and call `video.markReady`
- Job names and handlers exported for `worker/handlers.ts`: `LIVE_EMAIL_JOB` (one email), `LIVE_REMINDER_SWEEP_JOB` (cron `*/5 * * * *`), `LIVE_AUTO_END_JOB` (cron `*/5 * * * *`, slice 2), `LIVE_PURGE_JOB` (cron `30 21 * * *` = 03:00 IST: questions and recordings, slice 3)

**Actions** (`actions.ts`, thin: zod, then `requireUser`/`requireAdmin`, then the service): one per service function used by a screen. Admin actions live under `app/(admin)/admin/live/*/actions.ts` or the module's `actions.ts`, following the coupons pattern.

### Commerce changes (`src/modules/commerce/`)
- `product_kind` enum gains `session` (`PRODUCT_KINDS` too). A session order has `product_slug` = the session slug and `course_slugs = '{}'`. Postgres cannot use a new enum value in the migration that adds it; keep the `ALTER TYPE` in its own migration step.
- New table **`session_access`**:
  - `id`, `user_id` fk `auth_user` cascade, `session_id` fk `live_sessions` restrict
  - `order_id` fk `orders` restrict, **not null**: every registration has an order, ₹0 included
  - `granted_at`, `revoked_at`, `revoke_reason` enum (`refund`, `session_cancelled`, `admin`)
  - unique (`order_id`)
  - partial unique (`user_id`, `session_id`) where `revoked_at is null`

  It is not added to `entitlements`, so the D103 rules stay untouched.
- `orders` gains `refund_requested_at` and `refund_reason` (enum `session_cancelled`, `session_rescheduled`, `duplicate`).
- Product lookup: a commerce-level `resolveProduct(kind, slug)` returns catalog products for `course` and `bundle`, and calls `live.getSessionForSale` for `session`. Like `catalog`, `live` and `commerce` import each other's `service.ts` only at run time (see the open item in open-questions).
- `startCheckout` and `previewCheckout` accept `session`. Refusals:
  - `already_registered`
  - `session_full`: active rows plus other learners' unpaid session orders from the last 30 minutes ≥ seats
  - `session_closed`
  - an institution code → the existing wrong-product refusal
  - a coupon with no product → not valid for sessions
- `enrolFree` also accepts a product whose own price is ₹0 (kind `session` only). It makes a ₹0 order, provider `free`, and the access row in one transaction, and returns the same order on a repeat.
- `markPaid`: for a `session` order, inserts `session_access` (on conflict on `order_id` do nothing). If the learner already has an active row (two orders paid in a race), it inserts nothing, logs `session_double_payment` (order id only) and enqueues a refund with reason `duplicate`. Seats are **not** re-checked at pay time: a payment that lands after the session filled is still granted, because the money was taken, and is logged (`session_overbooked`, as D105's overshoot).
- `refund.processed` (full) also revokes the order's `session_access` (reason `refund`).
- New: `hasSessionAccess(userId, sessionId): Promise<boolean>`, `sessionSeatsTaken(sessionId): Promise<{ taken: number; held: number }>`, `sessionRegistrants(sessionId): Promise<Registrant[]>` (user id, order id, amount, provider, granted at), `mySessionIds(userId): Promise<{ active: string[]; refunded: string[] }>`, `refundSessionOrders(sessionId, reason: "session_cancelled"): Promise<void>`, `refundSessionOrder(userId, sessionId, reason: "session_rescheduled", paidBefore: Date): Promise<Result>`.
- New job **`COMMERCE_REFUND_JOB`** (`commerce.refund`, payload `{ orderId, reason }`, singleton key = order id):
  - skips an order that already has `refund_requested_at`, or is not `paid`
  - sets `refund_requested_at` and `refund_reason` first, then calls `payments.refund(paymentRef, amountPaise − refundedPaise)`
  - revokes the order's `session_access` at once
  - a ₹0 order (provider `free`) skips the gateway call
  - the money side (`refunded_paise`, status) is applied only by the `refund.processed` webhook, so it is never counted twice
  - logs order id only
- `coupons`: the admin form's product picker lists sessions. Rule: **a coupon with no product works on any course or bundle, never on a session.**
- Offer bar (D108): the session page shows the "with code" line only when the bar's coupon targets that session.
- Analytics id: move `analyticsId` to `src/lib/analytics-id.ts` (unchanged output: the `commerce:` prefix stays) so `live` uses the same id and purchase and join events line up.

### Chat change (`src/modules/chat/service.ts`)
- `screenText(text: string): { ok: true } | { ok: false; reason: "abuse" | "self_harm" }`: the same blocklist and self-harm phrases as `validateName` (D70), without the letters-only rule. `live` calls it; chat never imports live.

### Auth change (`src/modules/auth/service.ts`)
- `findUserIdByPhone(phone: string): Promise<string | null>` (admin use only: adding a host). The number is never logged.
- `getUserNames` (exists) for first names on host panels and the report. `getWatermarkId` (exists) for the room.

### New integration `src/integrations/live/` (priority wrapper, like `video`)
`types.ts`:
```ts
export type LiveSource = "camera" | "microphone" | "screen_share" | "screen_share_audio";
export type LiveGrant = { canSubscribe: boolean; publish: LiveSource[] }; // [] = watch only. Data publishing is never granted.
export type RoomPhase = "rehearsal" | "live" | "ended";
export type RoomMeta = { phase: RoomPhase; questionsOpen: boolean; talkOn: boolean; backupOn: boolean };
export type LiveSignal =                                    // ids only, never text or names
  | { type: "question"; questionId: string }
  | { type: "answer"; questionId: string }
  | { type: "hand"; identity: string; up: boolean }
  | { type: "invite"; identity: string; on: boolean };
export type LiveEvent = {
  eventId: string; occurredAt: Date; roomRef: string;
  type: "participant_joined" | "participant_left" | "room_finished" | "recording_ended";
  identity?: string; recordingRef?: string; recordingOk?: boolean; durationSec?: number;
};
export interface LiveProvider {
  ensureRoom(roomRef: string, opts: { maxParticipants: number; meta: RoomMeta }): Promise<void>;
  issueToken(input: { roomRef: string; identity: string; displayName: string; grant: LiveGrant; ttlSec: number }):
    Promise<{ url: string; token: string; expiresAt: Date }>;
  setRoomMeta(roomRef: string, meta: RoomMeta): Promise<void>;
  setParticipant(roomRef: string, identity: string, input: { grant?: LiveGrant; attributes?: Record<string, string> }): Promise<void>;
  listParticipants(roomRef: string): Promise<{ identity: string; attributes: Record<string, string>; publishing: LiveSource[] }[]>;
  removeParticipant(roomRef: string, identity: string): Promise<void>;
  signal(roomRef: string, signal: LiveSignal, toIdentities: string[]): Promise<void>;
  closeRoom(roomRef: string): Promise<void>;
  startRecording(roomRef: string, target: RecordingTarget): Promise<{ recordingRef: string }>;
  stopRecording(recordingRef: string): Promise<void>;
  /** Verifies the signature; throws InvalidSignatureError. null = an event we ignore. */
  parseWebhook(rawBody: string, headers: Record<string, string | undefined>): LiveEvent | null;
}
```
- `livekit.ts`: the only file that imports `livekit-server-sdk` (AccessToken, RoomServiceClient, EgressClient, WebhookReceiver).
  - Tokens always set `canPublish` explicitly. **LiveKit's default allows publishing**, so a missing field would let a learner broadcast.
  - `canPublishData: false` and `canUpdateOwnMetadata: false` for everyone. `roomAdmin` is never granted: our server makes every admin call with the API secret.
  - TTL 10 minutes (checked only at connect). Display name empty for learners, the host's `display_name` for hosts.
  - Recording: room composite, layout `speaker`, preset 720p, S3 upload with the restricted egress key.
- `fake.ts`: in-memory rooms, participants and meta; the token is `fake.<identity>`; the URL is `fake://live`; webhook signature is an HMAC like `payments/fake-signature.ts`; recording writes a tiny sample file through the fake video adapter.
- `client.ts` (browser only; the only file that imports `livekit-client`): `connectRoom({ url, token, role })` returns our own small handle:
  - events: phase, tracks, signals, reconnecting, disconnected with reason `duplicate | removed | room_closed | network`
  - `startAudio()`, `setQuality("auto" | "low" | "audio")`
  - hosts: `setCamera`, `setMic`, `setScreenShare`, `devices`
  - invited learners: `setMic`
  - for a `fake://` URL it returns a fake handle that shows a placeholder stage and polls `roomState` every 2 seconds, so e2e tests run with no WebRTC.
- `index.ts`: `LIVE_PROVIDER=fake|livekit` through `pickAdapter` (fake refused in production unless D109's flag).
- The `@livekit/components-react` UI kit is **not** used: the design is ours, and `livekit-client` is enough.

### Video wrapper addition (`src/integrations/video/`)
- `createRecordingTarget(input: { videoId: string }): Promise<RecordingTarget>`, where `RecordingTarget = { providerRef: string; bucket: string; region: string; key: string }`. The adapter picks the key (`live-recordings/<videoId>.mp4`), so callers still never build keys. `markReady` and `getPlayback` then work on that `providerRef` as for lessons.
- Recordings are not catalog `videos` rows: `live_recordings.file_ref` holds the `providerRef`.

### Email templates (`src/integrations/email/types.ts`)
Data only: title, IST date and time strings, duration, page URL, calendar URL, refund amount and refund-until date where needed. No learner ID, no phone.
- `live_registered`
- `live_reminder` (`when: "24h" | "1h"`)
- `live_rescheduled` (old and new time, refund link, until)
- `live_cancelled` (note, `refundPaise` or null)

The wording is DRAFT, in the templates, until the client approves it.

### Analytics events (`src/integrations/analytics/types.ts`, no personal data)
`liveSessionId` is the session uuid, not the distinct id.
| Event | Props | Fired by |
|---|---|---|
| `live_session_viewed` | `liveSessionId`, `state` | session page |
| `live_registered` | `liveSessionId`, `free: boolean` | server, on access granted (paid also fires the existing `payment_succeeded` with `productId: "session:<id>"`) |
| `live_joined` | `liveSessionId`, `role`, `device`, `minutesFromStart` | server, on token issued |
| `live_sound_unlocked` | `liveSessionId` | room |
| `live_quality_changed` | `liveSessionId`, `mode` | room |
| `live_question_sent` | `liveSessionId` | server |
| `live_hand_raised` | `liveSessionId` | server (slice 3) |
| `live_spoke` | `liveSessionId` | server, on invite accepted (slice 3) |
| `live_attended` | `liveSessionId`, `minutesAttended` | server, once per learner at the end |
| `live_session_ended` | `liveSessionId`, `durationMin`, `startedLateMin`, `peakLearners`, `reason` | server |
| `live_recording_played` | `liveSessionId` | player (slice 3) |
| `live_refund_requested` | `liveSessionId`, `reason: "rescheduled"` | server |

### Routes and pages
| Route | Group | Guard |
|---|---|---|
| `/live`, `/live/[slug]` | `(public)` | none (server-rendered; the learner state is a client island) |
| `/live/[slug]/calendar.ics` | `(public)` route handler | none |
| `/live/[slug]/room`, `/live/[slug]/recording` | `(learner)` | `requireUser()` + registration |
| `/my-self/live` | `(learner)` | `requireUser()` |
| `/host`, `/host/[sessionId]` | new `(host)` group, same shell as learner | `requireUser()` + host check |
| `/admin/live`, `/admin/live/new`, `/admin/live/[id]`, `/admin/live/[id]/report` | `(admin)` | `requireAdmin()` |
| `POST /api/webhooks/livekit` | `api/webhooks/livekit/route.ts` | signature check; raw body; 401 on a bad signature; 200 on an unknown room |

`proxy.ts`: add `/host` to the login-required paths if the proxy lists them.

### UI components (tokens only; check 375 px and desktop)
- `src/components/live/`:
  - learner: `session-card`, `session-hero`, `session-state-panel`, `seats-label`, `register-button` (opens the checkout popup with kind `session`), `join-button` (countdown), `calendar-links`, `my-sessions`
  - room: `live-room` (client island), `stage`, `waiting-screen`, `sound-unlock`, `quality-menu`, `question-panel`, `hand-button`, `invite-dialog`, `room-states`, `backup-link-card`, `in-app-browser-banner`
  - studio: `host-studio`, `question-inbox`, `hands-list`, `people-list`, `room-switches`
- `src/components/admin/live/`: `session-form`, `sessions-table`, `session-report`, `cancel-dialog`, `host-picker`.
- Extract the drifting watermark from `components/learn/real-player.tsx` into `components/learn/watermark-overlay.tsx` and use it in the lesson player, the room and the recording player.
- Header (`components/site/navbar.tsx`): add `{ href: "/live", label: "Live sessions" }` between Courses and My Learning, only when `LIVE_SESSIONS_ENABLED`.
- Phone rules: fixed bottom Join bar on the session page; in the room, stage on top, panels as tabs below (Questions, Hand), 44 px targets.

### Env and config
- `LIVE_SESSIONS_ENABLED` (`true` to show learner pages; default off)
- `LIVE_PROVIDER` (`fake | livekit`), `LIVEKIT_URL` (wss), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `LIVE_RECORDING_S3_KEY_ID`, `LIVE_RECORDING_S3_SECRET`: an IAM user allowed only `s3:PutObject` on `live-recordings/*` of the video bucket. LiveKit egress needs a stored key; an AWS role is not documented.
- `LIVE_MAX_SEATS` (default 500)
- All are validated in `src/lib/env-schema.ts`, with dummy values in `.env.example`. Secrets never go in `NEXT_PUBLIC_*`.

### npm packages
`livekit-server-sdk` (server, adapter only; add it to the Dockerfile worker deps, since jobs stop recordings and close rooms) and `livekit-client` (browser, `client.ts` only). Check that both are maintained when installing, then add them to `integrations.md` part 2.

### Docs to update when built
- `architecture/modules.md`: the seventh module, `live`
- `architecture/integrations.md`: the `live` wrapper row; a LiveKit row in 2.1; the IAM egress user and the `live-recordings/` prefix in 2.2; the packages in 2.3
- `scripts/e2e-changed.mjs`: map `modules/live/`, `integrations/live/`, `components/live/` and `app/**/live/` to the live specs
- the privacy page (questions kept 30 days, attendance, recordings with voice)

## Rules and invariants that apply
- **Modules talk only through `service.ts`.** `live` never reads `orders` or `session_access`; `commerce` never reads `live_*`. The foreign keys from `session_access` to `live_sessions` and from `live_*` to `auth_user` are the allowed exception.
- **Access is checked on the server every time:** join token, backup link, questions, recording links. A token is issued only to a registered, logged-in learner inside the join window and not removed. Learner tokens never allow publishing, except the microphone while invited. No one gets data publishing or room admin.
- **No personal data in logs, analytics or LiveKit:** identities are random per session, learner display names are empty, signals carry ids only, and question text and names never reach logs. Hosts get first names from our server.
- **Typed text** (questions, answers, cancel note, host names, descriptions) is plain text, length-checked with zod, and never rendered as HTML. Questions go through `screenText`; a self-harm phrase shows the helpline.
- **Webhooks are signature-checked and idempotent** (LiveKit: `live_events`; payments: unchanged).
- **Refunds are idempotent:** one job per order, guarded by `refund_requested_at`; the money is applied only by the webhook.
- **Card data never touches our servers:** the hosted checkout is unchanged.
- **Prices only from the server:** a session's price is read at order time and snapshot on the order.
- **Rate limits** (per process, `lib/limiter.ts`):
  - join tokens: 30 an hour per learner per session
  - questions: 5 a minute and 30 per session per learner
  - hand: 10 per 10 minutes
  - reschedule refund: 5 an hour
  - host actions: 120 a minute
  - the existing checkout and coupon limits apply to sessions
- **Video access is signed and expiring:** LiveKit tokens last 10 minutes, recording links 2 hours, refreshed. The backup link is the one documented exception (D119).
- **Names:** never hardcode TEMPLE or Mira (`src/config/brand.ts`).

## Edge cases
- **Two tabs or two devices:** the same identity joins, LiveKit drops the older one, and it shows "Opened on another device" with "Watch here instead" (which re-joins and drops the other).
- **Token expired on a long reconnect:** the client asks `joinSession` again (rate-limited); a learner removed in the meantime gets `removed`.
- **A learner shares their login:** one device at a time; the watermark shows their code.
- **Host never goes live:** learners see "The coach hasn't started yet" and, when it is on, the backup card. Auto end at +30 min (`end_reason = auto`); the admin sees "Not started" and can cancel (refunds).
- **Host disconnects mid-session:** learners see "Coach reconnecting…"; the session stays live and the host rejoins from the studio.
- **Host forgets to end:** auto end at scheduled end + 30 min stops the recording and closes the room.
- **Webhook lost or repeated:** repeats are ignored. A lost "left" leaves `open_since` set, and "room finished" (or auto end) closes it at `ended_at`. Attendance minutes are a best effort, so the report says "approximate".
- **Seat race:** two learners buy the last seat at once; both pay; both are granted and the overbooking is logged. The room's `maxParticipants` = seats + hosts + 5 (headroom for this case and the recorder).
- **Duplicate registration race:** the second paid order is refunded automatically (`duplicate`).
- **Paid after the session was cancelled** (a UPI approval lands late): granted, then refunded at once by the same job, because cancel refunds every paid order, including ones paid after the cancel (`markPaid` for a cancelled session enqueues the refund).
- **Reschedule more than once:** each change sends "time changed" (keyed by the new start). Refund eligibility = the order was paid before the latest `rescheduled_at`, and it is before the new start.
- **Reminders and reschedule:** reminder idempotency is keyed by `starts_at`, so a moved session gets fresh reminders.
- **Worker down at reminder time:** the sweep's windows (−24 h to −2 h, −60 min to start) catch up on the next run; a reminder is never sent after the start.
- **No email on the profile:** cannot happen for new registrations (required at checkout). The email job skips and logs the session id if it is missing.
- **Learner deletes their account:** orders block it (D99), as today.
- **Questions after the host closes them:** `questions_closed`. Questions in a session without the setting: the button is not shown, and the server refuses anyway.
- **Talk mode:**
  - a third invite is refused (`max_speakers`)
  - an invited learner who leaves loses the grant (the server resets it on rejoin)
  - when the host switches talk off, every speaker's grant is removed
  - an iPhone that blocks the mic shows a "Allow microphone in Settings" note
- **Recording fails:** the part is `failed`; the admin report shows it; learners see "No recording for this session" (no retry in v1).
- **Recording over 3 hours:** cannot happen, because the maximum duration is 180 min (LiveKit stops a file at 3 h).
- **Recording past its date:** `expired`. The admin may extend it until the files are deleted, then the date picker is disabled.
- **WhatsApp in-app browser:** banner to open in Chrome or Safari. An unsupported browser gets a clear message, not a black screen.
- **Phone sleeps or switches network:** `livekit-client` reconnects; the room shows "Reconnecting…".
- **Admin edits a live session:** time, price and seats are locked while live; switches go through the studio.
- **Cancelled session URL opened later:** the page shows Cancelled; the room route redirects to the page.
- **Coach is also a buyer:** host join wins on `/host`; a learner join on `/live/[slug]/room` gets a learner token. Different identities.
- **`LIVE_SESSIONS_ENABLED` off:** learner routes 404; webhooks and jobs still run (so a session prepared on dev keeps working).

## Before slice 2 (outside the code)
- **One-day phone test** from the research: LiveKit on 5–10 real phones (budget Android on 4G, iPhone Safari, a link opened from WhatsApp). Measure data per hour (this settles the bill), sound after a tap, and recovery when a phone moves from Wi-Fi to 4G. If LiveKit fails, write the IVS adapter instead (the wrapper stays).
- **LiveKit Cloud project:** Ship plan; ask support to lock it to the India region; set the webhook URL; create the egress IAM user. Ask the vendor questions in the research report.

## Verification (end to end)

**Unit tests** (vitest; on Windows run from PowerShell):
- `live/rules.test.ts`:
  - `sessionState` at every boundary (−15 min, start, scheduled end, +30 min; cancelled; draft)
  - `joinWindow` for learner and host (−15, −60)
  - `seatsLeftLabel` (20 left → none, 19 → "few 19", 0 → full)
  - `validateSessionInput`: lengths, 15-minute steps, durations, price 0 or ₹1–₹50,000, seats ≤ max, recording date ≤ 365 days, past start refused
  - `isAllowedBackupLink`: https only, allowed hosts, `zoom.us.evil.com` refused, `javascript:` refused
  - `rescheduleRefundEligible`: paid before the reschedule, before the new start, ₹0 orders not eligible
  - `icsFor`: IST to UTC, escaping of commas and semicolons, no personal data
- `chat` `screenText`: an abuse word → `abuse`; a self-harm phrase → `self_harm`; a normal question → ok.
- `integrations/live/fake.test.ts` and `livekit.test.ts`:
  - a learner grant has `canPublish: false`, no data publishing and TTL 600
  - a host grant has camera, mic and screen
  - a bad webhook signature throws
  - the mapping of joined, left, room finished and egress ended

**Integration tests** (`npm run test:int`, test DB on port 5436; user ids start with `live-test-`):
- `commerce` session order paid → one `session_access`; a repeat `markPaid` grants nothing new; a second paid order → a `duplicate` refund job and no second row.
- `enrolFree` on a ₹0 session → a ₹0 order + access; a repeat returns the same order.
- `startCheckout` refuses `already_registered`, `session_full` (holds counted), `session_closed`, a no-product coupon, an institution code; a session-targeted coupon applies.
- `cancelSession`:
  - a refund job per paid order; ₹0 rows revoked at once
  - a repeat cancel queues nothing new
  - the job runs twice → `payments.refund` called once
  - the `refund.processed` webhook revokes access and sets the money
- `requestRescheduleRefund`: refused before any reschedule and after the new start; works once.
- `applyLiveEvent`:
  - a repeated event id is a no-op
  - joined → left adds seconds; a left without a join is ignored
  - room finished closes open intervals
- Reminder sweep: one email per (learner, kind, start); a reschedule gives a new 24 h reminder; a registration made 30 min before the start gets no 1 h reminder.
- `askQuestion`: closed, too long, rate limit, a self-harm phrase is not stored; the purge deletes rows older than 30 days after the end.
- Host checks: a non-host user gets `not_host` from every host function; an admin passes.

**Playwright** (`LIVE_PROVIDER=fake`; 375 px and desktop; add `tests/e2e/live-admin.spec.ts` and `tests/e2e/live-learner.spec.ts` to `LEARNER_SPEC` if they seed shared data):
1. Admin creates a free session starting in 10 minutes and one paid ₹499 session tomorrow; adds a host by phone; publishes both. `@smoke`
2. Learner opens `/live`, sees both; opens the free one, registers through the popup (OTP, name and email), and sees "Registered" plus a Join button (the window is open). `@smoke`
3. Learner joins → waiting screen with watermark text. Host (a second browser context) opens `/host/[id]` and taps Go live → the learner sees the live stage within 3 seconds (fake polling).
4. Learner asks "What should I read first?" → the host sees it with the first name only → answers privately → the learner sees the answer in the room and in `/my-self/live`.
5. Host removes the learner → "You were removed from this session"; rejoin is refused.
6. Paid session: buy with the fake gateway → registered; admin reschedules → the learner sees the refund offer → taps it → the session shows "Refund on its way" and the seat is free.
7. Admin cancels the free session → the page shows Cancelled; My Learning shows it under Cancelled.
8. Slice 3: talk mode (raise hand, invite, accept, a third invite refused), recording part ready (fake), recording page plays with the watermark, admin report shows attendance and downloads the CSV.

**Manual check with real LiveKit** (slice 2, before turning on `LIVE_SESSIONS_ENABLED` in production): an Android phone on 4G, an iPhone in Safari, a link opened from WhatsApp, and a laptop host sharing slides. Check:
- sound after tap
- Data saver and Audio only
- Wi-Fi → 4G recovery
- a second device kicking the first
- the watermark drifting in fullscreen
- the webhook rows in `live_attendees`
- the recording MP4 in S3 playing in our player (note whether it is fast-start)

**Commands**
```
nvm use
npm run lint && npm run typecheck && npm run format && npm run test
npm run test:int
npx playwright test tests/e2e/live-admin.spec.ts tests/e2e/live-learner.spec.ts
npm run test:e2e        # the whole suite once before marking the slice done
```
Slice PRs touch payments (commerce refunds and orders) and migrations, so they **need the `full-e2e` label** and a `/security-review`.

**Analytics that must fire** (check with `ANALYTICS_PROVIDER=fake` on `dev:test`, see the local Mixpanel note):
- `live_session_viewed {liveSessionId, state}`
- `live_registered {liveSessionId, free}`
- `live_joined {liveSessionId, role, device, minutesFromStart}`
- `live_question_sent {liveSessionId}`
- `live_attended {liveSessionId, minutesAttended}`
- `live_session_ended {…}`
- `live_refund_requested {liveSessionId, reason}`
- `payment_succeeded {productId: "session:<id>"}`

None may carry a name, phone, email or question text.
