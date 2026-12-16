# Spec: Institution offers from a phone list (Excel upload)

- **Status:** implemented (approved and built Dec 3, 2026; branch `feat/institution-phone-lists`). Changed while planning (Dec 3): search by mobile number goes by POST, never in a URL; an offer can be created with 0 codes; the browser sends only the numbers it found valid. Marked "(Dec 3)" below
- **Owner:** Tanvi
- **Related decisions:** **D107** (this spec's choices), D105 (institution offers, builds on it), D106, D84, D64 (+91 only), D18 (no free text stored)
- **Builds on:** [institution-offers.md](institution-offers.md). Everything there still holds unless this file says otherwise.

## Goal
When an institution gives us a sheet of its students' mobile numbers, an admin uploads it to an institution offer and every number gets its own code that **works only when the student is logged in with that number**. The student doesn't need to type or tap anything: at checkout, logged in with a listed number, the code is **applied for them** ("DPS Indore offer applied") and they can remove it (D115, Dec 14; before that they tapped Apply). A forwarded or sold code is useless to anyone else. The QR slips from D105 keep working, and one offer can have both kinds of codes.

## Scope
1. **Locked codes.** A new kind of code batch: "from a phone list". Each code in it is locked to one number. We store only a **keyed hash** of the number and its **last 4 digits**, never the full number.
2. **Upload in the admin** (offer page, "Add students from a list"): an `.xlsx` or `.csv` file (or pasted numbers). The browser reads it and shows a preview (valid, invalid with row and reason, duplicates, already in this offer) before any code is made. Then: create the codes, download slips for the batch, and download a **number → code list once** (built in the browser from the file; we can't rebuild it later).
3. **Checkout.** A locked code used by anyone else is refused (`code_not_yours`). A logged-in learner with a listed number gets their institution offer **applied automatically** (D115, amends D84), with a Remove button.
4. **Admin support tools.** Search by a mobile number (hashed, then looked up; sent by POST, so the number is never in a URL, the browser history or a request log). Locked codes show `••••••3210`. Cancel one code (exists), plus **cancel every unused code in a batch** (a wrong list uploaded).
5. **Mixed offers.** One offer may have plain batches (QR slips, D105) and list batches. "Once per student per offer" applies across both.
6. **(Dec 3) An offer can be created with 0 codes** (number of students 0–2,000 at creation), ready for a list upload. "Generate more" stays 1–2,000.

## Out of scope
- **Messages to students** (SMS, WhatsApp, email). The institution tells students to log in with the number they gave the school. SMS needs a DLT template under the client's company and per-message cost: a later phase.
- **Storing full numbers** or student names. Any other column in the sheet (name, class, roll number) is never read past the browser.
- `.xls`, `.xlsm`, `.ods` and Google Sheets links. The admin saves the file as `.xlsx` or `.csv`.
- More than **2,000 numbers per upload** (the D105 batch limit; a bigger list is split into two files). The 10,000 codes per offer limit stays.
- A developer import script. The admin screen covers it; the pure parser can back a script later if ever needed.
- A per-student top bar or a My Learning card. The offer is shown in checkout only.
- Changing a learner's phone number (not possible in Phase 1). The admin cancels the old code and uploads the new number.

## How it works

### Reading the file (browser only)
The file never leaves the admin's browser. **(Dec 3)** Only the numbers the browser found valid are sent, each once (the first row of a duplicate), as `+91XXXXXXXXXX` (at most 2,000, each at most 40 characters). Invalid cells never leave the browser either, so a wrongly picked column (names, roll numbers) sends nothing. The server checks every value again.

1. Accept `.xlsx` or `.csv`, max **2 MB**. Anything else: "Upload an .xlsx or .csv file." `.xlsx` is read with `read-excel-file` (loaded with a dynamic `import()` on this page only). `.csv` is read with a small parser in `src/lib/csv.ts` (quotes, BOM, CRLF, delimiter `,` `;` or tab sniffed from the first line).
2. **Sheet:** the first sheet. If there are several, a select lists them.
3. **Column:** picked automatically: a header matching `/mobile|phone|contact|number|whatsapp|mob\b|ph\b/i`, else the column with the most valid numbers. The admin can change it. Each column option shows its header and two masked sample values.
4. **Header row:** a first row with no valid number is skipped as a header. **Empty rows** are skipped and counted.
5. **Pasted numbers:** a textarea (one number per line, or separated by commas) goes through the same checks. This is how one late joiner is added.

### Checking one cell (`src/lib/phone-list.ts`, pure, client-safe)
`readPhoneCell(raw: string | number | null)` returns `{ ok: true, e164 }` or `{ ok: false, reason }`:

| Input | Result |
|---|---|
| `9876543210`, `+91 98765 43210`, `098765-43210`, `919876543210`, `'9876543210` (leading apostrophe), a numeric cell `9876543210` | valid, `+919876543210` |
| Non-breaking or zero-width spaces, dots, brackets around a valid number | stripped, valid |
| `9.87654E+09`, a numeric cell that isn't a whole number, or more than 15 digits | `shortened`: "Excel shortened this number. Format the column as Text and export again." |
| Two 10-digit mobiles in one cell (`98765 43210 / 91234 56789`) | `two_numbers` |
| Landline, fewer or more digits, starts with 0–5, non-Indian (`+1…`, `+44…`) | `not_mobile` (D64: +91 mobiles only) |
| Empty or only spaces | skipped, not counted as invalid |

Rule: strip a leading `'`, then take the runs of digits (a `+` only at the start). Exactly one valid Indian mobile → valid. Two or more → `two_numbers`. Uses `normalizePhone`, which moves from `src/modules/auth/phone.ts` to `src/lib/phone.ts` (pure; auth imports it from there), so the browser and both modules share one rule.

**(Dec 3) Details of the rule:**
- A leading `+` or `00` must be `+91` / `0091`; any other country code is `not_mobile` (otherwise `+44 7911 123456` would read as the Indian mobile `7911123456`).
- The digit runs are grouped left to right: a group ends when it is a valid mobile and adding the next run would not still be one. A single run of more than 15 digits is `shortened`.
- Limitation: a landline whose STD code starts with 6–9 (e.g. `080 2345 6789`) looks exactly like a mobile and is accepted. Its code can never be used (nobody logs in with a landline), so the harm is one wasted code.

`checkPhoneList(cells)` returns one result per row: `valid`, `invalid` (reason), or `duplicate` (`of: <row>`; the first row wins). Message for a duplicate: "Same number as row 12. If siblings share a number, give one of them a plain code."

### Matching without storing numbers
- New env **`PHONE_MATCH_KEY`** (min 32 chars; required in production, a dummy in `.env.example`). It is **not** `AUTH_SECRET`: that one may be rotated after a leak, and rotating this key breaks every locked code (we can't rehash numbers we never stored). Recorded in the env schema with this warning.
- `phone_key = HMAC-SHA256(PHONE_MATCH_KEY, "offer-phone:" + e164)`, hex. `phone_last4` = the last 4 digits.
- Only `modules/auth` computes it (it owns phone numbers): `phoneKeys(e164s)` for the import and `learnerPhoneKey(userId)` for checkout.
- If the key leaks, an attacker with the database could brute-force the ~4 billion Indian mobiles. Then: rotate the key, cancel the unused locked codes and re-upload the lists.

### Checkout rules (`checkOfferCode`, one new step)
New input `lockedToOther: boolean` = the code has a `phone_key` and it isn't the learner's key (a learner with no phone number never matches). The order becomes:
1. cancelled or used → `code_used`
2. **`lockedToOther` → `code_not_yours`** (new; right after "used", so someone else's code reveals nothing more about the offer)
3. paused → `offer_paused`, 4. not started → `code_not_active_yet`, 5. ended → `coupon_expired`, 6. wrong product → `coupon_not_for_this`, 7. `offer_already_used`, 8. `code_in_use` (unchanged)

- **Logged-out preview** (no learner yet): the lock can't be checked, so the price shows. The re-check after the in-popup OTP drops the code with the message, the same as D106. `startCheckout` and `enrolFree` always check it, inside the order transaction, under the existing locks.
- Message for `code_not_yours`: "This code is linked to a different mobile number. Log in with the number you gave your institution."

### Suggestion at checkout
`previewCheckout`, for a **logged-in learner with no code typed**, looks for their locked codes: same `phone_key`, not used, not cancelled, offer active and within its dates, offer covers this product, and the learner hasn't already used the offer. It prices each and suggests the **lowest total**. When the public coupon (D108 offer bar) is also suggested, the lower total wins, and a tie goes to the institution offer. Only one suggestion shows. A ₹0 total shows "Enrol for free" once applied, as today.

**(Dec 14, D115) Auto-apply.** The server is unchanged: the suggestion is still `offer: { source: "institution", … }`. The checkout (browser) applies it when `source === "institution"`:
- **On open (logged in):** right after the first preview, once, it calls the same path as the Apply button. The coupon row then reads "Code X applied · Remove", with the line "{Institution} offer applied".
- **After the OTP login in the popup:** the code is applied and the learner **stops on the order step** with "Your {institution} offer was applied. Please check the total." Payment or free enrolment never starts in the same step, so the learner sees the lower total first.
- **Remove sticks** for that checkout: auto-apply does not run again, and the suggestion card (tap Apply) shows instead.
- **Not auto-applied:** the offer bar coupon (D108), QR or typed plain codes (D105), and an institution code when the bar coupon is cheaper (the suggestion is then the coupon). These keep the tap-to-apply card.
- If the code stops working between the preview and the apply, the usual coupon message shows and nothing is retried.

### Import (server)
`importPhoneList(session, offerId, { numbers: string[], dryRun: boolean })`:
1. Admin role check (again in the service). Offer exists. An **ended offer is refused** (`offer_ended`: "This offer has ended. Change the end date first."). Paused or scheduled is allowed.
2. `readPhoneCell` + `checkPhoneList` again on every value (never trust the browser). More than 2,000 valid numbers → `bad_count`.
3. `auth.phoneKeys(...)`, then find which keys already have a live (uncancelled) code in this offer → `already_in_offer`.
4. `dryRun` stops here and returns the counts and per-row results (**(Dec 3)** a number that would get a code is `new` in a dry run).
5. Otherwise, in one transaction: `SELECT … FOR UPDATE` on the offer row (two uploads to one offer run one after the other), re-check `already_in_offer`, check the 10,000 per offer limit (**(Dec 3)** the existing `too_many_codes` refusal), generate the codes (`generateCodes`, unique across coupons and codes), and insert them as a new batch (`max(batch) + 1`) with `phone_key` and `phone_last4`. The partial unique index is the final guard against two live codes for one number. No new number → no batch (`batch: null`).
6. Returns `{ batch, rows: [{ index, status: "new" | "created" | "already_in_offer" | "duplicate" | "invalid", reason?, code? }] }` (`index` = position in `numbers`). Only the browser joins codes back to the numbers it already has; **the server never sends a number back**.
7. Log `{ offerId, batch, created, skipped, invalid }` only.

## Files and interfaces
- **`src/lib/phone.ts`** (moved from `modules/auth/phone.ts`): `normalizePhone`, `maskPhone`, `nationalDigits`, `parsePhoneList`. Auth imports from here.
- **`src/lib/phone-list.ts`** (new, pure): `readPhoneCell`, `checkPhoneList`, `pickPhoneColumn(rows: Cell[][]): number | null`, `PhoneCellReason`.
- **`src/lib/csv.ts`**: add `parseCsv(text): string[][]`.
- **`src/modules/auth/service.ts`**: `phoneKeys(e164s: string[]): string[]` (no database), `learnerPhoneKey(userId: string): Promise<string | null>`.
- **`src/modules/commerce/offers.ts`**: `checkOfferCode` gains `lockedToOther`; `OfferCheckError` gains `code_not_yours`; `CodeRule` gains `phoneKey: string | null`.
- **`src/modules/commerce/offers-admin.ts`**: `importPhoneList` (above); `cancelUnusedInBatch(session, offerId, batch): CommerceResult<{ cancelled: number }>`; **(Dec 3)** `findOfferCodesByPhone(session, phone): CommerceResult<{ matches: OfferCodeLookup[] }>` (hashed, then looked up in every offer; the number is never logged; replaces "`listOffers` accepts a number in `q`", which would have put the number in the URL); `getOfferDetails` returns per batch `{ batch, kind: "plain" | "list", total, used }` and per code `phoneLast4`; `offerCodesCsv` adds a `mobile ending` column; `offerSlips` adds "For mobile ending 3210" on a list batch's slips.
- **`src/modules/commerce/service.ts`**: `previewCheckout` returns `offer: Offer | null` where `Offer = { source: "coupon" | "institution"; code; amountPaise; institution?: string }`; `startCheckout` and `enrolFree` pass `lockedToOther`.
- **`src/modules/commerce/offers-repo.ts`**: `liveKeysInOffer(offerId, keys)`, `insertListBatch(...)`, `lockedCodesForKey(key, now)`, `cancelUnusedInBatch(...)`, `codesByKey(key)` (admin search).
- **Actions** (`actions.ts`; zod, then `requireAdmin()`, then the service): `checkPhoneListAction({ offerId: uuid, numbers: string[].max(2000), each .max(40) })` (dry run), `importPhoneListAction(same)`, `cancelUnusedInBatchAction({ offerId, batch })`, **(Dec 3)** `findOfferCodesByPhoneAction({ phone: string.max(40) })` (its own limiter, 60 / hour per admin). Import and check share a limiter: **30 / hour per admin**.
- **Schema** (`commerce/schema.ts`, next migration):
  - `offer_codes.phone_key text null`: PII-derived (keyed hash of a mobile number). Comment it as such.
  - `offer_codes.phone_last4 text null`: PII (partial number). Comment it.
  - Check: both null or both set.
  - `uniqueIndex("offer_codes_offer_phone_unique").on(offerId, phoneKey).where(phone_key is not null and cancelled_at is null)`.
  - `index("offer_codes_phone_key_idx").on(phoneKey).where(phone_key is not null and used_at is null and cancelled_at is null)`.
- **Env:** `PHONE_MATCH_KEY` in `src/lib/env-schema.ts` (required in production, min 32) and `.env.example`.
- **Dependency:** `read-excel-file` (MIT, maintained; browser entry only). Add it to `docs/architecture/integrations.md` §2.3. Not `xlsx` from npm (unfixed CVEs) and not `exceljs` (last release 2024, heavy).
- **UI:**
  - `src/components/admin/phone-list-import.tsx` (client), on `/admin/coupons/offers/[id]`: a section "Add students from a list" with three steps on one card: **Choose** (file or paste) → **Check** (sheet and column selects; totals "312 rows · 298 new · 6 already have a code · 5 invalid · 3 duplicates"; the problem rows with row number, masked value and reason, and "Download problem rows" as a CSV built in the browser) → **Done** ("Batch 3: 298 codes, each locked to its number"; Download slips for batch 3; **Download number and code list** with the warning "This file has students' numbers. Share it only with the institution."; this download is available only now).
  - Offer page: each batch shows "From a list" or "Plain", and has "Cancel unused codes" (with a confirm). In the codes list, a locked code shows `••••••3210`.
  - **(Dec 3)** Offers page: a separate box "Find a student's code by mobile number" (a small client island calling the action; results as cards like the code match). The offers search placeholder stays "Institution name or a code".
  - **(Dec 3)** New offer form: number of students 0–2,000, with the hint "0 = add students from a phone list after saving".
  - Checkout (`checkout-modal.tsx`): the `code_not_yours` message, and the institution suggestion "DPS Indore offer: use DPSIND-7K2Q9X and pay ₹X" with Apply (`data-testid="offer-suggestion"`, `data-source="institution"`).
  - Tokens only. Cards and stacked rows, no wide tables, no sideways scroll at 375px.

## Rules and invariants that apply
- **No full phone numbers stored** for list codes; no numbers, names, codes or institution names in logs or analytics (D105 rule, plus numbers).
- The file and its other columns never reach the server. The server re-checks every value it receives.
- D84: the suggestion is a tap on Apply, never applied for the learner.
- Price only on the server; the browser sends kind, slug and code.
- Every admin page and action calls `requireAdmin()`; the service checks the role again.
- The number → code download is built in the browser and is never stored or sent anywhere by us.
- Card data never touches our servers; free enrolment unchanged (D105).

## Edge cases
| Case | Behaviour |
|---|---|
| Same number twice in the file | The first row gets the code; the later ones are listed as duplicates (with the siblings hint) |
| Number already has a live code in this offer (from any earlier list) | Skipped, "already has a code". A **cancelled** code doesn't block, so a re-issue works |
| A student already used a plain code of this offer, then is on a list | The import creates the code; checkout refuses it with `offer_already_used` (once per student per offer) |
| Same number on lists of two different institutions | Allowed (different offers). Checkout suggests the lowest price |
| Student logs in with a different number than the school has | `code_not_yours` with the hint; the admin can cancel and upload the right number |
| Student shares their code with a friend | Friend gets `code_not_yours`; nothing is used up |
| Logged-out visitor types a locked code | The price shows; the code is dropped after OTP if the number doesn't match (as D106) |
| Two admins upload to one offer at once | The offer row lock runs them one after the other; the second sees the first's codes as "already has a code" |
| A double tap on "Create codes" | The second call finds every number already in the offer: no duplicate batch with codes (an empty batch is never written) |
| Wrong list uploaded | "Cancel unused codes" on that batch |
| Offer ended | Upload refused until the end date is changed. Paused or scheduled: allowed |
| More than 2,000 numbers | Refused before sending: "Split the list into files of up to 2,000 numbers" |
| Would pass 10,000 codes on the offer | Refused with the existing `too_many_codes` message |
| Excel turned numbers into `9.87654E+09` | Listed as `shortened` with how to fix it |
| `.xls`, `.xlsm`, a renamed file, a 0-byte or 2 MB+ file, a password-protected file, a sheet with no number column | A clear message, and nothing is sent to the server |
| Huge or corrupt `.xlsx` (zip bomb) | Only the admin's own tab is affected; the 2 MB limit is checked before reading |
| Formula-like cells (`=HYPERLINK(…)`) in the problem-rows CSV | `csvCell` prefixes them (existing rule) |
| `PHONE_MATCH_KEY` missing in production | The app refuses to start (env schema) |
| Learner has no phone (future email login, D65) | Never matches a locked code; plain codes still work |
| **(D115)** Listed learner opens checkout, logged in | The code is applied without a tap; the price shows the offer |
| **(D115)** Listed learner removes the applied code | Stays off for this checkout; the suggestion card shows with a manual Apply |
| **(D115)** Listed student logs in through the checkout popup | Offer applied, stops on the order step with a notice; no payment starts until they tap Pay or Enrol |
| **(D115)** The bar coupon is cheaper than the institution offer | Not auto-applied; the coupon is the one suggestion (tap Apply) |

## Verification (end to end)
**Unit (vitest):**
- `src/lib/phone-list.test.ts`: every row of the cell table above (plus `+44` / `0044`); header and empty-row skipping; duplicates point to the first row; `pickPhoneColumn` by header and by most-valid column. `src/lib/csv.test.ts`: `parseCsv` with quotes, BOM, CRLF, `;` and tab.
- `src/modules/commerce/offers.test.ts`: `code_not_yours` comes right after `code_used` and before `offer_paused`; an unlocked code ignores `lockedToOther`.
- `src/modules/auth/*.test.ts`: `phoneKeys` is stable, differs from `phoneHash` (OTP throttle), and the same number in two formats gives one key.

**Integration (`offer-phone-lists.int.test.ts`, real Postgres; its own file next to `offers.int.test.ts`):**
- Dry run returns counts and makes nothing; import makes one batch with the keys and last 4 digits, and no full number appears in any `offer_codes` column.
- Re-importing the same numbers creates 0; after cancelling one code, re-importing that number creates 1.
- The owner previews, starts checkout and pays (or enrols free); another learner gets `code_not_yours` at preview (logged in), `startCheckout` and `enrolFree`.
- The suggestion: the listed learner gets `source: "institution"`; another learner gets the coupon or nothing; a used offer is not suggested; between coupon and institution, the lower total wins.
- Two concurrent imports of the same list → one set of codes. An ended offer refuses. A non-admin session is refused by every new function.
- Search by number finds the code; `cancelUnusedInBatch` leaves used codes alone.

**E2E (`tests/e2e/institution-phone-lists.spec.ts`, 375px and desktop):** an admin creates a Free offer with 0 codes, uploads an `.xlsx` (built in memory by `tests/support/xlsx.ts`, because the learner's number is random per run) (a header row, 3 valid numbers incl. the test learner's, 1 duplicate, 1 `9.87654E+09`, 1 landline), sees "3 new · 1 duplicate · 2 invalid", creates the codes, and downloads the number and code list. The test learner logs in and opens a course checkout: the institution offer is **already applied** (D115, no tap). Remove brings back the tap-to-apply card, Apply puts it back, then **Enrol for free**, and they own the course. A listed student who is logged out proves their number in the popup, lands on the order step with the "offer was applied" notice (nothing enrolled yet), then enrols. A second learner who types that code gets the "different mobile number" message. No sideways scroll.

**Commands:** `nvm use`, then `npm run db:generate && npm run db:migrate`, then `npm run lint && npm run typecheck && npm run test`, then `npx playwright test tests/e2e/institution-phone-lists.spec.ts`. `/security-review` before merge (payments change, PII).

**Analytics:** no new events. `payment_succeeded` stays as is (`gatewayResult: "free"` for a free enrolment), with no code or institution.
