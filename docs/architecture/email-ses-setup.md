# Email with Amazon SES: setup

How to turn on real email (D55). The code is done: `src/integrations/email/` (`ses.ts` sends, `templates.ts` holds the words). This page is the AWS side. Region: **Mumbai, `ap-south-1`** (D53), the same as `AWS_REGION`.

What we send (Phase 1): the **purchase receipt** to the learner, and the **callback alert** to the team. Both are sent by the **worker** (`npm run worker`), not by the web app. With the worker stopped, they wait in the queue.

## Words you will see
- **Identity**: an address (`no-reply@example.com`) or a whole domain (`example.com`) that SES has checked you own. You can only send **from** an identity.
- **Sandbox**: every new SES account starts here. You can send only **to** verified identities, at most 200 emails a day and 1 a second. It is set per account **and per region**.
- **Production access**: you ask AWS to take the account out of the sandbox. AWS answers within 96 hours.
- **DKIM, SPF, DMARC**: DNS records that prove to Gmail and others that SES may send for your domain. Without them mail lands in spam.

## Part A. Dev (now, no domain needed)
1. **Open SES.** AWS console, region **Asia Pacific (Mumbai)** at the top right, then search "Amazon Simple Email Service".
2. **Verify the sender address.** Configuration → **Identities** → **Create identity** → **Email address**, type the address you will send from, **Create identity**. Click the link in the email AWS sends you. The status turns **Verified**.
3. **Verify the receivers too.** In the sandbox, the TO address must also be a verified identity. Repeat step 2 for your test inbox and for the `CALLBACK_ALERT_EMAIL` inbox (one address can be both sender and receiver).
4. **Allow the app's AWS user to send.** IAM → **Users** → the user whose keys are in your `.env` (the same one S3 uses) → **Add permissions** → **Create inline policy** → **JSON**:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "ses:SendEmail",
         "Resource": "arn:aws:ses:ap-south-1:<your-account-id>:identity/*"
       }
     ]
   }
   ```
   Name it `ses-send-email`. The account id is the 12 digits in the top-right menu of the console.
5. **Set `.env`** (yours, never committed):
   ```
   EMAIL_PROVIDER=ses
   EMAIL_FROM=<the address from step 2>
   CALLBACK_ALERT_EMAIL=<a verified address>
   ```
   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_REGION=ap-south-1` are the ones S3 already uses. `EMAIL_REPLY_TO` is optional.
6. **Send a test.** `npm run email:test -- you@example.com` sends one sample receipt and one sample callback alert (made-up data). Check the inbox and the spam folder.
7. **Try the real flows.** Run `npm run dev` **and** `npm run worker`. Ask for a callback (team alert), or buy a course with the test payment (receipt to the learner's email from checkout).

Dev note: sending "from" a Gmail or company address through SES works for testing, but that domain does not list SES as an allowed sender, so mail may go to spam (or be refused if the domain has a strict DMARC policy). Part B fixes this for real.

### When it fails
The worker logs only the error name (never the address).

| Error name | Meaning | Fix |
|---|---|---|
| `MessageRejected` | The sender, or (in the sandbox) the receiver, is not verified | Verify it (step 2 or 3); check it says **Verified**, in **Mumbai** |
| `AccessDeniedException` | The AWS user may not send | Step 4; check the account id and region in the policy |
| `CredentialsProviderError` | No AWS keys found | Put the keys in `.env`, restart the worker |
| `Invalid environment ... EMAIL_FROM` at start-up | `EMAIL_PROVIDER=ses` without a sender | Set `EMAIL_FROM` |
| Nothing arrives, no error | The worker is not running | `npm run worker` |

## Part B. Production (needs the final domain, open-questions)
1. **Verify the domain**, not an address: Identities → Create identity → **Domain**, with **Easy DKIM** (RSA 2048). Add the **3 CNAME records** it shows to the domain's DNS. Wait for **Verified**.
2. **Custom MAIL FROM domain** (SPF alignment): on the domain identity, set a subdomain such as `mail.<domain>`, and add the **MX** and **TXT (SPF)** records SES shows.
3. **DMARC**: add a TXT record at `_dmarc.<domain>`, starting with `v=DMARC1; p=none; rua=mailto:<an inbox you read>`. Tighten `p=` later once reports look clean.
4. **Bounces and complaints**: in SES → **Suppression list**, make sure the account-level list is on for bounces and complaints (SES then stops mailing an address that bounced).
5. **Request production access**: SES → **Get set up** → **Request production access**. Mail type **Transactional**. Describe: "Two transactional emails: a purchase receipt to the buyer, and an internal alert to our team for a callback request. No marketing. Bounces and complaints use the account-level suppression list." Give the website URL.
6. **Worker permission**: the ECS **task role** of the worker gets the same `ses:SendEmail` policy as step A4 (no keys on ECS).
7. **Environment** (per deployment, in the secrets store): `EMAIL_PROVIDER=ses`, `EMAIL_FROM=no-reply@<domain>`, `EMAIL_REPLY_TO=<support inbox>`, `CALLBACK_ALERT_EMAIL=<team inbox>`. Remove `ALLOW_FAKE_ADAPTERS` once every adapter is real.

Sources: [SES sandbox and production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), [SES identity and access management](https://docs.aws.amazon.com/ses/latest/dg/control-user-access.html).
