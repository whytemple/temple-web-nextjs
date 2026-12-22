# Integrations and services

One place for **what we depend on**: how outside services are wrapped in code (part 1), then the services, AWS resources and npm packages themselves (part 2). For why a vendor was chosen, see [../decisions.md](../decisions.md). Keep part 2 current: add a row when a vendor, AWS resource or key package is added.

# Part 1. Wrappers


## Rules
- Modules import `@/integrations/<name>` only. **Never import a vendor SDK from a module.**
- The interface is in **our** terms, not the vendor's (e.g. our `PaymentEvent`, not Razorpay's payload).
- Each wrapper has one real adapter and one `fake` (console/in-memory, for dev and tests). An env var picks the adapter, e.g. `SMS_PROVIDER=fake|msg91`.
- The `fake` adapter is refused when `NODE_ENV=production` (a real deployment must never run on it silently). A deployed **dev** environment with no vendor keys yet may opt in with `ALLOW_FAKE_ADAPTERS=true` (D109); never set it in real production.
- Store vendor references as `provider` + `provider_ref` columns, never vendor-specific columns.
- Do not build a second real adapter until a client actually switches vendor.
- Keep vendor calls in one place. If a service is not in the table below, do not build a wrapper for it until there is a reason; a plain function in `src/integrations/` that holds all calls to that vendor is enough.
- Priority wrappers (likely to swap or risky): `sms`, `payments`, `video`. The others (`storage`, `email`, `analytics`, `queue`) stay small. No extra fakes, tests or docs for them.
- Wrappers make the **code** vendor-independent. They do not carry over client paperwork: DLT templates, payment KYC and domain verification must be redone with a new vendor.

## Layout
```
src/integrations/<name>/
  types.ts     interface + our own types
  fake.ts      dev/test adapter
  <vendor>.ts  real adapter (added with the feature that needs it)
  index.ts     picks adapter from env
```

## Wrappers
| Wrapper | Interface | Today | Swap candidates |
|---|---|---|---|
| `sms` | `sendOtp(phone, code)` | MSG91 Flow API (`msg91.ts`, built, unproven live until DLT), `fake` in dev/test | Gupshup, WhatsApp OTP |
| `payments` | server: `createOrder`, `verifyCheckout`, `parseWebhook` → `PaymentEvent`, `getStatus`, `refund`, `dashboardUrl` (admin link to a payment, D104); client (`payments/client.ts`): `openCheckout` | Razorpay (`razorpay.ts`), `fake` in dev/test | Cashfree |
| `video` | `createUpload`, `getPlayback` (signed MP4 URL), `markReady` (D95) | S3 + CloudFront, client-supplied 720p MP4, no transcoding | Mux, VdoCipher, DRM platform |
| `storage` | `uploadUrl`, `downloadUrl` (signed), `remove` | S3 | R2 |
| `email` | `send(template, to, data)`; templates are ours | SES | Mailgun, Resend |
| `analytics` | `track(event, props)`, typed event list, no PII | Mixpanel | PostHog |
| `queue` | `enqueue(job, payload)`, `register(job, handler)` | pg-boss | SQS |

## Dropped
- **`ai` (question rewording, Bedrock):** dropped by [D62](../decisions.md). The quiz uses pre-approved wording variants instead ([../requirements/assessment.md](../requirements/assessment.md)). The unused prototype wrapper `src/integrations/ai/` and the `AI_PROVIDER` env switch were removed on 2026-11-04; they stay in git history (commit `09c40fd`, tag `prototype-v0`) if AI is needed later.

## Thin facades (not full wrappers)
- **Auth:** `requireUser()`, `requireAdmin()`, `getSession()` in `modules/auth`. The rest of the app never imports Better Auth directly.
- **Errors:** `logger.error()` forwards to Sentry. PII stripping happens in `logger`, in one place.

## Not wrapped (on purpose)
- Drizzle: the module `repo.ts` files are already the boundary.
- Turnstile: the Better Auth captcha plugin switches provider by config.
- PDF: browser print, no vendor (D48).
- Excel export library, video.js player: used in one place; that component is the boundary.
- CRM webhook: an outgoing generic webhook is already provider-neutral.

## Hard rules that apply to every wrapper
- No personal data (phone, email, name, free text) in analytics events or logs.
- `payments.parseWebhook` verifies the signature, and repeated webhooks must not create duplicate orders.

# Part 2. Services, AWS and dependencies

Status values: `not started` · `in progress` · `ready` · `installed`. "Unresearched" means we have not checked current pricing or terms.

## 2.1 Third-party services
| Service | Purpose | Vendor (today) | Wrapper | Owner / account | Status | Cost model |
|---|---|---|---|---|---|---|
| SMS OTP | Login codes | MSG91 (Flow API) | `sms` | Client (DLT registration under the client's legal entity; production MSG91 account in the client's name) | adapter built and unit-tested against a dev test account (D120). Go-live waits for DLT: see the checklist below. DLT is the long pole | Per SMS |
| Payments | Hosted checkout, signed webhooks, refunds | Razorpay Standard Checkout (Cashfree as alternative) | `payments` | Client's business account | in progress: adapter + webhook built (docs/specs/payments.md), test account ready. Live mode needs business details, GST status, legal pages, the production webhook URL + secret, and auto-capture on | Per-transaction fee. Get written rates |
| Email | Receipt and callback alert | Amazon SES | `email` | AWS account. Needs the final domain | not started. Domain verification and sandbox exit | Per 1,000 emails. Verify current AWS rates |
| Analytics | Funnel events, no PII | Mixpanel, India data residency | `analytics` | Us. Request India access in week 1 | not started. **Pricing and plans unresearched** | Free tier and paid plans. Unresearched |
| Video | Upload, signed playback of client-supplied MP4 (D95, no encoding) | AWS S3 + CloudFront | `video`, `storage` | AWS account (one account, dev and prod buckets) | not started. Built against the fake adapter first | Usage based (see AWS below) |
| Job queue | Background jobs (video status, emails) | pg-boss on our Postgres | `queue` | No external account | installed | None beyond the database |
| Bot check | Stop scripted OTP abuse | Cloudflare Turnstile via the Better Auth captcha plugin | not wrapped | Cloudflare account | wired (OTP send, guest start, admin login); dev uses Cloudflare's always-pass test keys, production needs real keys | Free tier. Verify current terms |
| Error tracking | Crash and error alerts | Sentry (**assumed**; the doc only says "free-tier error tracking") | via the `logger` facade | Us | not started. Wired in week 1 | Free tier |
| Code and CI | Repo, PRs, CI workflow | GitHub, GitHub Actions (our choice; the doc only says "CI builds the image") | none | Kunj's repo (currently public) | runs on PRs into `dev` and pushes to `dev` (first run Nov 19, 2026). Actions pinned to commit SHAs (Semgrep rule). The e2e job has a Postgres service; the Vercel preview hook on the repo is a prototype leftover (fails, not ours: we deploy to AWS) | Free for public repos |

## 2.2 AWS resources
All in the Mumbai region `ap-south-1` (D53). Account owner (client's or ours with a later handover) is still open.

| Resource | Used for | Notes |
|---|---|---|
| ECS Express Mode (Fargate) | Web app and worker, same image | One or two small always-on tasks, autoscaling to a low ceiling. Load balancer is a fixed monthly cost |
| Container registry (ECR, **assumed**) | Image storage for deploys | Not named in the docs |
| RDS PostgreSQL 16 | App data and the pg-boss queue | Single zone at first, point-in-time recovery. Revisit when revenue starts |
| S3 | Lecture MP4s, lesson files, course covers (`covers/`), learner profile pictures (`avatars/<userId>/`, D118), video thumbnails (`thumbnails/<videoId>/thumb.jpg`), report files | Private, versioning on, separate dev and prod buckets. CORS allows `PUT` from the app origin only (dev: `http://localhost:3000`), exposes `ETag`. Lifecycle rule: noncurrent versions deleted after 7 days, incomplete multipart uploads after 1 day. Dev bucket: `cdl-courses-dev` (Mumbai). No Glacier rule: the uploaded MP4 is the delivery file (D95 replaces D59) |
| ~~MediaConvert~~ | ~~Video encoding~~ | **Not used (D95).** No encoding step in the MVP |
| CloudFront | Cached public pages, signed expiring MP4 URLs | Origin access control to the private bucket, key pair for signing. Base URL is an env var until the final domain. Video delivery is the cost that grows with usage. **Dev status (2026-11-27):** public key and key group created; the distribution is blocked until AWS verifies the account ("Your account must be verified before you can add new CloudFront resources", support case needed). Until then dev plays through S3 presigned links (CDN env vars unset). Production requires CloudFront (env check) |
| SES | Two transactional emails | Domain verification (DKIM/SPF) and sandbox exit needed |
| Secrets Manager (**assumed** name) | Per-environment keys | The doc says "managed secrets store". Separate keys for dev and production |
| CloudWatch Logs (**assumed**) and Budgets | Logs kept 14 to 30 days, no personal data. Budget alerts at 50%, 80%, 100% | The doc names the retention and alert levels, not the products |
| IAM (**assumed**) | Roles for the app, worker and CI | Not mentioned in the docs |

Cost reference (US East examples from the architecture doc, India rates differ): CloudFront about $0.085 per GB, S3 about $0.023 per GB. MediaConvert cost no longer applies (D95). Planning size: about 25 GB of 720p MP4 (4 courses x 10 lectures x 40 min). See [../requirements/architecture.md](../requirements/architecture.md#cost-drivers-and-capacity).

> **Caution (CDN swap):** Cloudflare's terms do not allow video hosted outside Cloudflare (for example in S3) to be served through its Free, Pro or Business CDN, so putting Cloudflare in front of S3 risks a terms violation. If we ever switch to Cloudflare, move the video storage to R2 as well; Cloudflare's CDN may then serve it, and R2 has no egress fee. Re-check the current terms before deciding.

## 2.3 npm dependencies (from `package.json`)

### Runtime (shipped)
| Package | Why we have it |
|---|---|
| `next` 16.4.6, `react` 19.3.0, `react-dom` 19.3.0 | The app: server-rendered pages, server actions and route handlers. Next 16 has breaking changes (read its docs) |
| `drizzle-orm`, `pg` | Typed database access to Postgres |
| `pg-boss` | Job queue on Postgres (worker) |
| `zod` | Validates env config and request input |
| `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/cloudfront-signer` | Video adapter (`integrations/video/s3.ts`): presigned upload and playback links, file checks, delete; CloudFront signed links. Also in the Dockerfile worker deps (the purge job calls the adapter) |
| `better-auth` | Phone-OTP login, sessions, roles, admin email + password, captcha plugin (Turnstile). Only `modules/auth` imports it |
| `razorpay` | Official Razorpay SDK (orders, order status, refunds). Only `integrations/payments/razorpay.ts` imports it; signatures are checked with Node crypto, not the SDK |
| `motion`, `lucide-react` | Animations and icons used by the prototype UI |
| `qrcode` | QR codes on the printable institution slips (D105). Server only, through `src/lib/qr.ts`, which draws its module matrix as SVG (no generated markup injected). Not a vendor, so no wrapper |
| `read-excel-file` (9.3.15, exact) | Reads an institution's `.xlsx` phone list in the **admin's browser** (D107): the file never reaches the server. Browser entry only (`read-excel-file/browser`, which parses in a Web Worker), loaded with a dynamic `import()` on the offer page only; the 2 MB limit is checked before reading. MIT, maintained, no network access. Chosen over `xlsx` from npm (unfixed CVEs) and `exceljs` (last release 2024, heavy). Not a vendor, so no wrapper |
| `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` | Drag and drop of lessons on the admin course page (`components/admin/lesson-rail.tsx`): mouse, touch on a handle, and keyboard. Maintenance check 2026-12-01: about 40 million downloads a week, accepts React 19; last release December 2024 (stable, not abandoned; its successor `@dnd-kit/react` is still 0.x). Re-check at each upgrade |

### Dev only
| Package | Why |
|---|---|
| `typescript`, `@types/*` | Types |
| `tailwindcss`, `@tailwindcss/turbopack` | Styling and the Turbopack plugin |
| `eslint`, `eslint-config-next` | Lint. `npm audit` flags a dev-only chain here (`braces`); not shipped |
| `prettier`, `prettier-plugin-tailwindcss` | Formatting and class sorting |
| `vitest` | Unit tests |
| `@playwright/test` | Browser tests at phone and desktop size |
| `drizzle-kit` | Generates migrations and runs Drizzle Studio |
| `tsx`, `esbuild` | Run the worker and scripts in dev; bundle them for the image |
| `fflate` (0.8.3, exact) | Zips the small `.xlsx` the D107 e2e test builds in memory (`tests/support/xlsx.ts`). Already a dependency of `read-excel-file` |

### Planned (not installed yet)
Added with the feature that needs them: the SES client (the S3 and CloudFront clients are installed, see above), `mixpanel`, the Sentry SDK, a video player (plain `<video>` is enough for MP4; `video.js` only if we need its controls), an Excel export library (to choose). The Turnstile browser script is loaded from Cloudflare at runtime (`components/auth/use-turnstile.ts`), not installed.

### Gotcha: worker dependencies
The Docker image installs the worker's runtime packages separately (`pg`, `pg-boss`, `zod`, `drizzle-orm`, pinned to the lockfile versions). If worker or migrate code starts importing another package, add it to the list in the `Dockerfile`.

## 2.4 Assumed, not recorded
Sentry, ECR, Secrets Manager, CloudWatch, IAM and GitHub Actions are assumed: the docs describe the need but not the product. Confirm or change them, then record the choice in [../decisions.md](../decisions.md). Tracked in [../open-questions.md](../open-questions.md), together with the client-dependent items that can block go-live (DLT registration, payment account, domain, Mixpanel India access, AWS account owner). Current vendor pricing and free-tier limits are not verified here.

### MSG91 go-live checklist (D120)
1. Client, on the DLT portal: entity approved, a 6-letter header, MSG91 added as telemarketer (Walkover Web Solutions, TM ID 1302157225275643280), OTP content template approved (service implicit) with one `{#var#}` for the code.
2. Production MSG91 account (client's name): KYC done (leaves "demo", where the SMS text is replaced), credits added.
3. MSG91 panel: SMS > Sender ID (India, header + entity/PE id; allow about 24 h to sync), then SMS > Templates > Create (DLT template id, sender, text exactly as approved with `##otp##` in place of `{#var#}`), wait for "Verified by DLT", Mark default, run Test DLT.
4. New authkey with **IP Security on** and the production server's outbound IPs whitelisted (blocked calls get error 418).
5. Set `SMS_PROVIDER=msg91`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (and `MSG91_OTP_VAR` if the variable is not `otp`). Remove `REVIEWER_PHONE` / `REVIEWER_OTP` (D119).
6. Not built yet: delivery-report webhook (MSG91 "Webhook (New)", event "On Report Received"). Until then a send that MSG91 accepts but the operator drops is invisible to us.
