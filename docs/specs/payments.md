# Spec: Payments (commerce module, Razorpay)

- **Status:** implemented (2026-12-03) for sample courses and bundles. Real (database) courses: being built (2026-12-07), see [Real courses](#real-courses-added-2026-12-07).
- **Owner:** Tanvi
- **Related decisions:** D17, D50, D55, D83, D84, D86, D92, **D99** (this spec's choices), D100, **D101** (login and buyer details inside the checkout), **D102** (the shorter checkout: one screen, OTP, Razorpay), **D105** (institution offers: single-use codes and the ₹0 free enrolment, in [institution-offers.md](institution-offers.md)), **D106** (coupons usable once per person)

## Goal
A verified learner (logged in before, or inside the checkout popup) buys a course or a fixed bundle, optionally with a coupon code, on Razorpay's hosted checkout. A verified payment creates an order and the entitlements it pays for, and the course unlocks on every screen. A full refund issued from the Razorpay dashboard takes the access away again. Admins create and switch off coupon codes.

## Scope
1. **Razorpay adapter** for the existing `payments` wrapper (server) plus a client `openCheckout` that opens Razorpay Standard Checkout. The `fake` adapter keeps working for dev, tests and e2e.
2. **New `commerce` module:** orders, entitlements, coupons, processed webhook events, a receipt job.
3. **Products:** single courses and **fixed bundles** (D86: slug, title, fixed price, list of course slugs). Both live in the static catalog (`src/modules/catalog/courses.ts`). Prices are read on the server only, from the catalog service. The real catalog tables come with E7; commerce does not change then, because orders store a snapshot of what was sold.
4. **Coupons (D84):** a typed code at checkout, checked on the server. Percent or fixed amount, end date, optional max uses, optional limit to one course or bundle, and (D106, D110) an optional "Once per person" switch: a learner with a paid or refunded order with the coupon gets `coupon_already_used`. An unpaid or failed order never uses it up. No stacking and no auto-applied offer.
5. **Confirming a payment:** the browser sends Razorpay's signed IDs after the popup succeeds, and the server verifies them and grants access straight away. **The webhook also grants access**, so a closed tab still gets the course. Both paths are idempotent.
6. **Refunds:** a `refund.processed` webhook. A full refund marks the order `refunded` and revokes the entitlements from that order. A partial refund is recorded and access stays.
7. **Ownership comes from the server everywhere.** The course card, course page, My Learning and the checkout modal read entitlements. The demo `purchases` in `src/lib/store.ts` is removed. Lesson progress stays in the browser store (it belongs to the video feature).
8. **Receipt email (D55):** a pg-boss job after `paid`, through the `email` wrapper. It is sent only if the learner has a contact email.
9. **Admin `/admin/coupons`:** list, create, switch off.
10. **Bundle UI:** a "Save with the bundle" card on the course page for each bundle that contains that course, plus a bundles row on `/learn`. Both open the same checkout modal.
11. **Login and buyer details inside the checkout (D101, D102):** one order screen holds the items, the price, the coupon and the buyer fields. A logged-out visitor types name, email and mobile there, enters the OTP inside the popup (no trip to /login), and Razorpay opens straight after the code. A known learner sees "Receipt to <email>" and taps Pay. Name and email are required to pay. Razorpay opens prefilled with the verified phone, the email and the name; phone and email are read-only there.

## Out of scope
- **Manual access grant** (D50): later. The admin orders list is now `/admin/purchases` (D104); fees, settlements and refunds stay in the Razorpay dashboard. The `entitlements.source` enum already has `manual`, so it can be added without a migration.
- A cart or any multi-course auto-discount. The demo `bundlePrice()` / `BUNDLE_DISCOUNT` are removed.
- GST invoices. Razorpay's own receipt plus ours is enough until the client confirms their GST status (open-questions).
- Refunds started from our app (`payments.refund` stays unused), partial-refund access rules, subscriptions, EMI settings, international cards.
- Paid video playback checks: the video spec uses `commerce.hasAccess()` from here.
- Real prices, bundles and coupon values: these are client inputs (open-questions). Sample bundles are marked as sample content.

## Real courses (added 2026-12-07)
Real courses are rows in the `courses` table (D98). They are sold the same way as sample courses: same checkout, coupons, institution offers, orders and entitlements. Only the catalog lookup and the course page change. Closes the "Real (database) courses cannot be bought yet" row in open-questions.

**What can be sold** (`modules/catalog`, async, public through `service.ts`):
- `getProductForSale(kind, slug, { includeDrafts? })` checks the sample catalog first (static, no database), then the `courses` table. A real course is for sale only while **published**, at **`courses.price`** (whole rupees → paise). `list_price` is never charged (D100).
- **Refused** (returns null, so checkout answers `not_found`): an unknown slug, a draft or unpublished course, and a course priced **₹0** (the gateway minimum is ₹1, and a free course is not a Phase 1 product).
- `includeDrafts: true` is for the admin only: a coupon or institution offer may be set up for a course before it is published. Checkout never passes it.
- `courseTitles(slugs)` and `productTitles(refs)` (async) give titles for both kinds, drafts included, for the checkout's item list and the admin screens.
- The pure sample lookup stays in `products.ts` as `sampleProductForSale` / `sampleCourseTitles`, so its unit tests need no database.
- Real courses are not in bundles (bundles stay sample content, D86).

**What does not change:** the order snapshots the title, price and `course_slugs` at Pay time, and `markPaid` grants from that snapshot. A payment that lands after the course was unpublished, or after its price changed, still grants what was paid for. Access stays keyed by `course_slug`, so lessons uploaded or published after a purchase unlock for that buyer with no extra step.

**UI:**
- **Course page** (`real-course.tsx`, `real-course-experience.tsx`): "Unlock full course" opens the same `LazyCheckoutModal` (header on desktop, sticky bottom bar on phones). The offer bar's "Get it for ₹X with code Y" shows under the price, as on sample courses (`offerFor`). An admin looking at a draft sees a disabled button: it is not for sale yet.
- **Player** (locked lesson, logged in) and **Up next** (locked next lesson, logged in): "Buy to unlock" opens the checkout. A visitor who is not logged in still gets the "Log in" panel, as today.
- After paying, the checkout's `router.refresh()` reloads ownership, and the player fetches the lesson's link on its own.
- **Course card:** "Buy now" opens the checkout in place, as on a sample course, while the real course is for sale (published, ₹1 or more); otherwise "View course". A real course the learner owns shows "Enrolled" and "Open course" instead of the price. Its lesson progress is on the server, so the card shows no progress bar.
- **My Learning:** owned real courses are listed under "Enrolled courses", before the sample ones.
- **Admin coupons and offers:** the product pickers list real courses (drafts marked "(draft)"), then the sample courses and bundles.

**Edge cases:**
- A slug is never both a sample and a real course: `createCourse` refuses sample slugs. The lookup checks samples first.
- The admin changes the price while a learner is on the order screen: Pay re-reads the price on the server, and the order stores the new one.
- An unpublished course the learner already owns: the page says "not available right now" (D98), and it stays in My Learning.

**Tests:**
- Integration (`commerce/real-course-sale.int.test.ts`): preview and buy a published real course at `courses.price`; a draft, an unpublished and a ₹0 course are `not_found`; a coupon limited to a draft course can be created, and it works once the course is published; a payment confirmed after an unpublish still grants; the order stores the price at Pay time.
- Unit: `products.test.ts` on the renamed sample functions.
- E2E (`learner-lesson-details.spec.ts`): a logged-in learner on a paid lesson taps "Buy to unlock", pays with the fake gateway, and the lesson plays.

## Files and interfaces

### Integration: `src/integrations/payments/`
- `types.ts` changes:
  - `PaymentEvent` becomes `{ eventId; type; providerRef: string | null /* gateway order id */; paymentRef: string; orderId: string | null /* ours, from notes */; amountPaise; occurredAt }`. For `refund.processed`, `amountPaise` is the refunded amount and `providerRef` may be null, so the match is on `paymentRef`.
  - New: `verifyCheckout(input: { providerRef: string; paymentRef: string; signature: string }): boolean`. It checks HMAC-SHA256 of `"<order_id>|<payment_id>"` with the key secret, using `crypto.timingSafeEqual`.
  - `createOrder` input gains `notes: { orderId: string }` (our id only, **never PII**). The returned `checkout` carries `{ provider: "razorpay", keyId, providerOrderId, amountPaise, currency, name: brand.name, description }`.
  - `CheckoutParams` gains `prefill?: { name: string; email: string; contact: string | null }` (D101). The adapters never set it: `commerce.startCheckout` adds the buyer's own details after `createOrder`, so they go only to that buyer's browser and to the hosted page, never to Razorpay's order API, notes or our logs.
- `razorpay.ts` (new):
  - Uses the official `razorpay` npm SDK for `orders.create`, `orders.fetch` (`getStatus`) and `payments.refund`.
  - `parseWebhook` verifies `X-Razorpay-Signature` against the **raw body** with `RAZORPAY_WEBHOOK_SECRET` (HMAC-SHA256, timing-safe). It takes `eventId` from the `x-razorpay-event-id` header.
  - It maps `order.paid` → `payment.succeeded`, `payment.failed` → `payment.failed` and `refund.processed` → `refund.processed`. Any other event returns `null`, which is acknowledged and ignored.
  - Amounts stay in paise as Razorpay sends them.
- `fake.ts`: add `verifyCheckout`, which accepts `signature === "valid"`. Make `parseWebhook` match the new `PaymentEvent` shape.
- `client.ts` (new, `"use client"` helper; the only browser code that knows the vendor):
  - `openCheckout(params: CheckoutParams): Promise<{ status: "success"; providerRef; paymentRef; signature } | { status: "dismissed" } | { status: "failed" }>`.
  - For `provider: "razorpay"` it loads `https://checkout.razorpay.com/v1/checkout.js` once and opens `new Razorpay({ key, order_id, amount, currency, name, description, handler, modal: { ondismiss } })`.
  - For `provider: "fake"` it resolves success with `signature: "valid"`.
  - ~~No prefill of name, phone or email.~~ **Prefilled (D101):** `prefill: { name, email, contact }` and `readonly: { contact: true, email: true }`, so the learner types nothing again and the paying number and receipt address match our records.
- `index.ts`: register `razorpay: () => razorpayPayments`.
- **Env** (`src/lib/env-schema.ts`, `.env.example` with dummy values):
  - `PAYMENTS_PROVIDER` gets `provider(["razorpay"])`.
  - New `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, required when `PAYMENTS_PROVIDER=razorpay` (superRefine).
  - **None are `NEXT_PUBLIC_*`.** The key id reaches the browser only inside `CheckoutParams`.
- Add `razorpay` to `integrations.md` part 2 (service row: in progress, test account ready; npm row).

### Catalog: `src/modules/catalog/`
- `courses.ts`:
  - Add `export type Bundle = { slug; title; tagline; courseSlugs: string[]; price: number }` and `export const BUNDLES: Bundle[]`, with 2–3 sample bundles marked SAMPLE (D67, D92).
  - Remove `BUNDLE_DISCOUNT` and `bundlePrice`.
  - Prices stay in rupees in this file.
- `service.ts` adds:
  - `type ProductKind = "course" | "bundle"`
  - `getProductForSale(kind, slug): { kind; slug; title; pricePaise; courseSlugs: string[] } | null`. A course's `courseSlugs` is `[slug]`; paise = rupees × 100. **One price per product** (D100): no struck-out list price; a coupon is the only discount.
  - `bundlesForCourse(courseSlug): Bundle[]`
  - `listBundles(): Bundle[]`
  - `courseTitles(slugs): Map<string, string>`

### Auth: `src/modules/auth/service.ts`
- Add `getLearnerContactEmail(userId): Promise<string | null>`, which reads the profile's `contactEmail`. The receipt job uses it; it is never logged.
- Add (D101) `getBuyerContact(userId): Promise<{ name: string; email: string | null; phone: string | null }>` (PII: for the checkout and Razorpay prefill only, never logged) and `updateBuyerContact(userId, { name, email })`, which saves the profile name and `contactEmail`. The caller has already checked the name (chat's `validateName`) and the email.

### New module: `src/modules/commerce/`
- `schema.ts` (export it from `src/db/schema.ts`, then run `npm run db:generate`). Tables are listed below.
- `pricing.ts`: a **pure function** `priceOrder(product, coupon | null, now) → { pricePaise, discountPaise, amountPaise } | { code }`.
  - A percent coupon takes `floor(price × pct / 100)`; a fixed coupon takes `min(value, price - 100)`.
  - **The amount is never below ₹1 (100 paise)**, Razorpay's minimum. A coupon that would go lower is refused at creation (see the coupon rules).
- `coupons.ts`: `normalizeCode` (trim, uppercase, `^[A-Z0-9]{4,20}$`) and `checkCoupon(coupon, product, now) → ok | coupon_invalid | coupon_expired | coupon_used_up | coupon_not_for_this`.
- `repo.ts`: Drizzle queries only.
- `service.ts` (public):
  - `previewCheckout(userId, { kind, slug, couponCode? })` returns `CommerceResult<{ product, price, ownedSlugs: string[], offer, buyer: { name, email } }>`. It creates nothing and returns the price breakdown plus any owned courses, for the "you already own X" note. `buyer` (D101) is the learner's own profile name and contact email, so the checkout knows whether to show the name and email fields and where the receipt goes. **`userId` may be `null` (D102):** nobody logged in yet, so the price and offer still show; then `ownedSlugs` is empty and `buyer` is `null`, which tells the popup to ask for the mobile too.
  - `startCheckout(userId, { kind, slug, couponCode? })` returns `CommerceResult<{ orderId, checkout: CheckoutParams }>`:
    1. Resolves the product. The input is a `kind` and `slug`; prices are never taken from the client.
    2. A single course the learner already owns → `already_owned`. A bundle with overlap is allowed.
    3. Checks the coupon.
    4. **The profile must have a name and a contact email** (D101), otherwise `details_required`. Nothing is created.
    5. Inserts the order with status `created` and snapshots: title, amounts, coupon code, `course_slugs`.
    6. Calls `payments.createOrder` and saves `provider` + `provider_ref`.
    7. If the gateway call fails, marks the order `failed` and returns `gateway_error`.
    8. Returns the gateway's `checkout` plus `prefill: { name, email, contact: phone }`.
  - `confirmCheckout(userId, { orderId, providerRef, paymentRef, signature })`:
    - The order must belong to `userId` (**ownership check**) and `providerRef` must match.
    - `payments.verifyCheckout` must pass, otherwise `invalid_signature` (logged with the order id only).
    - Then `markPaid`.
  - `applyPaymentEvent(event: PaymentEvent)` is called by the webhook:
    - First it records the event (`insert … on conflict do nothing` on `(provider, event_id)`). If the event was already recorded, it returns without doing anything.
    - `payment.succeeded`: look up by `provider_ref`. **The amount must equal `amount_paise`**; otherwise log `amount_mismatch` and grant nothing. Then `markPaid`.
    - `payment.failed`: only a `created` order becomes `failed`. A later success still wins: UPI retries can fail first and then succeed on the same Razorpay order.
    - `refund.processed`: look up by `payment_ref`, else by `provider_ref` (the refund beat the payment's own webhook), and add to `refunded_paise` (saving `payment_ref` if it was empty). If the total refunded is at least `amount_paise`: status `refunded`, `refunded_at`, and set `revoked_at` on every entitlement with this `order_id`. This also applies to a `created`/`failed` order, so a late `order.paid` or confirm grants nothing (`refunded` is final).
  - `cancelCheckout(userId, orderId)`: the popup was closed without a success. The order stays `created` (a UPI payment approved after closing still completes). Fires `payment_failed: dismissed` while unpaid and returns the status, so the browser shows success instead of Pay again when it was paid.
  - `markPaid(orderId, paymentRef)` (private) runs in **one transaction**:
    - `update orders set status='paid', payment_ref, paid_at where id=? and status in ('created','failed') returning`. Zero rows means it was already paid or refunded, so it stops (idempotent).
    - Inserts one entitlement per `course_slugs` (`on conflict (order_id, course_slug) do nothing`).
    - If there is a coupon, adds 1 to `coupons.used_count`. Uses count on paid, so a burst at the limit can overshoot slightly (accepted, D99).
    - After the commit, enqueues `commerce.receipt` with `singletonKey: orderId`.
  - `getOrderStatus(userId, orderId)` returns `created | paid | failed | refunded` (ownership checked), for the browser to poll while a payment is pending.
  - `ownedCourseSlugs(userId): Promise<string[]>`: active entitlements (`revoked_at is null`), distinct slugs.
  - `hasAccess(userId, courseSlug): Promise<boolean>`, for the video feature.
  - `offerFor(kind, slug): Promise<{ code; amountPaise } | null>` (D100, D108): the price with the offer bar's coupon, only while the bar shows and that coupon works on the product now. Nothing is applied. `previewCheckout` also returns `offer` (null once a coupon is applied, and null for a learner who already used a once-per-person coupon, D106); the service reads the bar itself, so no code ever comes from the browser. See [offer-bar.md](offer-bar.md).
  - Admin: `listCoupons()`, `createCoupon(adminId, input)`, `setCouponActive(adminId, id, active)`. Each takes the session and checks the admin role again, as leads does.
  - Re-exports `RECEIPT_JOB = "commerce.receipt"` and `receiptHandler`.
- `jobs.ts`: `sendReceipt({ orderId })`.
  - Loads the order and skips it if it isn't `paid` or `receipt_sent_at` is already set.
  - Gets the contact email through the auth service. With no email it sets `receipt_sent_at` and logs `receipt_skipped_no_email` (order id only).
  - Otherwise `email.send("receipt", …)` with the item titles and amounts, then sets `receipt_sent_at`.
  - Register it in `worker/handlers.ts`.
- `actions.ts` (`"use server"`, thin, typed `{ ok, code }`, the same `guarded()` pattern as `leads/actions.ts`):
  - `previewCheckoutAction(input)`, `startCheckoutAction(input)`, `confirmCheckoutAction(input)` and `orderStatusAction(input)`. Each one validates with zod (`kind` enum, `slug` `^[a-z0-9-]{1,80}$`, `couponCode` max 20, ids as uuid or `^order_[A-Za-z0-9]{6,40}$` / `^pay_[A-Za-z0-9]{6,40}$`, `signature` `^[a-f0-9]{64}$`) and then checks the login. **Preview works without a login** (D102: `previewCheckout(null, …)`); a preview with a coupon code is limited per learner, or per IP (the `x-forwarded-for` entry `TRUSTED_PROXY_HOPS` from the end: 2 behind CloudFront + ALB, so the viewer's IP and not the CloudFront edge; entries the client sent are never used) when logged out. **Start returns `login_required`** instead of redirecting (D101); confirm and status keep `requireUser("/my-self")`.
  - `checkBuyerDetailsAction({ name, email })` (D102): the same name and email checks as below, **without saving and without a login**, so a logged-out buyer hears about a bad name before the OTP is sent. Limited to 60 / hour per IP. Never logs the values.
  - `saveBuyerDetailsAction({ name, email })` (D101): `getSession()` (else `login_required`), rate limit 20 / hour per learner, `validateName` from the chat service (`format` or `abusive` → `name_invalid`, a self-harm phrase → `name_blocked`), email trimmed, lowercased, `z.email()`, max 254 (else `email_invalid`), then `auth.updateBuyerContact`. Never logs the values.
  - Admin coupon actions: `createCouponAction` and `setCouponActiveAction` call `requireAdmin()` first.
- `types.ts`: `CommerceResult<T>` and `COMMERCE_ERROR_CODES`:
  - `invalid_input`, `not_found`, `already_owned`
  - `coupon_invalid`, `coupon_expired`, `coupon_used_up`, `coupon_not_for_this`
  - `gateway_error`, `invalid_signature`, `rate_limited`, `unknown`
  - D101: `login_required`, `details_required`, `name_invalid`, `name_blocked`, `email_invalid`

### Schema (`src/modules/commerce/schema.ts`)
Same boundary exception as the leads table: it imports `authUser` only for the foreign key.

| Table | Columns | Indexes / notes |
|---|---|---|
| `coupons` | `id uuid pk`, `code text` (stored uppercase), `kind enum(percent, fixed)`, `value int` (percent 1–90, or fixed paise), `product_kind enum(course,bundle) null`, `product_slug text null`, `ends_at timestamptz`, `max_uses int null`, `used_count int default 0`, `active bool default true`, `created_by text` (fk auth user, set null), `created_at` | `unique(code)` |
| `orders` | `id uuid pk`, `user_id text fk auth user **on delete restrict**` (financial record), `product_kind`, `product_slug`, `product_title` (snapshot), `course_slugs text[]` (snapshot of what it grants), `price_paise` (catalog price before the coupon), `discount_paise`, `amount_paise int`, `currency text default 'INR'`, `coupon_id uuid null fk coupons`, `coupon_code text null`, `status enum(created, paid, failed, refunded)`, `provider text`, `provider_ref text null`, `payment_ref text null`, `refunded_paise int default 0`, `paid_at`, `refunded_at`, `receipt_sent_at`, `created_at`, `updated_at` | `unique(provider, provider_ref)`, `index(payment_ref)`, `index(user_id, created_at)`. No PII columns |
| `entitlements` | `id uuid pk`, `user_id text fk auth user cascade`, `course_slug text`, `source enum(manual, purchase) default manual`, `order_id uuid null fk orders`, `granted_by text null` (the admin, for a manual grant), `granted_at`, `revoked_at null` | `unique(order_id, course_slug)`, `index(user_id) where revoked_at is null`. Access = any active row for (user, course), so a bundle overlapping a single purchase gives two rows, and refunding one keeps the other |
| `payment_events` | `provider text`, `event_id text`, `type text`, `received_at` | `primary key(provider, event_id)`. Idempotency only; no payload stored |

### Routes
- `src/app/api/webhooks/razorpay/route.ts` (`POST`, Node runtime, never cached):
  - Read `await req.text()` (the **raw body**, never re-serialised JSON).
  - `payments.parseWebhook`: a bad signature gets **400** `{ code: "invalid_signature" }`.
  - A `null` event (one we ignore) gets 200.
  - Otherwise `commerce.applyPaymentEvent`, then **200 quickly**. An unexpected error gets 500 so Razorpay retries; the handler is idempotent.
  - No session check: the signature is the authentication.
  - Read Next 16's route handler docs in `node_modules/next/dist/docs/` first. `proxy.ts` matches only `/my-self` and `/admin`, so `/api` is untouched.
- Pages: `/learn`, `/learn/[slug]`, `/my-self`, and new `/admin/coupons` (inside the admin layout guard; add a link in `components/admin/admin-shell.tsx`).

### UI (V5 tokens only; check 375px and desktop)
- `checkout-modal.tsx` becomes `CheckoutModal({ product: { kind, slug }, siteKey })` (the Turnstile site key, passed down from the page like the report gate):
  - **order step (D102), the only screen before Razorpay for a known learner:**
    - Items, price, coupon line, total, all from `previewCheckoutAction`.
    - A coupon field with an Apply button and a fixed message per error code.
    - When `offer` is set: a tap-to-apply suggestion "Use NEWYEAR26 and pay ₹X" (D100). Never applied on its own.
    - "You already own X" notes.
    - **Buyer block**, by what the preview says:
      - `buyer` is `null` (logged out): Full name, Email and Mobile number fields. The button is "Continue". Under it: "We'll text a code to verify your number."
      - `buyer` lacks the name or email: Full name and Email, prefilled with what exists. The button is "Pay ₹X".
      - `buyer` has both: "Receipt to <email>" with Change, which opens the two fields in place. The button is "Pay ₹X".
    - Field errors use the fixed messages (`name_invalid`, `name_blocked` with the helpline link (D70), `email_invalid`).
  - **Continue (logged out):** `checkBuyerDetailsAction` → a fresh Turnstile token → `sendOtp` (the auth action; its limits and messages unchanged) → the code step.
  - **code step (D102):** "Enter the code", the number shown, the 6-digit box (shared `OtpCodeStep` with `/login`; it also listens for WebOTP), "Use a different number" (back to the order step, fields kept) and resend after the cooldown. On a good code: `router.refresh()` (navbar), `saveBuyerDetailsAction`, a new preview with the applied coupon, then **straight to Pay** unless the total changed or a course in the product is already owned; then back to the order step with that shown. A coupon refused at that point is dropped with its message, and the order step shows.
  - **Pay:**
    1. When the fields are open: `saveBuyerDetailsAction` first.
    2. `startCheckoutAction` (`details_required` opens the fields; `login_required` shows the logged-out fields).
    3. `openCheckout(checkout)`.
    4. On success, `confirmCheckoutAction`, then the success step and `router.refresh()`.
  - **dismissed:** `cancelCheckoutAction`; if the order is already `paid`, the success step, otherwise back to the order step, no error.
  - **failed:** "Payment didn't go through. You were not charged." with Try again.
  - **pending:** if confirm doesn't return `paid`, show "Confirming your payment…" and poll `orderStatusAction` every 3 s for up to 60 s. After that: "We'll unlock the course as soon as the bank confirms. You can close this."
  - Remove the "Demo checkout" line. Keep the "secure page, card details never reach us" line.
  - ~~A guest who taps Buy is sent to `/login?next=/learn/<slug>`.~~ A guest who taps Buy stays on the page and verifies inside the popup (D101).
- `course-experience.tsx`, `course-card.tsx`, `my-learning.tsx`:
  - Drop `useAppState().purchases`. Take `ownedSlugs` / `owned` as props.
  - The server components read `getSession()` + `commerce.ownedCourseSlugs()` inside `<Suspense>` (request-time data under Cache Components, the same as the admin layout guard). The public course page stays cacheable around that island.
- New `bundle-card.tsx`: title, the courses in it, its one fixed price, and a "Get the bundle" button that opens the same modal. It is used on the course page ("Save with the bundle") and in a bundles row on `/learn`.
- `src/lib/store.ts`: remove `purchases`, `actions.purchase` and their use in `reset`.
- Admin `/admin/coupons`:
  - A table: code, kind/value, product, ends, uses/max, active toggle.
  - A create form with fixed error messages.
  - It renders on the server; the actions are the only client bits.

## Rules and invariants that apply
- **Card data never touches our servers.** Hosted Razorpay Checkout only (D92). No payment-method or bank picker on our pages.
- **The price is computed only on the server** from catalog + coupon (D84). The client sends `kind`, `slug` and `couponCode`, never an amount.
- **Webhooks are signature-checked** (raw body, timing-safe compare) **and idempotent** (the `payment_events` primary key, the guarded status update, unique entitlement rows).
- Orders ≠ entitlements (D17). Access is checked only through `commerce.ownedCourseSlugs` / `hasAccess`.
- **No PII in logs, analytics or Razorpay `notes`**: order id only. Log order ids and codes, never emails or phones. The prefill (D101) goes only to the buyer's own browser for the hosted page.
- **Secrets** live in env and are validated in `src/lib/env-schema.ts`; no `NEXT_PUBLIC_` secret. `.env.example` holds dummies only.
- Modules talk only through `service.ts`. Commerce reads products via `catalog/service` and the email via `auth/service`. Only `integrations/payments` imports the `razorpay` SDK.
- Fixed error codes to the browser: no gateway messages, stack traces or internal ids beyond our own order id.
- **Rate limits** (`createLimiter`, per user):
  - `startCheckout`: 10 / hour
  - coupon preview with a code: 20 / hour (stops code guessing)
  - `confirmCheckout` / `orderStatus`: 60 / hour
  - The verified OTP login stands in for a bot check, as in leads (D73).
- The fake adapter is refused in production (`pickAdapter`).

## Edge cases
- **Refund tail (accepted, D96):** a refund ends access at once, but a signed video link issued before it plays for up to 2 hours (`PLAYBACK_URL_SEC`), and a resource link for its own short life. No code: it is on the launch checklist ([open-questions.md](../open-questions.md)).
- **Samples are not sold where real money can move (2026-12-07):** `startCheckout`, `previewCheckout` and `enrolFree` answer `not_found` for a sample course or bundle when `NODE_ENV` is `production` AND the payments provider is not `fake` (`commerce/sample-gate.ts`). Local dev, tests and the deployed dev site (fake provider) can still buy them. The learner pages hide the Buy buttons of samples through `samplesForSale()` (`components/learn/sales-context.tsx`); the server check is the real gate. Real courses are never affected.
- **Revoking bought access:** the admin's Revoke on a purchase says it does not refund (`components/admin/revoke-copy.ts`). Refunds are done in Razorpay.
- **Tab closed after paying:** the webhook grants access; My Learning shows the course on the next visit.
- **Webhook before browser confirm, or the reverse, or both at once:** the guarded `update … where status in (created, failed)` lets exactly one through, so one set of entitlements and one receipt job.
- **Duplicate webhook delivery:** the `payment_events` conflict makes it a no-op, and we still return 200.
- **Forged confirm** (wrong signature, another user's order, a `providerRef` that doesn't match the order): `invalid_signature` or `not_found`, nothing granted.
- **Amount mismatch** in the webhook: nothing granted, logged as `amount_mismatch` with the order id (alert later via Sentry).
- **UPI pending / failed then succeeded:** `failed → paid` is allowed; `paid` and `refunded` are final for the payment events.
- **Popup dismissed (or a failed attempt in it):** the order stays `created`, because a UPI request approved late on the phone still pays it. The next Pay in the same checkout **reopens that order** (same coupon, still `created`/`failed`) instead of making a new one, so one learner can never pay twice; if it was paid meanwhile, the checkout shows success. A new order is made only when the coupon changed or the checkout was closed. Leftovers are never shown to the learner.
- **Polling after a popup success:** only `paid` ends the wait; a `failed` status then is an earlier attempt on the same order, so the learner is never told "not charged".
- **Single course already owned:** `already_owned`, and the button on the page reads "Go to course" anyway.
- **Bundle overlapping owned courses:** allowed, with a note and the same price (D99).
- **Coupons:**
  - Unknown code → `coupon_invalid` (one message).
  - Expired, used up, or for another product → its own message.
  - Codes are case-insensitive.
  - A coupon deactivated between preview and Pay is checked again in `startCheckout`.
  - A coupon with max uses: `startCheckout` locks the coupon row and counts `used_count` plus **other learners' unpaid orders from the last 30 minutes** (a hold); at the limit it returns `coupon_used_up`. So checkouts started at the same time cannot all get a limited code. A held order paid after its hold ran out still grants (counted on paid).
  - Admin create refuses: a percent outside 1–90, a fixed value that would leave less than ₹1 on the product it is limited to, an end date in the past, a duplicate code.
- **Product removed from the catalog after purchase:** the order keeps its title and `course_slugs` snapshot; the entitlement stays.
- **Refund webhook before the payment webhook** (tab closed, events out of order): matched on `provider_ref` **only while the order has no payment ref yet**; a full refund makes the order `refunded` and the late `order.paid` grants nothing. A refund of a different payment on the same gateway order (a late or duplicate UPI payment) is logged as `payment_mismatch` and changes nothing: the payment we kept stays valid.
- **Full refund:** the order's entitlements are revoked; another active entitlement for the same course (from a bundle) keeps access. **A partial refund keeps access.**
- **Razorpay down or slow on createOrder:** the order becomes `failed` and the learner sees `gateway_error` ("Couldn't start the payment. Try again.").
- **Receipt:** no email → skipped (only orders from before D101 can lack one). A failed send → pg-boss retries; `receipt_sent_at` prevents doubles.
- **Popup login with a number that already has an account (D101, D102):** that account is used, and the name and email typed in the popup replace its saved ones (they are what the buyer chose for this receipt). If it already owns the course, the popup shows "You already own this course" instead of opening Razorpay; for a bundle with an owned course it stops on the order step with the note.
- **A guest with a quiz verifies in the popup:** the quiz is linked to the account the same way as at the report gate (D80).
- **Name or email missing at Pay** (a stale popup or a crafted call): `details_required`, the order step opens the name and email fields, no order made.
- **User deletion with orders:** blocked by `restrict` (financial record). Data deletion is manual (D64); open-questions has the retention question.
- **Live mode switch:** change the env keys and the webhook secret; the dashboard webhook URL is the production domain. Turn on auto-capture for payments in the Razorpay dashboard (otherwise payments stay `authorized` and `order.paid` never fires).

## Verification (end to end)

### Unit tests (vitest)
- `commerce/pricing.test.ts`:
  - Prices with no coupon, percent and fixed coupons.
  - Never below 100 paise.
  - Floors in paise; integers only.
- `commerce/coupons.test.ts`:
  - `normalizeCode`.
  - Each `checkCoupon` code (expired at the boundary, `used_count == max_uses`, product limit on a course vs a bundle, inactive).
- `integrations/payments/razorpay.test.ts`:
  - `verifyCheckout` with a known secret/order/payment → expected HMAC true; a tampered value → false.
  - `parseWebhook`: valid signature + `order.paid` fixture → `payment.succeeded` with paise and event id; a bad signature throws; an unknown event → `null`; a `refund.processed` fixture → the refund amount and `paymentRef`.
  - **No network.** The SDK is mocked; signature tests use Node crypto.
- `catalog/service.test.ts`:
  - `getProductForSale` for a course and a bundle (paise conversion, `courseSlugs`).
  - An unknown slug → `null`.
  - `bundlesForCourse`.

### Integration tests (`*.int.test.ts`, Docker Postgres, fake payments + fake queue)
- `commerce/service.int.test.ts`:
  - **Checkout and confirm:**
    - `startCheckout` → `confirmCheckout` (fake signature `valid`) → order `paid`, one entitlement per course, coupon `used_count` +1, one receipt job queued.
    - Calling confirm again → no new rows.
  - **Webhook vs confirm race:** run `confirmCheckout` and `applyPaymentEvent(payment.succeeded)` together (`Promise.all`) → exactly one entitlement set and one job.
  - **Event replays and bad events:**
    - The same webhook event id twice → the second is a no-op.
    - An amount mismatch → not paid.
  - **Ownership checks:**
    - Confirm by another user → `not_found`.
    - A single course already owned → `already_owned`.
    - A bundle with overlap → allowed, `ownedSlugs` returned.
  - **Refunds:**
    - Full refund → `refunded` and entitlements revoked, while access via another order stays.
    - Partial refund → access stays.
  - **Failures:**
    - `payment.failed` then `payment.succeeded` → paid.
    - Gateway throws on create → order `failed`, `gateway_error`.
  - **Coupon errors:** each code; a deactivated coupon refused at `startCheckout`.
  - **Buyer details (D101):** no name or no email → `details_required` and no order row; with both, `checkout.prefill` carries the name, email and phone; `previewCheckout` returns `buyer`; `previewCheckout(null, …)` (D102) returns the price with `buyer: null` and no owned courses.
- `commerce/jobs` (in `worker/handlers.int.test.ts`):
  - The receipt is sent once.
  - No email → skipped and marked.
  - Run twice → one send.
- Webhook route test: a POST with a bad signature → 400; a valid fake event → 200 and the order paid; a replay → 200 and no change.

### Playwright (`npm run test:e2e`, fake payments, 375px and desktop)
- **Logged-out buy (D101):**
  1. A logged-out user taps Buy on `/learn/<slug>`; the popup opens on the same URL.
  2. Name, email and mobile on the one order screen (a bad name is refused before any SMS), then the OTP inside the popup, then the payment opens with no other screen (D102).
  3. Success step (the fake payment succeeds as soon as it opens).
  4. The course shows "owned" on `/learn`, the course page and `/my-self`.
- **Bundle:** the bundle card on the course page → the modal lists every course → Pay → all of them owned.
- **Coupons:** a bad coupon shows the fixed message; a valid one updates the total.
- **No horizontal scroll at 375px** in the modal, the bundle card and `/admin/coupons`.
- **Admin:** create a coupon, switch it off, and it's refused at checkout.

### Manual check with Razorpay test mode
1. Put the test keys in `.env.local` and set `PAYMENTS_PROVIDER=razorpay`.
2. `npx cloudflared tunnel --url http://localhost:3000`, or `ngrok http 3000`.
3. Dashboard (Test mode) → Webhooks: add `https://<tunnel>/api/webhooks/razorpay` with events `order.paid`, `payment.failed`, `refund.processed` and a secret. Put the secret in `RAZORPAY_WEBHOOK_SECRET`.
4. Buy with Razorpay's test card or UPI `success@razorpay` → unlocked. Check the `orders`, `entitlements` and `payment_events` rows in `npm run db:studio`.
5. Pay with UPI `failure@razorpay` → "not charged" message, order `failed`.
6. Close the tab right after paying → the webhook alone unlocks it (reload My Learning).
7. Refund the full amount from the dashboard → the course is locked again.
8. Dashboard → Webhooks → resend an event → no duplicate rows.

### Commands
`nvm use && npm run db:generate && npm run db:migrate && npm run lint && npm run typecheck && npm run test`. Run single files while working, e.g. `npx vitest run src/modules/commerce/pricing.test.ts`. Then `npm run test:e2e`. Then `/code-review` and **`/security-review`** before merging (payments + webhook).

### Analytics events (already in `EventMap`; no PII)
| Event | Properties |
|---|---|
| `checkout_started` | `{ productId: "<kind>:<slug>", amountPaise }`, fired in `startCheckout` |
| `payment_succeeded` | `{ productId, amountPaise, gatewayResult: "paid" }`, fired once inside `markPaid` (only from the call that changed the status) |
| `payment_failed` | `{ productId, amountPaise, gatewayResult: "failed" \| "dismissed" \| "gateway_error" }` |

The session id is the user id hash used elsewhere for analytics. No coupon code in events. *Dec 7, 2026 (D112): sent through `trackEvent()` with the learner's id (hashed there, the same id as every other event); `checkout_started` and `payment_succeeded` also carry `discount` (the kind of code, never the code).*
