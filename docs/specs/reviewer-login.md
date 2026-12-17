# Spec: Reviewer login (one test number with a fixed OTP)

- **Status:** implemented (Dec 16, 2026; not hand-tested yet)
- **Owner:** Tanu
- **Related decisions:** D64 (auth rules), D74 (SMS limits), D83, D101, D102 (login inside checkout), **D119** (this spec's choices)

## Goal
Razorpay's activation review asks for "Test Account credentials" for any site where a customer logs in to pay. Our login is a phone OTP and the client's DLT registration is not done, so **no real SMS can be sent yet** (open-questions: the client is doing DLT). This adds **one reviewer number whose OTP is a fixed code**, so Razorpay's team (and later any app-store or partner reviewer) can log in, reach checkout and test a payment in test mode. It is switched on and off by two env vars and is removed once real SMS works.

## Scope
1. Two optional env vars, `REVIEWER_PHONE` (a +91 number in normal form) and `REVIEWER_OTP` (exactly `OTP_LENGTH` digits). **The feature is on only when both are set and valid.**
2. In `sendOTP` ([auth.ts](../../src/modules/auth/auth.ts)), for the reviewer number only: **skip the daily SMS budget, the per-number send reservation and the SMS call**, and **overwrite the code the plugin just stored** with `REVIEWER_OTP`. Every other number runs exactly the current path.
3. In `verifyOtp` ([actions.ts](../../src/modules/auth/actions.ts)): wrong codes on the reviewer number **never lock it** (a reviewer's typo must not block them for 15 minutes), and **it is also excluded from the per-number lock check** at the top of the action.
4. A startup check: refuse to boot if `REVIEWER_PHONE` is also in `ADMIN_PHONES`, and log one `warn` line at boot while the feature is on (no number in the log).
5. Docs: the "Rollout and removal" section below holds what to paste in Razorpay's test credentials field and the removal checklist.

## Out of scope
- Any bypass for real numbers, a "magic code" for all numbers, or a dev-only toggle in production for other users.
- A password login for reviewers (Razorpay's form says username and password, but our login has no password for learners; we put the number and OTP in that field and explain it in the notes).
- Email login (D65) for the reviewer. Phone only.
- Real SMS, the DLT template and the provider adapter (separate work, open-questions).
- Payments: **no change.** `PAYMENTS_PROVIDER=razorpay` with `rzp_test_*` keys; test-mode orders move no real money.

## Why the code is overwritten, not generated
Better Auth 1.7.14's `phoneNumber` plugin has `otpLength` and `verifyOTP` but **no `generateOTP`**. It makes a random code, stores it as `"<code>:0"` in `auth_verification` (identifier = the number), then calls our `sendOTP`. Passing `verifyOTP` would replace the stored-code check **for every number**, so it is rejected. Overwriting the stored value for one number keeps the plugin's own verify, expiry (5 min) and attempt counting for everyone, and the reviewer goes through the same `verifyPhoneNumber` path (user creation or lookup, session cookie).

To confirm while building: that `sendOTP` receives a second `ctx` argument with `ctx.context.internalAdapter` (`deleteVerificationByIdentifier`, `createVerificationValue`). If it does not, fall back to a direct write through our own `auth_verification` access in `repo.ts` (private to `modules/auth`).

## Files and interfaces
- **Module:** `src/modules/auth/` only. No other module changes.
  - `reviewer.ts` (new, PRIVATE to auth): `reviewerEnabled(): boolean`, `isReviewerPhone(phone: string): boolean`, `reviewerStoredValue(): string` (returns `"<code>:0"`). Reads `env`; pure and unit-testable (takes the env as an argument with a default).
  - `auth.ts`: `sendOTP` branches on `isReviewerPhone(phone)` before the budget and reservation, and rewrites the stored value.
  - `actions.ts`: `verifyOtp` skips `lockNumber` and the lock pre-check for the reviewer number.
- **Integrations:** none. `sms.sendOtp` is simply not called for the reviewer number, so it works with the fake adapter today and a real one later.
- **Env** ([env-schema.ts](../../src/lib/env-schema.ts)): `REVIEWER_PHONE: z.string().optional()`, `REVIEWER_OTP: z.string().regex(/^\d{6}$/).optional()`. In `superRefine`: both or neither; the phone must equal `normalizePhone(phone)`; the phone must not appear in `ADMIN_PHONES`. Add both, commented out, to `.env.example`.
- **Schema changes:** none. **PII:** the reviewer number is config, not stored beyond the normal `auth_user` row it creates; it is never logged.
- **Routes / UI:** none. The normal `/login` and checkout popup are used unchanged.

## Rules and invariants that apply
- No PII in logs or events: the boot warning says only "reviewer login is ON". The `otp_sent` / `otp_verified` events keep the usual HMAC funnel id.
- The reviewer is a **learner**, never an admin (`roleForPhone` is untouched; the env check keeps the two lists apart).
- Turnstile, the per-IP limit and the per-device daily cap **still run** (they sit before `sendOTP`). The reviewer completes the real bot check.
- Fixed code **fails closed**: unset, partial or invalid env means the feature is off and the number behaves like any other.
- Modules talk only via `service.ts`: nothing outside `modules/auth` imports `reviewer.ts`.

## Edge cases
- Reviewer taps Resend: the stored code is overwritten again with the same value; no cooldown error (reservation is skipped). Expiry restarts at 5 minutes, as for any send.
- Wrong code: the plugin still counts attempts toward `OTP_MAX_ATTEMPTS`, and on the 5th it **invalidates the stored code** (the plugin deletes it). Because the reviewer cannot be locked by us, the next "Send code" restores the fixed code, so they recover by resending. The test below covers this.
- Reviewer number also typed by a normal user: they get no SMS (none is sent for it) and need the fixed code. Pick a number nobody owns; once real SMS exists, remove the feature.
- Reviewer inside the checkout popup (D102): the same send and verify actions run, so the fixed code works there too, then Razorpay (test mode) opens.
- Both vars set but `REVIEWER_PHONE` is in `ADMIN_PHONES`: boot fails with the env error. Missing `PHONE_MATCH_KEY` etc. are unaffected.
- Feature on with `NODE_ENV=production`: allowed (that is the point) but logs the warning every boot.
- Concurrency: two sends at once both write the same value; harmless.

## Rollout and removal
1. Choose a +91 number nobody uses and set `REVIEWER_PHONE` and `REVIEWER_OTP` on the deployed env (not in git, not in `.env.example` values).
2. Paste into Razorpay's test credentials: the number, the OTP, and a note: "Login is by mobile OTP. Use +91… and code …; other numbers will not receive an SMS yet. Payments run in test mode: card 4111 1111 1111 1111, any future expiry, any CVV."
3. After approval, or when real SMS launches: **unset both vars and redeploy.** Then delete `reviewer.ts` and its branches (this spec's status becomes `removed`).

## Verification (end to end)
- **Unit** (`reviewer.test.ts`): disabled when either var is unset; disabled when the OTP is not 6 digits; `isReviewerPhone` true only for the exact normalised number; stored value is `"<code>:0"`.
- **Env** (`env.test.ts`): only one of the two set → error; reviewer number in `ADMIN_PHONES` → error; non-normal number → error.
- **Integration** (`reviewer.int.test.ts`, beside [guest.int.test.ts](../../src/modules/auth/guest.int.test.ts), with the fake SMS recording calls):
  1. Send to the reviewer number → `sms.sendOtp` is **not** called; verify with the fixed code → session, role `learner`.
  2. A different number never accepts the fixed code.
  3. Reviewer sends 6 times in a row → no throttle or daily-cap error.
  4. Reviewer enters 5 wrong codes → still not `locked`; sending again and entering the fixed code works.
  5. With the env vars unset, the number goes through the normal path. (Covered by `reviewer.test.ts`: the config is off, so `isReviewerPhone` is false. The int file sets the vars for the whole file, so it cannot also test "off".)
  6. The SMS daily budget counter is not incremented by reviewer sends.
- **Manual (375px and desktop):** log in at `/login` with the number and code; open a paid course, check out as the reviewer inside the popup, pay with the Razorpay test card and see the course unlock; confirm a normal number still gets its code in the dev log.
- **Commands:** `npm run lint && npm run typecheck && npm run test`
- **Analytics:** `otp_sent` and `otp_verified` fire as today with `result` ok, no number in the properties.

## Open points
- Whether Razorpay accepts "number + fixed OTP" in the username and password fields is not documented; the notes field must explain it. If they reject it, ask their support what an OTP-only site should provide.
- Which number to use is the team's choice.
