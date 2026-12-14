# Spec: Legal pages (Terms + About, Refund + Delivery, Privacy)

- **Status:** implemented 2026-12-14 on `feat/legal-pages` (uncommitted); decision D114. Copy not reviewed by a lawyer. Where the code differs from the draft copy below, the code wins: vendors, retention and reply times are written generically until the client confirms them.
- **Owner:** Tanu
- **Related decisions:** D79 (no minor flow in the MVP), D96 (watermark notice), D103 (entitlements), D104/D107 (institution phone lists), D112/D113 (Help page and support contact). Open questions: "Privacy, terms and refund pages", "Final prices, bundles, refund policy", "watermark wording", "account deletion vs orders".

## Goal
Three public pages that Razorpay checks before activating live payments, and that tell learners their rights. After this ships, the footer links to all three, Razorpay's website-details form gets three URLs, and every "contact us" reference points to the existing `/help` page.

## Decisions taken (2026-12-14)
| # | Decision |
|---|----------|
| L1 | **3 pages.** `/terms` (About Us section first, then Terms), `/refund-policy` (Refund + Delivery), `/privacy`. Razorpay's About Us link = `/terms#about`. No separate Contact page: every contact mention links to `/help` (D113). |
| L2 | **Refund:** full refund within 7 days of purchase if the learner has watched under 20% of the course. Refund goes to the original payment method; bank credit in 5-7 working days. |
| L3 | **Minors:** not handled in these pages for now (D79: fixed set of students, no minor flow). The pages carry no age clause and no parental-consent text. Phase 2 adds both (see "Phase 2 hooks"). |
| L4 | **Business details are placeholders** (table below), filled once by the client. |

## Placeholders to fill (one list, used by all three pages)
| Token | Meaning |
|-------|---------|
| `[Legal Entity Name]` | Registered name of the company that runs TEMPLE |
| `[Registered Address]` | Full registered office address |
| `[Support Email]` | The email shown on `/help` (single source: `support_contact`, D113) |
| `[Support Phone]` | Same, from `/help` |
| `[Support Hours]` | Same, from `/help` |
| `[Grievance Officer Name]`, `[Grievance Officer Email]` | Required by the E-Commerce Rules 2020; acknowledges within 48 hours, resolves within 1 month |
| `[City]` | City whose courts have jurisdiction |
| `[Effective Date]` | Date the pages go live |
| `[GST Status]` | "Prices include GST" or "GST not applicable": client to confirm |

**Rule:** the product name is never typed in the pages: read `brand.name` (TEMPLE). Support details are read from the same place `/help` reads them, not retyped.

## Scope
- Three server-rendered static pages under `src/app/(public)/`, using the existing site layout and design tokens (check 375px).
- Footer: add Terms, Refund Policy, Privacy links (replaces the comment in `src/components/site/footer.tsx`).
- Login screen: one line "By continuing you agree to the Terms and Privacy Policy" linking to both.
- Checkout (course page, before Pay): one line linking Refund Policy.
- Copy lives in `src/content/legal/*.ts` or MDX so a lawyer's edit is one file, with a visible "Last updated" date.

## Out of scope
- Age gate, parental consent text, children's-data rules (Phase 2).
- Cookie banner (we set only essential cookies: session and bot check; revisit when analytics cookies are added).
- Shipping policy for physical goods (none sold). The Refund page's Delivery section covers it, because Razorpay lists a shipping policy.
- Lawyer review: **required before launch**; this spec is a template, not legal advice.

## Page 1: `/terms` (About Us + Terms & Conditions)

### Section A: About Us (`#about`)
> **About TEMPLE**
> TEMPLE (Training for Employability, Management, Personality and Leadership Enrichment) helps students discover their strengths and build career skills.
>
> **What we do**
> - A free career chat with Mira, our guide, takes about 5 to 7 minutes and ends in a personal report on your strengths and interests.
> - Self-paced video courses help you grow leadership, communication and career skills. The first lesson of each course is free to try.
> - You can learn on your phone or computer, at your own speed, and pick up where you left off.
>
> **Who runs TEMPLE**
> TEMPLE is operated by [Legal Entity Name], [Registered Address].
>
> **Contact us**
> For help, questions or complaints, visit our [Help & FAQ](/help) page. Our team replies [within one working day: confirm]. Grievances can also go to our Grievance Officer (see Section 14 of the Terms).

Do not add claims about placements, ranks, number of learners or outcomes. The CCPA coaching-sector advertising guidelines (Nov 2024) bar false claims on selection rates, rankings, fees and refunds.

### Section B: Terms & Conditions
Heading: "Terms and Conditions". Line under it: "Last updated: [Effective Date]".

1. **Agreement.** These Terms govern your use of the TEMPLE website and services run by [Legal Entity Name] ("we", "us"). By logging in or buying a course you agree to these Terms and to our [Privacy Policy](/privacy) and [Refund & Delivery Policy](/refund-policy). If you do not agree, please do not use TEMPLE.
2. **Your account.** You log in with your mobile number and a one-time password (OTP). Give us a number you own. You are responsible for what happens under your account and for keeping your phone and OTPs private. Tell us through [Help](/help) if you think someone else is using your account. We may limit or suspend accounts for abuse, such as repeated OTP requests.
3. **What TEMPLE offers.**
   - *Career chat and report:* free. The report is a guide built from your answers to well-known personality and interest questionnaires. It is **not** a test result, a diagnosis, or professional counselling, and it does not guarantee any career, admission or job outcome.
   - *Courses:* paid, self-paced video lessons with files and quizzes where offered. The first lesson of a course is free.
   - *Free career call:* a short call request for guidance. Calls are guidance only.
4. **Prices and payment.** Prices are in Indian Rupees (INR). [GST Status]. The price shown at checkout, after any coupon, is the final price. Payments are processed by Razorpay (UPI, cards, net banking and wallets as Razorpay offers). We do not see or store your card or bank details. Coupons: one code per order, no stacking; a code may have an end date, a use limit, or be limited to certain courses or to one use per person; we may switch off a code at any time.
5. **Access to courses.** After a successful payment you get access to the course (and lessons we add to it later) for your own personal learning, on your account, with no end date, for as long as TEMPLE offers the course and your account is active. If a course is ever withdrawn, we will give [notice period: confirm] and a refund or equivalent for paid, unused access [client to confirm]. A full refund ends your access to that course. Delivery details are in the [Refund & Delivery Policy](/refund-policy).
6. **Your licence and what you must not do.** We give you a personal, non-exclusive, non-transferable licence to watch the courses you have bought. You must not: share your login or let others use your access; download, copy, record, screen-capture, re-upload, sell or share videos, files or quizzes; use bots or scrapers; try to get around payment or access checks; or use TEMPLE for anything unlawful. **Lessons are watermarked with your learner ID** so we can trace leaks [wording to be confirmed with the client's lawyer, see open question on the watermark notice]. We may suspend access, without refund, for a serious or repeated breach.
7. **Intellectual property.** All course videos, text, report content, designs, logos and the TEMPLE name belong to [Legal Entity Name] or its licensors. Nothing in these Terms transfers any ownership to you.
8. **Your content.** Anything you type to us (for example your name, or a message to support) you give us the right to use only to run and improve the service, as described in the Privacy Policy. Do not share anything unlawful or abusive.
9. **Sensitive messages.** TEMPLE is not an emergency or mental-health service. If you tell Mira something that suggests you may harm yourself, Mira shows a helpline link and stops the chat. If you are in danger, please contact [Helpline: confirm wording and number with the client] or local emergency services.
10. **Service availability.** We try to keep TEMPLE running, but it may be unavailable for maintenance, upgrades or reasons outside our control (including internet, payment or hosting providers). We may update, add or retire features and courses.
11. **Disclaimers.** TEMPLE is provided "as is". Courses and reports are for learning and guidance. We do not guarantee marks, ranks, admissions, jobs, income or any other result.
12. **Limit of liability.** To the extent the law allows, our total liability to you for any claim about TEMPLE is limited to the amount you paid us for the course the claim is about. We are not liable for indirect or consequential loss. Nothing here limits rights you have under the Consumer Protection Act, 2019 that cannot be limited.
13. **Changes.** We may update these Terms. The "Last updated" date shows the latest version. If a change is material we will show a notice on the site. Using TEMPLE after a change means you accept it.
14. **Complaints and Grievance Officer.** Please first write to us through [Help](/help). If it is not solved, contact our Grievance Officer: [Grievance Officer Name], [Grievance Officer Email], [Registered Address]. We acknowledge a complaint within 48 hours and aim to resolve it within one month.
15. **Governing law and disputes.** Indian law governs these Terms. Courts at [City], India have jurisdiction, without taking away any right you have to approach a consumer commission.
16. **General.** If part of these Terms is found unenforceable, the rest stays in force. These Terms and the two linked policies are the whole agreement between you and us on TEMPLE.

## Page 2: `/refund-policy` (Refund, Cancellation and Delivery)
Heading: "Refund, Cancellation and Delivery Policy". Line: "Last updated: [Effective Date]". Show the 7-day rule in a highlighted box at the top.

> **In short:** if you change your mind within **7 days** of buying a course and you have watched **less than 20%** of it, you get a **full refund** to the same payment method.

1. **What is covered.** This policy covers paid courses and course bundles bought on TEMPLE. The career chat, report, first lesson and career call are free, so nothing to refund.
2. **Try before you buy.** The first lesson of every course is free. Please watch it and read the course page before paying.
3. **When you get a refund.**
   - **Change of mind:** request within **7 days** of the payment date, and you have watched **under 20%** of the course's video lessons (as shown by the progress we record on your account). You get the full amount you paid, after any coupon.
   - **Paid twice or charged by mistake:** the extra payment is refunded in full, at any time you tell us.
   - **Paid but no access:** if you were charged and the course did not unlock, we first fix access. If we cannot within [3 working days: confirm], you get a full refund.
   - **Course not as described or unplayable** because of a fault on our side that we cannot fix: full refund within the 7 days, whatever you have watched.
4. **When we do not refund.** A request made after 7 days; after you have watched 20% or more of the course (except the cases in point 3); where we find sharing, downloading or copying of content (Terms section 6); a bundle partly used: the refund is for the whole bundle only if the 20% test is met across it [confirm with the client]. Coupon discounts are not refunded as cash: you get back only what you paid.
5. **How to ask.** Open [Help](/help) and use the contact details there. Send the phone number on your account, the course name and the payment reference from your receipt. We reply within [2 working days: confirm].
6. **How the refund is paid.** We approve and start the refund within **5 working days** of your request. It goes back to the **original payment method** (card, UPI, net banking or wallet) and reaches you in **5 to 7 working days** after that, depending on your bank. We cannot refund to a different account or method.
7. **What happens to your access.** On a full refund your access to that course ends. A video you already opened may keep playing for a short while (up to 2 hours) before it stops. Free content stays available.
8. **Cancellation.** TEMPLE sells one-time purchases, not subscriptions, so there is nothing to cancel and nothing renews. You are charged only when you complete payment.
9. **Failed payments.** If money left your account but the payment failed, the bank or Razorpay normally reverses it automatically within 5 to 7 working days. If it does not, contact us through [Help](/help) with the transaction reference.
10. **Delivery of digital courses.** TEMPLE sells only digital content: **nothing is shipped**. After a successful payment, access is **instant**: the course unlocks in My Learning on your account within minutes, and a receipt is sent to your email if you have added one. If a course has not unlocked within 30 minutes, check My Learning once after logging in again, then write to us via [Help](/help).
11. **Delivery times and place.** Delivery is online, anywhere in India (and wherever the payment method works), with no delivery charge. A stable internet connection is needed to watch.
12. **Contact.** For anything in this policy: [Help](/help). Escalations: Grievance Officer in the [Terms](/terms), section 14.

## Page 3: `/privacy` (Privacy Policy)
Heading: "Privacy Policy". Line: "Last updated: [Effective Date]". Written to the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025, and the IT Act, 2000.

1. **Who we are.** [Legal Entity Name], [Registered Address] runs TEMPLE and decides how your personal data is used (the "Data Fiduciary"). Questions and requests: [Help](/help) or the Grievance Officer in section 12.
2. **What we collect.**
   | Data | When | Why |
   |------|------|-----|
   | Mobile number | Login (OTP) | Create and secure your account, send OTPs |
   | Name | Chat and profile | Address you, show on your account |
   | Email (optional) | Profile or checkout | Send receipts and important notices |
   | Chat answers (tap-based: personality, interests, basic details such as age and what you study or work in) and your report | Mira chat | Build your report. We do not store free-typed chat text [confirm still true at launch] |
   | Course progress and quiz results | Learning | Show progress, resume, apply the refund rule |
   | Order details: course, amount, coupon, payment reference, status | Purchase | Give access, refunds, accounting and tax records. We never store card numbers, UPI IDs or bank details: Razorpay handles them |
   | Callback request and consent | Free career call | Let the team call you back |
   | Device and technical data: IP address, browser, pages visited, errors | Using the site | Security, abuse prevention, fix bugs, understand where people drop off |
3. **Why we use it (legal basis).** Mostly your consent (given when you log in, take the chat, request a call or pay) and, for some uses, purposes the law permits without consent such as keeping tax and accounting records or preventing fraud. You can withdraw consent at any time (section 9).
4. **What we do not do.** We do not sell your personal data. We do not put personal data (phone, name, email, free text) in analytics events or logs. Your report is shown only to you. The report is not shared with your school or parent unless you share it yourself.
5. **Who we share it with (processors).** Only what is needed, under contract:
   - **Razorpay**: payments.
   - **SMS provider** [MSG91, confirm]: delivers OTPs.
   - **Amazon Web Services** (hosting in India: database, storage, video delivery, email): stores and serves the service and sends receipts.
   - **Analytics** [Mixpanel, confirm; no personal data] and **error tracking** [Sentry, confirm]: how the site is used and what breaks.
   - **Cloudflare Turnstile**: stops bots at login.
   - Authorities, when the law requires; and a buyer of the business, with the same privacy promises.
6. **Institution offers.** If your school or institution gives us a list of students' mobile numbers to offer you a discount, we keep **only a one-way hashed (scrambled) copy and the last 4 digits**, never the full number, to match you when you log in. The institution is responsible for having the consent of those on the list (or of parents for minors).
7. **Cookies.** We use only essential cookies and similar storage: to keep you logged in and to run the bot check. Where we add analytics cookies later, we will ask first.
8. **How long we keep it.** Account and learning data while your account is active. Order records for as long as tax and accounting law require [confirm: 8 years commonly used]. Callback requests [confirm period]. Technical logs for [90 days: confirm]. After that we delete or anonymise.
9. **Your rights under the DPDP Act.** You can: ask what data we hold and how it is used; ask us to correct or complete it; ask us to erase it; withdraw consent; nominate someone to act for you if you die or cannot act; and complain to us and then to the Data Protection Board of India. Ask through [Help](/help). We reply within [30 days: confirm]. **Note:** order and payment records are a financial record: when you ask us to delete your account we **anonymise** them (remove who you are) instead of deleting them, and end your course access.
10. **Security.** Data travels over HTTPS, is stored in access-controlled cloud systems in India, video links are signed and short-lived, and staff access is limited and logged. No system is perfectly safe. If a breach affects you we will tell you and the Data Protection Board as the law requires.
11. **Third-party sites.** Links to other sites (for example a helpline) are not covered by this policy.
12. **Grievance Officer.** [Grievance Officer Name], [Grievance Officer Email], [Registered Address]. Acknowledged within 48 hours, resolved within one month.
13. **Changes.** We will update this page and its date when practices change, and tell you on the site if the change is material.

## Phase 2 hooks (not now)
- Minors: add an age clause to Terms, a parental-consent section to Privacy (verifiable parental consent, no tracking or targeted ads for children; DPDP Rules, Rule 10, expected in force around 13 May 2027, verify against the Gazette), and a parent-approved purchase line in Refund.
- Account deletion flow in the app (the Privacy text already promises anonymisation).
- Cookie banner when analytics cookies arrive.
- Hindi versions.

## Rules and invariants that apply
- Brand name from `src/config/brand.ts`. Support details from the Help content (`support_contact`), never retyped.
- No PII in analytics: track only `legal_page_viewed { page }`.
- The legal copy must match behaviour: refund rule here = what admins do in Razorpay, a full refund revokes access (D96/D103), partial refund keeps access.
- Do not claim anything the code does not do (retention periods, deletion flow, "no chat text stored"): the `[confirm]` marks are to be checked against code before launch.

## Edge cases
- Placeholders left in a published page: add a unit test that fails if a legal content file contains `[` followed by a capital letter (an unfilled token) when `NODE_ENV=production`.
- Pages are public: no login, no admin gate, indexable, no `noindex`.
- Footer and login links work at 375px and keep a 44px tap size.

## Verification (end to end)
- Unit: placeholder guard above; each page exports a `lastUpdated` date.
- Playwright at 375px and desktop: `/terms`, `/refund-policy`, `/privacy` load without login; footer links reach each; `/terms#about` scrolls to About; the "Help" links go to `/help`; login shows the agree line; course page shows the refund link.
- Razorpay: paste the three URLs into Dashboard > Account Settings > Business Website Details and check the instant validation passes.
- Commands: `npm run lint && npm run typecheck && npm run test`.
- Sign-off: client fills the placeholder table; a lawyer reads the three pages.

## Sources used for the content
- Razorpay: required pages (About, Contact, Pricing, Terms, Privacy, Refund; shipping in one version) and refund timelines: razorpay.com/docs/payments/dashboard/account-settings/business-website-details, razorpay.com/docs/payments/refunds.
- Consumer Protection (E-Commerce) Rules, 2020: grievance officer, seller and refund disclosures (GSR 462(E), 23 Jul 2020).
- MoE Guidelines for Regulation of Coaching Centres (Jan 2024) and CCPA Guidelines for Prevention of Misleading Advertisement in Coaching Sector (13 Nov 2024): published fee and refund policy, no false claims. Advisory and aimed at physical centres.
- DPDP Act 2023 and DPDP Rules 2025 (notified 13 Nov 2025; child-data duties about 18 months later).
