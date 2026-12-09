# Spec: My dashboard, profile and Help (E11-S3, E11-S4)

- **Status:** implemented on branch `feat/my-dashboard-profile-help` (Dec 9, 2026), uncommitted, not hand-tested. Decisions D112 and D113.
- **Owner:** unassigned (tickets #4629 and #4630 are unassigned)
- **Related decisions:** D112, D113, D63 (name lives in the auth profile), D65 (email is not a login), D71/D73 (callbacks), D101/D102 (name + contactEmail set at checkout), D108 (admin-controlled content pattern: single settings row + admin tab). 

## What E11 already has (scan, Dec 9, 2026)
| Ticket | State | Where it lives |
|---|---|---|
| E11-S1 #4627 My courses and progress (Done) | built | `src/app/(learner)/my-self/page.tsx` loads `ownedCourseSlugs` (commerce) + `getCourseSummary`/`courseLearning` (catalog); renders `components/learn/my-learning.tsx` |
| E11-S2 #4628 Saved reports (Done) | built, **minimal** | `components/report/my-report-card.tsx`: one card, links to `/discover/report` (latest report) or `/discover`. Comment says TEMPORARY. Backend keeps all attempts (D63) but only the latest is shown |
| E11-FE1 #5055 V5 My Learning (Done) | built | `my-learning.tsx` (V5 design row 10) |
| E11-S3 #4629 Edit my profile (To Do) | **nothing** | no page, no action. Auth already has `name`, `contactEmail`, `phoneNumber`; `updateProfileName` and `updateBuyerContact` exist in `modules/auth/service.ts` |
| E11-S4 #4630 FAQ + contact the team (To Do) | **nothing for learners** | FAQ is a hardcoded array in `src/app/(public)/page.tsx` (5 items, `#faq` section). Footer links `/#faq`. Footer has the Tele-MANAS helpline (`config/helpline.ts`, not the team's contact). No contact page. Callbacks (E6) need a finished report |

Navigation today: navbar has Career Discovery / Courses / My Learning (`/my-self`); `user-menu.tsx` has a My Learning link and an Admin link. Admin nav: Users, Courses, Purchases, Callbacks, Coupons (no content/FAQ section).

## Goal
A logged-in learner can change their basic profile, and can open a Help page with an FAQ and a way to reach the team. The team edits the FAQ and contact details from `/admin` with no deploy.

## Scope

### S3 Edit my profile (`/my-self/profile`)
- Fields (basic, as agreed): **name** and **contact email**. **Phone is shown read-only** (it is the login; changing it is out of scope).
- Name: same rules as the chat and checkout (`validateName`: letters, max 30, abuse and self-harm check; self-harm phrase refused with the helpline shown). Required.
- Email: optional here (D65: not verified, not a login). Normalised, max 254, basic format check. Used only for receipts (D55). Learner can clear it. **Open:** checkout requires an email to pay; clearing it just means checkout asks again (D102 already handles "logged in without them").
- Save is a server action: zod -> `requireUser()` -> auth service. Own record only (user id from session, never from the form).
- Entry points: "Profile" link in `user-menu.tsx` and a small link on My Learning. Phone shown masked on screen.
- Guests (anonymous) cannot reach it (`requireUser` refuses them).
- No delete-account, no avatar, no age, no language in Phase 1.

### S4 Help: FAQ + contact the team (`/help`, public)
- **Public page** `/help` (works logged out, since visitors ask FAQs too; learner shell when logged in is fine, plain public shell otherwise). Footer "FAQ" and a new user-menu "Help" link point to it. Home `#faq` section reads the same data (first N items) so there is one source.
- **FAQ is admin-controlled.** List of question + answer (plain text, no HTML), order, visible on/off. Seeded with the 5 dummy items now in `page.tsx` (rewording them is the client's job later).
- **Contact block is admin-controlled** too, one settings row: support email, support phone, working hours text, a short note. Seeded with dummy values. Hidden when empty. The Tele-MANAS helpline stays in code (D70), shown on the page too.
- **Contact the team** = show those details plus a link to **request a callback** (E6) for learners who have a report. No new contact form in Phase 1 (a form means a new lead path, SMS/email cost, rate limit and bot check). **Open question 2.**

### Admin (`/admin/help`, new nav item "Help")
- Two tabs, same pattern as Coupons (`coupons-tabs.tsx`): **FAQ** and **Contact**.
- FAQ tab: list, add, edit, delete (confirm dialog), show/hide, move up/down (arrows first; drag later). Live preview not needed.
- Contact tab: form for the settings row.
- Every admin function does `requireAdmin` first (as leads/commerce do). Writes go to the audit log if one exists for admin changes (`catalog/audit.ts` is catalog only; do not invent a new one, note in open questions).

### S2 follow-up (small, optional, **needs your call**)
Saved reports is one "open latest report" card. Decide whether "See my saved reports" needs a list of past attempts (date + top interests) or the single card is enough for Phase 1. Default in this spec: **leave as is**.

## Out of scope
- Changing the phone number or login method; email verification (D65).
- Delete account, data export (DPDP requests go through the team for now).
- Rich-text or images in FAQ answers; FAQ categories; search; multi-language (Hindi is later).
- A contact form, chat widget, ticketing.
- Editing other home page text from admin (listed "later" in scope.md); only the FAQ moves to data.

## Files and interfaces
- **New module `src/modules/content/`** (small; the FAQ and contact info are neither catalog nor commerce). Public interface `service.ts`:
  - `listFaq(): Promise<FaqItem[]>` (visible only, ordered) for public pages
  - `getContactInfo(): Promise<ContactInfo | null>`
  - Admin (each takes the session and checks admin): `adminListFaq`, `createFaq`, `updateFaq`, `deleteFaq`, `moveFaq(id, 'up'|'down')`, `setFaqVisible`, `saveContactInfo`
  - Types: `FaqItem { id, question, answer, position, visible }`, `ContactInfo { email, phone, hours, note }`
  - Add the module to `docs/architecture/modules.md` (rule: 5 modules today) and decide D-number. **Alternative:** put it under `catalog`. Not recommended: unrelated.
- **Auth** `service.ts`: add `updateProfile(userId, { name, contactEmail })` (or reuse `updateBuyerContact`, which already saves both and bounds them; prefer reuse + allow empty email). Add `getProfileForEdit(userId)` returning `{ name, email, phoneMasked }`. Chat's `validateName` runs in the action (auth never imports chat).
- **Schema** (new migration, never edit committed ones):
  - `faq_items`: `id uuid pk`, `question text not null` (<=200), `answer text not null` (<=1500), `position int not null`, `visible bool not null default true`, `created_at`, `updated_at`. No PII.
  - `support_contact`: single row like `offer_bar` (`id smallint pk default 1`, check `id = 1`), `email`, `phone`, `hours`, `note` (all nullable text, bounded). No PII (the team's own details).
  - `db:seed`: insert the 5 dummy FAQ items and a dummy contact row **only if empty** (never overwrite admin edits, same rule as the offer bar seed).
- **Routes / actions:**
  - `src/app/(learner)/my-self/profile/page.tsx` + `actions.ts` (`saveProfileAction`)
  - `src/app/(public)/help/page.tsx` (server-rendered; revalidate on admin change via tag, or dynamic if Cache Components requires; check `node_modules/next/dist/docs/`)
  - `src/app/(admin)/admin/help/page.tsx` (+ `contact/page.tsx` tab) and admin server actions
- **UI** (tokens only, 375px first): `components/learn/profile-form.tsx`; `components/help/faq-list.tsx` (extract the `<details>` markup now in `(public)/page.tsx` and reuse it on home and `/help`); `components/admin/faq-view.tsx`, `faq-actions.tsx`, `contact-form.tsx`; add "Help" to `admin-nav.tsx`; links in `footer.tsx` and `user-menu.tsx`.

## Rules and invariants that apply
- Zod on every action; `requireUser()` / `requireAdmin()` first; ownership from the session.
- FAQ answers rendered as text, never `dangerouslySetInnerHTML`.
- No PII in logs or analytics (log user id only; never name or email). Mark PII in the schema comment where relevant (none in the new tables).
- Modules talk through `service.ts` only. Admin actions refuse non-admins even if the page guard fails.
- Fixed error codes and messages to the browser.
- Brand name from `src/config/brand.ts` (seed text uses the brand, not a hardcoded product name; `brand-names.test.ts` guards this).

## Edge cases
- Name fails the check (blocked word, over 30, digits): inline error, nothing saved. Self-harm phrase: helpline shown, nothing saved.
- Empty or invalid email: invalid -> error; empty -> allowed, saved as null.
- Two tabs saving: last write wins (acceptable).
- Rate limit profile saves (e.g. 20/hour per learner) so the name check is not a probe for the blocked-word list.
- FAQ: zero visible items -> page hides the list and shows contact only (home hides the section). Contact row empty -> block hidden; callback link and helpline still show.
- Admin: delete the last item allowed; reorder at the ends is a no-op; very long text refused by zod with a message; concurrent reorder fixed by recomputing positions in one transaction.
- Guest/anonymous or logged-out user on `/my-self/profile` -> redirect to `/login` with the same-site `next` check.

## Verification (end to end)
- **Unit:** profile input schema (name/email bounds, empty email); FAQ and contact zod schemas; reorder logic (pure function: move up/down, ends, positions stay 1..n).
- **Integration (Postgres):** `saveProfile` updates only the caller; name blocked word refused; email cleared -> null; `listFaq` returns only visible, ordered; admin functions refuse a non-admin session; seed does not overwrite edits; reorder transaction.
- **Playwright (375px + desktop):** learner edits name, reloads, sees it in the user menu / checkout prefill; phone read-only; admin adds, hides, reorders and deletes a FAQ and the public `/help` and home `#faq` follow; admin saves contact details and `/help` shows them; logged-out visitor opens `/help`. Tag one `@smoke` (admin edits FAQ -> visible on `/help`).
- **Commands:** `nvm use && npm run lint && npm run typecheck && npm run test && npm run test:int`, then `npm run test:e2e` once before marking done. Add the new paths to `scripts/e2e-changed.mjs`.
- **Analytics:** none required (no PII events). Optional later: `help_viewed`.

## Suggested tickets (stage only, not created)
Backend: B1 content module + migration + seed; B2 admin FAQ/contact actions + tests; B3 profile save + tests.
Frontend: F1 `/my-self/profile` + links; F2 extract FAQ list, `/help` page, footer/user-menu links, home reads data; F3 admin Help screens.
Order: B1 -> (B2, B3 in parallel) -> F2/F1 -> F3.

## Decisions taken (Dec 9, 2026)
1. Profile fields: name + email editable; phone read-only (it is the login key, tied to sessions, orders, entitlements, leads).
2. Contact the team: details + callback link, no form.
3. Saved reports: keep the single "open latest report" card.
4. `/help` is public.
5. New `content` module.
6. Audit log for FAQ edits: not in Phase 1 (service logs ids only). Revisit with E1-S5 if an admin audit log lands.

## Built differently from the plan above
- Public reads are not cached: pages read the database per request inside Suspense, so an admin change shows at once (no cache tags needed).
- The profile action lives at `src/app/(learner)/my-self/profile/actions.ts` (it calls chat and auth, which only an action may do).
