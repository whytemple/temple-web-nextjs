# Analytics: events, funnels and the Mixpanel board

What we send to Mixpanel, how one person's journey is joined up, and the funnels and reports to build from it. Decisions: [D51](../decisions.md), [D111](../decisions.md) (Mixpanel wiring), [D112](../decisions.md) (identity, page views, CTA clicks). The product name is never hardcoded here either: "the site" means TEMPLE.

## How events flow

```
Browser ── page view / CTA tap ──► POST /api/events ──┐
                                                      ├─► trackEvent()  (modules/auth) ─► analytics.track() ─► Mixpanel /track
Server actions (quiz, OTP, checkout, video, leads) ───┤      who: visitor cookie + session       (integrations/analytics/mixpanel.ts)
Payment webhook ──────────────────────────────────────┘      (hashed ids only)
```

- Everything goes from **our server** to Mixpanel's HTTP API. No Mixpanel script runs in the browser, no autocapture, no session replay, `ip=0` (no geolocation), no ad pixels (D111).
- The browser sends only two things, to our own `/api/events`: "this page opened" and "this tagged button was tapped". The server accepts only fixed names, works out who it is, and drops bots and admin screens.
- `trackEvent()` never waits and never throws: a slow or broken Mixpanel can never slow down or fail a learner's request.

## Identity: one person, one funnel row (D112)

Mixpanel joins events into one person only if they share an id. We use Mixpanel's **Simplified ID Merge**:

| Who | What we send | Where it comes from |
|---|---|---|
| Any browser | `$device_id` = hash of the `visitor_id` cookie | `/api/events` sets the cookie on the first page view (random, httpOnly, 1 year, first-party) |
| A verified learner | `$user_id` = hash of the user id | The session, or the caller when there is no session (OTP check, payment webhook) |
| A guest (D80) | `$device_id` only | A guest is never a user id |

- The first event that has **both** ids (normally `otp_verified`, or the first page view after login) tells Mixpanel that the device's earlier anonymous events belong to that learner. So *anonymous visit → guest quiz → OTP at the report gate → report → purchase (even the webhook) → lessons* is one row in every funnel.
- Why guests stay anonymous: Mixpanel links a device to the **first** user id sent with it. If the guest's own id went first, the real learner id after the OTP would never join, and every funnel would break at the report gate.
- Ids are one-way hashes (`sha256("user:<id>")`, `sha256("device:<cookie>")`, first 32 hex). The same learner always gets the same id, so a data-deletion request can find their Mixpanel profile from our user id.

## Turning it on

1. **Mixpanel project** (one per environment, D111): the **test** project (US region) for dev, staging and demos; the **live** project (India region once granted) for production.
2. In the project's settings, before sending data:
   - **Identity merge: Simplified ID Merge.** New projects normally have it on; check under *Project Settings → Identity Merge*. The `$device_id` / `$user_id` scheme above needs it.
   - **Timezone: Asia/Kolkata**, so "per day" means an India day.
3. In `.env.local` (never `.env.example`): `ANALYTICS_PROVIDER=mixpanel`, `MIXPANEL_TOKEN=<project token>` (*Project Settings → Access Keys*), `MIXPANEL_REGION=us` (`in` for the live India project).
4. Restart the dev server, open a few pages, and check *Events* in Mixpanel. With `ANALYTICS_PROVIDER=fake` the same events are written to the server log at debug level instead.

## Properties on every event

Set by the server from the request when it came from our own browser (not on webhook events):

| Property | Values |
|---|---|
| `deviceType` | `mobile`, `tablet`, `desktop` |
| `$os` | `Android`, `iOS`, `Windows`, `Mac OS X`, `Linux`, `Chrome OS`, `Other` |
| `visitorType` | `anonymous`, `guest`, `learner` |

## Event catalogue

No event carries a name, phone, email, answer value, coupon code or any typed text (D18). Ids are catalog ids (course slugs, `course:<slug>` / `bundle:<slug>` product ids) and our own lesson ids.

| Event | Fires when | Properties | Sent from |
|---|---|---|---|
| `page_viewed` | A learner page opens (also on in-app navigation) | `page`, `courseId` (course pages), `trafficSource`, `utmSource`, `utmMedium`, `utmCampaign` | `/api/events` |
| `cta_clicked` | A tagged button or link is tapped | `cta`, `page` | `/api/events` |
| `guest_started` | A logged-out visitor opened /discover and got a guest session (made as the page opens, behind the bot check) | none | auth |
| `chat_started` | A new quiz attempt starts (not a resume) | none | chat |
| `chat_step` | One quiz answer saved (a re-tap does not count) | `stage`, `messageNumber`, `inputType`, `secondsTaken` | chat |
| `chat_stage_completed` | The last question of a part is answered | `stage` (`basics`, `ocean`, `riasec`), `setVersion` | chat |
| `chat_invalid` | A part had all-same answers, or a name was refused | `reason` (`stage_invalid`, `name_rejected`), `stage` | chat |
| `chat_completed` | The attempt is scored and saved | `setVersion`, `hollandClose`, `flat`, `durationSeconds` | chat |
| `chat_retake` | "Take it again" made a new attempt | none | chat |
| `report_gate_shown` | A guest who finished sees the phone gate | none | chat |
| `otp_sent` | A login code was requested | `result`, `attempt` | auth |
| `otp_verified` | A code was checked | `result`, `attempt`, `isNewUser` (success only: true = sign-up) | auth |
| `guest_claimed` | A guest's quiz moved to the verified learner | `attempts` | chat |
| `report_viewed` | The real report opens | `scoresPresent`, `coursesSuggested` | report page |
| `report_action` | Save, PDF, callback or courses on the report | `action` | chat |
| `lead_created` | A callback request was saved (repeat taps do not count) | `source` (`home`, `report`) | leads |
| `preview_played` | A logged-out visitor got a free preview to play | `courseId` | catalog |
| `checkout_started` | A payment order was made (Pay tapped) | `productId`, `amountPaise`, `discount` | commerce |
| `payment_succeeded` | An order was paid (browser confirm or webhook, once) | `productId`, `amountPaise`, `gatewayResult` (`paid`, `free`), `discount` | commerce |
| `payment_failed` | Gateway error, payment failed, or popup dismissed unpaid | `productId`, `amountPaise`, `gatewayResult` (`gateway_error`, `failed`, `dismissed`) | commerce |
| `lesson_completed` | A lesson passed 90% for the first time | `courseId`, `lessonId` | catalog |
| `resource_downloaded` | A learner got a lesson file link | `courseId`, `lessonId` | catalog |

`discount` is `none`, `coupon` (a public coupon) or `institution` (a school or college code, D105). `chat_exited` is typed but not sent yet (see Known gaps).

### Page names

`home` (/), `discover` (/discover), `report` (/discover/report), `courses` (/learn), `course` (/learn/&lt;slug&gt;, only for a slug in the catalog), `login`, `my_learning` (/my-self), `other`. Admin pages are never counted.

### Traffic source (on `page_viewed`)

Worked out once per browser tab from where it landed, and sent with every page view of that tab:

- `campaign`: the landing link had a `utm_source`. The tags are kept only if they are short lowercase words (no 7+ digit runs, no `@`, no spaces), so put campaign links in that form: `?utm_source=instagram&utm_medium=paid_social&utm_campaign=launch_jan`. `utm_medium` outside the usual list becomes `other`.
- Otherwise by the referrer: `search` (Google, Bing, …), `social` (Instagram, YouTube, WhatsApp, Facebook, X, LinkedIn, …), `other_site`, `internal` (our own pages), `direct` (no referrer).

### CTA ids

| Id | Where |
|---|---|
| `nav_discover`, `nav_courses`, `nav_my_learning`, `nav_login` | Header (desktop and mobile menu) |
| `home_hero_start`, `home_hero_browse` | Home hero buttons |
| `home_chat_reply`, `home_chat_start` | Home guide preview: a quick reply, the Start button |
| `home_courses_all`, `home_coach_book`, `home_faq_ask`, `home_closing_start` | Home: all courses, book a coach call, FAQ card, closing CTA |
| `catalog_discover` | /learn banner "Discover my path" |
| `course_buy`, `bundle_buy`, `course_unlock` | Buy on a course card, buy a bundle, buy or unlock on a course page (sample and real courses) |
| `discover_retry` | /discover "Try again" (the quiz starts by itself; this shows only when that failed, e.g. the bot check) |
| `quiz_see_report`, `quiz_retake` | Quiz end screen |
| `report_course_open`, `report_courses_all` | Report: the suggested course, all courses |
| `my_report_open`, `my_learning_resume`, `my_learning_browse` | My Learning |
| `player_buy`, `player_login`, `player_watch_preview` | Lesson player overlays and "Up next": Buy to unlock, log in, watch a free preview |

The page is added by the server, so one id can sit on several pages (`course_buy` on home and on /learn) and be split by `page`.

### Adding things

- **A button:** add an id to `CTA_IDS` in [`src/lib/analytics-names.ts`](../../src/lib/analytics-names.ts), then spread it on the element: `<ButtonLink {...cta("home_hero_start")} …>`. Works in server and client components. Add it to the table above. In Mixpanel, add it to the exclusions on the CTA step of F4, F5 and F6 (unless it is a quiz-start or buy button), or it will be counted there (see *Funnels to build*).
- **A page:** add its route to `pageFor()` in the same file (and a test).
- **A server event:** add it to `EventMap` in [`src/integrations/analytics/types.ts`](../../src/integrations/analytics/types.ts) (codes, counts and ids only), call `trackEvent(name, props)` from `@/modules/auth/service` (pass `{ userId }` only for a verified learner the request cannot show), and add it to the catalogue above and to [requirements/architecture.md](../requirements/architecture.md#analytics-events).

## Funnels to build

All in Mixpanel *Funnels*, counting **unique users**. "Any of" means one step with several CTA ids (*filter: `cta` is any of …*).

On the "Launch" board (test project), "any of" is built as *`cta` does not equal* each of the **other** ids in `CTA_IDS`: the Mixpanel MCP takes one value per filter, and the plan has no custom properties. Filters on one step are ANDed, and the server accepts only `CTA_IDS`, so the result is exact. The catch: a new id passes those steps until it is excluded (see *Adding things*). Swapping in a single "is any of" filter in the Mixpanel UI removes the catch. Where two breakdowns are listed, the board uses the first; the card says which to switch to.

| # | Funnel | Steps | Window | Break down by | Answers |
|---|---|---|---|---|---|
| F1 | **Visit to report** (the main one) | `page_viewed` → `chat_started` → `chat_completed` → `report_viewed` | 7 days | `trafficSource` (step 1), `deviceType` | Of the people who come, how many get a report, and from which source |
| F2 | **Quiz drop-off by part** | `chat_started` → `chat_stage_completed` (stage = basics) → … (ocean) → … (riasec) → `chat_completed` | 7 days | `deviceType` | Which part of the quiz loses people |
| F3 | **Report gate** | `report_gate_shown` → `otp_sent` (result = ok) → `otp_verified` (result = ok) → `report_viewed` | 1 day | `$os` | How many guests unlock their report; OTP or SMS trouble shows as a drop between steps 2 and 3 |
| F4 | **Home CTA to quiz** | `page_viewed` (page = home) → `cta_clicked` (page = home, cta any of `home_hero_start`, `home_chat_start`, `home_chat_reply`, `home_faq_ask`, `home_closing_start`, `nav_discover`) → `guest_started` → `chat_started` | 1 day | `cta` (step 2) | Which home button starts the most quizzes |
| F5 | **Report to purchase** | `report_viewed` → `page_viewed` (page = course) → `cta_clicked` (cta any of `course_buy`, `course_unlock`, `bundle_buy`, `player_buy`) → `checkout_started` → `payment_succeeded` | 14 days | `coursesSuggested` (step 1) | Does the report sell courses |
| F6 | **Course page to purchase** | `page_viewed` (page = course) → `cta_clicked` (buy ids as F5) → `checkout_started` → `payment_succeeded` | 1 day | `courseId` (step 1), `visitorType` | Which course pages convert; logged-out vs logged-in buyers |
| F7 | **Checkout** | `checkout_started` → `payment_succeeded` | 1 day | `discount`, `productId` | Payment success rate; `payment_failed` by `gatewayResult` explains the gap (see I12) |
| F8 | **Callback leads** | `report_viewed` → `report_action` (action = callback) → `lead_created` (source = report) | 1 day | `deviceType` | How many report readers ask for a call |
| F9 | **First lessons after buying** | `payment_succeeded` → `lesson_completed` → `lesson_completed` | 14 days | `productId` (step 1) | Do buyers start learning (2 lessons = activated) |

Also worth a funnel once there is traffic: `page_viewed` (page = course) → `preview_played` → `checkout_started` (do previews help sell), and `page_viewed` (page = home) → `cta_clicked` (`home_coach_book`) → `lead_created` (source = home).

## Insights reports

| # | Report | Event and measure | Break down / filter | Chart |
|---|---|---|---|---|
| I1 | Daily visitors | `page_viewed`, unique users, per day | `trafficSource` | Stacked line |
| I2 | Device and OS | `page_viewed`, unique users, last 30 days | `deviceType`, `$os` | Bar |
| I3 | Top pages | `page_viewed`, total | `page` | Bar |
| I4 | Most viewed courses | `page_viewed` where page = course, unique users | `courseId` | Bar |
| I5 | CTA leaderboard | `cta_clicked`, total, last 30 days | `cta`, then `page` | Bar |
| I6 | CTA click-through by page | Formula `A / B`: A = `cta_clicked` uniques, B = `page_viewed` uniques | `page` | Table |
| I7 | Quizzes started and finished | `chat_started` and `chat_completed`, unique users per day; formula completion rate | none | Line |
| I8 | Where the quiz stops | `chat_step`, unique users | `messageNumber` (bar falls where people leave) | Bar |
| I9 | Quiz length | `chat_completed`, median of `durationSeconds` | `setVersion` | Line |
| I10 | Refused answers | `chat_invalid`, total | `reason`, `stage` | Bar |
| I11 | New sign-ups | `otp_verified` where result = ok and isNewUser = true, uniques per day | none | Line |
| I12 | OTP and payment failures | `otp_sent` / `otp_verified` by `result`; `payment_failed` by `gatewayResult` | none | Bar |
| I13 | Revenue (₹) | `payment_succeeded`, sum of `amountPaise`, formula ÷ 100, per day | `productId`, `discount` | Stacked bar |
| I14 | Orders | `payment_succeeded`, total | `productId`, `gatewayResult` (`free` = institution enrolments) | Bar |
| I15 | Leads | `lead_created`, total per day | `source` | Line |
| I16 | Learning | `lesson_completed` uniques per week; `resource_downloaded` total | `courseId` | Line |
| I17 | Preview plays | `preview_played`, unique users | `courseId` | Bar |
| I18 | Retention | *Retention* report: first event `page_viewed`, return event any event, weekly; and `payment_succeeded` → `lesson_completed`, weekly | `trafficSource` | Retention curve |

## Board layout

One board, **"Launch"**, top to bottom: **Acquisition** (I1, I2, I3, F1) · **Career discovery** (F2, I7, I8, I9, I10, F3, I11) · **Report and leads** (F8, I15, F4, I5, I6) · **Sales** (F5, F6, F7, I13, I14, I12, I4, I17) · **Learning** (F9, I16, I18). Add the event descriptions above to Mixpanel's *Lexicon* so the team sees them next to each event.

On the board, I12 and I18 are two cards each, because a breakdown applies to every event in a report: *I12 OTP results* / *I12 Payment failures*, and *I18 Visitor retention* / *I18 Buyers who keep learning*. I7 plots its two counts as formulas, because a report with a formula shows only formulas. I8 uses buckets of 1 so each message number gets its own bar (the default groups them in twos).

## Known gaps

- `chat_exited` (inactivity) is not sent: nothing runs on a timer yet (needs a worker job over open attempts older than `CHAT_INACTIVITY_MINUTES`). F2 and I8 show the same drop-off without it.
- `preview_played` is sent each time a preview link is handed out (also when the link is renewed while watching), so count it as **unique users**, not totals.
- `otp_sent` / `otp_verified` do not say which screen asked (login page, checkout, report gate). Put a `page_viewed` step in front, as F3 does with `report_gate_shown`.
- **Shared phones and laptops:** Mixpanel links a device to the first learner who verifies on it. A second learner's anonymous visits on the same browser stay with the first; their own logged-in events are still theirs.
- A browser that blocks cookies sends no visitor id: its anonymous events are dropped (logged-in events still count). An ad blocker may block `/api/events`.
- The team's own testing counts on production. Make a cohort of team accounts in Mixpanel and exclude it from the board.
- India data residency is still pending (open-questions, D111); the live project waits for it.
