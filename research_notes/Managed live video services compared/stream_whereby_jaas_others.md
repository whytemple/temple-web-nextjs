# Stream Video, Whereby Embedded, 8x8 JaaS and Digital Samba Embedded (plus other managed video APIs), as of 17 Dec 2026

Usage priced everywhere (from the brief): 1 host + N viewers, 60 min, 4.33 sessions/month (52/year). Participant-minutes per month = (N+1) x 259.8, rounded: **100 viewers = 26,200; 300 = 78,200; 500 = 130,200; 1,000 = 260,100**. Recording = 260 call-minutes/month. Yearly = monthly x 12. USD to INR at ₹88. Digital Samba bills in EUR; converted at an assumed **₹100 per €** (the market was about ₹99.6–101.4 in Dec 2026, per [XE](https://www.xe.com/currencycharts/?from=EUR&to=INR) and [exchange-rates.org](https://www.exchange-rates.org/Rate/EUR/INR); the search tool's summary gave these figures and I did not confirm them on the pages). GST excluded.

## Q1. Current price list and worked cost at 100 / 300 / 500 / 1,000 viewers

### Takeaway
At 100 viewers, **Stream is probably ₹0** because usage stays inside its $100 free monthly credit. **JaaS costs about ₹9k/month** if the same learners come back each week, **Whereby about ₹10k/month**, and **Digital Samba about ₹38k/month** (it needs a 200-seat plan on a 12-month contract). When viewers grow, Stream and JaaS stay cheapest. Whereby cannot hold 1,000 people in one room. JaaS stops at 500 per meeting. Digital Samba gets expensive fast, because its plans cap how many people can be in one session.

### Cited Findings
**Stream Video (getstream.io)**
- Plans: Build (free, $100 credit, community support); Pay-As-You-Go (no base fee, ticket support with an average 30-minute response); Enterprise ("Starting at 1M Participant Minutes", 99.999% SLA, 24/7 support, contact sales). "The first $100 of usage each month is free on all tiers." The page carries no date. — [Stream pricing](https://getstream.io/video/pricing/)
- Video-call rates per 1,000 participant-minutes: audio $0.30, SD 480p $0.75, HD 720p $1.50, Full HD 1080p $3.00, 2K $6.00, 4K $12.00. — [Stream pricing guide (docs)](https://getstream.io/video/docs/javascript/pricing-guide/); the same figures appear in [Stream blog, Apr 2026](https://getstream.io/blog/webrtc-companies/) and in a third-party [GitHub issue that checked the pricing page on 14 Aug 2026](https://github.com/Practitionist/familiarise_web/issues/1160)
- Live streaming: $0.12 per 1,000 participant-minutes, shown under an "Audio" label. The pricing page gives **no SD/HD/Full HD live-streaming viewer rate**. — [Stream pricing](https://getstream.io/video/pricing/). A Stream blog post gives 2K live streaming at $4.00 per 1,000 participant-minutes, "priced at the viewer's resolution tier". — [Stream build-vs-buy blog, 12 Mar 2026](https://getstream.io/blog/build-vs-buy-video/)
- People who do not publish audio or video in a call are "metered as Livestream viewers", and the guide says Livestream pricing "is cheaper than Audio & Video Calling pricing". — [Stream pricing guide](https://getstream.io/video/docs/javascript/pricing-guide/)
- **How the tier is chosen:** by what each user *receives*, with the pixels of all video tracks received at once added together. ≤921,600 px is HD; ≤2,073,600 px is Full HD; ≤3,686,400 px is 2K. "Screenshares count as an additional stream." — [Stream pricing guide](https://getstream.io/video/docs/javascript/pricing-guide/). Pricing FAQ: "The quality is priced at the highest quality level the user is publishing or receiving." — [Stream pricing](https://getstream.io/video/pricing/)
- Recording, per 1,000 *call* minutes (not per participant): audio $1.50, SD $3.00, HD $6.00, Full HD $12.00. HLS add-on: SD $0.96 and HD $1.20 per 1,000 participant-minutes. RTMP in or out: $15 per 1,000 call minutes. Transcription: $8 per 1,000 call minutes. — [Stream pricing](https://getstream.io/video/pricing/)

**Whereby Embedded**
- Explore: free, 2,000 participant-minutes/month, **30-minute limit per meeting**, no extra minutes. Build: **$10.99/month**, 2,000 participant-minutes included, **$0.0042 per extra participant-minute**, custom branding. Enterprise: custom. Prices in USD, excluding VAT; availability 99.9%. Page dated 11 Dec 2026. — [Whereby Embedded pricing](https://whereby.com/information/embedded/pricing)
- Cloud recording $0.01/min. Live streaming $0.01/min. Recording transcription $0.024/min. Storage: 30 GB-days/month included, then $0.0015 per GB-day. Live captions from $0.0065 per unmuted participant-minute; from **11 Jan 2027** this changes to per spoken minute ($0.008 primary languages, $0.012 secondary). — [Whereby Embedded pricing](https://whereby.com/information/embedded/pricing)
- No minimum commitment is stated. — [Whereby Embedded pricing](https://whereby.com/information/embedded/pricing)

**8x8 Jitsi as a Service (JaaS)**
- Priced by **monthly active users (MAU)**, not minutes. Developer: 25 MAU, free. Basic: 300 MAU, **$99/month**. Standard: 1,500 MAU, $499. Business: 3,000 MAU, $999. Enterprise: 5,000+ MAU, contact sales. Overage **$0.99 per extra MAU**. Recording $0.01/min; RTMP streaming $0.01/min; transcription $0.06/min. — [8x8 JaaS pricing](https://cpaas.8x8.com/en/pricing/jitsi-as-a-service-pricing/) (the page shows only "© 2026"; the jaas.8x8.vc pricing page did not render for me)
- How an MAU is counted: per **device**. "Each MAU represents a participant who has attended at least one meeting" with another participant in the billing cycle; JaaS "installs an identifier on the local storage of a user's meeting device". — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq). Contract wording: "a 'user' here is a unique endpoint, e.g., a browser, smartphone, tablet"; unused MAUs do not roll over. — [8x8 CPaaS Product Schedules, 1 Apr 2024 (older than 2025)](https://assets.contentstack.io/v3/assets/blte621f0a2bd0e9f69/blt18c5ffcdbe96327d/6607d61b407aec27d56c49fd/8x8_CPaaS_Product_Schedules_(2024-04-01)_FINAL.pdf)

**Digital Samba Embedded** (EUR, billed monthly; the page carries no effective date)
- Start: €0, 10,000 participant-minutes, **max 100 per session**, recording limited to 60 min/month and 15 min/session, 1-month term.
- Create: €99/month, 25,000 minutes, overage €0.0040, recording €0.0130/min, storage €0.0030/min, **max 100 per session**.
- Launch: €372/month, 100,000 minutes, overage €0.0037, recording €0.0121/min, storage €0.0028/min, **max 200 per session**.
- Grow: €1,700/month, 500,000 minutes, overage €0.0034, recording €0.0111/min, storage €0.0026/min, **max 500 per session**.
- Scale: €3,000/month, 1,000,000 minutes, overage €0.0030, recording €0.0098/min, storage €0.0023/min, max 2,000 per session.
- Higher plans: Thrive €14,000 and Expand €26,000.
- **All paid plans have a 12-month term that renews automatically, with 30 days' notice.** Base fee is billed in advance; usage is billed the next month. "Hosted in European Union". — [Digital Samba pricing table](https://www.digitalsamba.com/pricing-digital-samba-embedded)
- The headline page says "from €0.0026 per participant minute, depending on your volume" (that is the Expand overage rate). — [Digital Samba pricing](https://www.digitalsamba.com/pricing)
- How I read that table: it is a long page, and I matched the recording, storage and per-plan columns to plans by their order. "Storage per minute" does not say whether it is charged per month.

### Inferences
**Worked costs.** My arithmetic from the rates above. Recording is included (260 min/month). Rows marked *cap* break a vendor's per-room or per-plan limit (see Q2).

*Stream: the HD live-viewer rate is not published, so I show two upper bounds. Bound A: everyone billed at the video-call HD rate ($1.50/1k). Bound B: everyone at Full HD ($3.00/1k). Both include HD recording ($6/1k call-min = $1.56) and subtract the $100 monthly credit. Real cost should be at or below these, because viewers are billed at the cheaper livestream rate.*

| Viewers | Stream bound A (HD) / month | Stream bound B (Full HD) / month | Stream bound A / year | Stream bound B / year |
|---|---|---|---|---|
| 100 | $0 (₹0): $40.86 of usage, inside the $100 credit | $0 (₹0): $80.16 of usage | ₹0 | ₹0 |
| 300 | $18.86 (₹1,660) | $136.16 (₹11,982) | $226 (₹19,916) | $1,634 (₹1,43,785) |
| 500 | $96.86 (₹8,524) | $292.16 (₹25,710) | $1,162 (₹1,02,284) | $3,506 (₹3,08,521) |
| 1,000 | $291.71 (₹25,670) | $681.86 (₹60,004) | $3,501 (₹3,08,046) | $8,182 (₹7,20,044) |

- **Stream billing trap for our use:** the host sends camera **plus** screen share, and Stream adds up the pixels a viewer receives. A 720p camera (921,600 px) plus a 720p screen share is 1,843,200 px, which is the **Full HD** tier. A 1080p screen share plus a 720p camera (about 3.0 M px) would be **2K**. So bound B is the realistic one unless we limit what viewers receive (smaller camera, or a lower-resolution screen share).
- If, purely as a guess, the 2K ratio (livestream $4.00 vs call $6.00, about two-thirds) also held at lower tiers, Full HD live viewing would be about $2.00/1k. **This is my guess, not a Stream price.** Ask Stream for the SD/HD/Full HD livestream table.

*Whereby Build: $10.99 + (minutes − 2,000) x $0.0042 + recording $2.60.*

| Viewers | Whereby / month | Whereby / year |
|---|---|---|
| 100 | $115.23 (₹10,140) | $1,383 (₹1,21,683) |
| 300 (viewer mode) | $333.63 (₹29,359) | $4,004 (₹3,52,313) |
| 500 (viewer mode) | $552.03 (₹48,579) | $6,624 (₹5,82,944) |
| 1,000 | *cap:* one room holds at most 600 (Q2). The arithmetic would give $1,097.61 (₹96,590), but this needs Enterprise or an RTMP live stream to another platform. | $13,171 (₹11,59,076), arithmetic only |

*JaaS: depends on unique devices per month, not minutes. "Same learners" = the same people on one device each week (MAU ≈ N+1). "Rotating" = different people every session (MAU ≈ N x 4.33 + 1). Recording $2.60 included.*

| Viewers | JaaS, same learners / month | JaaS, rotating audience / month | JaaS, same learners / year |
|---|---|---|---|
| 100 | Basic: $101.60 (₹8,941) | 434 MAU: $99 + 134 x $0.99 + $2.60 = $234.26 (₹20,615) | $1,219 (₹1,07,290) |
| 300 | 301 MAU on Basic: $102.59 (₹9,028) | about 1,300 MAU on Standard: $501.60 (₹44,141) | $1,231 (₹1,08,335) |
| 500 | 501 MAU on Basic + overage: $300.59 (₹26,452). *cap:* 501 people is more than the 500 per meeting. | about 2,166 MAU on Business: $1,001.60 (₹88,141) | $3,607 (₹3,17,423) |
| 1,000 | 1,001 MAU on Standard: $501.60 (₹44,141). *cap:* not possible in one meeting. | about 4,331 MAU: over Business, needs an Enterprise quote | $6,019 (₹5,29,690) |

- JaaS is very cheap per minute when the audience repeats. At 300 viewers, $102.59 / 78,200 minutes is about $0.0013 per participant-minute. But every extra device, browser or cleared storage can count as a new MAU (my inference from the local-storage identifier). That makes the bill harder to predict than per-minute pricing.
- Basic plus overage is cheaper than Standard until about 704 MAU (($499 − $99) / $0.99 = 404 extra MAU).

*Digital Samba: the plan is chosen by the per-session cap, not by minutes. At ₹100/€.*

| Viewers | Plan forced by cap | DS / month | DS / year (12-month contract) |
|---|---|---|---|
| 99 + host | Create (cap 100) | €107.08 (₹10,708) | €1,285 (₹1,28,496) |
| 100 | Launch (cap 200): €372 + recording €3.15 + storage €0.73 | €375.87 (₹37,587) | €4,510 (₹4,51,049) |
| 300 | Grow (cap 500) | €1,703.56 (₹1,70,356) | €20,443 (₹20,44,274) |
| 500 (501 people) | Scale (Grow caps at 500) | €3,003.15 (₹3,00,315) | €36,038 (₹36,03,775) |
| 1,000 | Scale | €3,003.15 (₹3,00,315) | €36,038 (₹36,03,775) |

- **Host + 100 viewers = 101 people.** That is one over the 100 cap on Digital Samba Create and Start, and close to JaaS's 500 at the 500-viewer case. Caps count everyone, so plan for "viewers + host + 1 recorder bot" (Whereby's recorder joins as a client; Q3).
- None of the four lists a separate bandwidth (GB) charge on its pricing page, unlike LiveKit Cloud's $0.12/GB ([Stream blog, Apr 2026](https://getstream.io/blog/webrtc-companies/)). That is based on what the pages leave out, not on a statement from the vendors.

### Gaps
- Stream's SD/HD/Full HD **livestream viewer** rates: not found on the pricing page, docs or blogs. Ask Stream sales for the full livestream rate table, and whether the HLS add-on is charged on top of participant-minutes or instead of them.
- Whereby: whether viewer-mode participants (the extra 400) are billed at the same $0.0042, and whether the cloud-recording bot uses participant-minutes. Not stated; ask Whereby.
- JaaS: how MAU is counted for incognito tabs and for one person on two devices. Only the local-storage identifier is documented.
- Digital Samba: whether "storage per minute" is charged each month; whether a free trial of Launch exists; whether a month-to-month term is possible.

## Q2. Room and session size limits

### Takeaway
For one big room, **Stream** is the only one of the four with no real cap (its tests passed 35,000). **JaaS** stops at 500 per meeting. **Whereby** holds 200 interactive people plus 400 watch-only viewers (600 in total), with up to 24 cameras on. **Digital Samba**'s cap depends on the plan: 100, 200, 500 or 2,000.

### Cited Findings
- Stream: livestreams can reach "Millions" of viewers over WebRTC or HLS (docs), and a Stream load test reached 35,068 joined participants with 6 failed joins. — [Stream livestreaming guide](https://getstream.io/video/docs/flutter/guides/livestreaming/); [Stream blog: Video in Production](https://getstream.io/blog/video-production-reliability/). `max_participants` is configurable per call type, and the call owner is exempt from it by default. — [Stream call types](https://getstream.io/video/docs/javascript/v2/guides/configuring-call-types/)
- Whereby: "Number of video call participants: 200. Active videos: 24." — [Whereby pricing](https://whereby.com/information/embedded/pricing). Group rooms hold 200; with `viewerRoomUrls` there can be "an additional 400 passive users"; 24 active cameras at most. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting). Viewer mode is meant for "group" rooms; using it in "normal" (2–4 person) rooms "may present technical issues". — [Whereby docs, user roles](https://docs.whereby.com/whereby-101/user-roles-and-privileges) (via search snippet)
- JaaS: "JaaS allows a maximum of 500 participants per meeting"; bigger audiences are reached by streaming to YouTube or an RTMP destination. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Digital Samba: max per session is 100 (Start, Create), 200 (Launch), 500 (Grow), 2,000 (Scale and up). Concurrent sessions: 5 (Create), 10 (Launch), 25 (Grow), 100 (Scale). Up to 100 concurrent broadcasters per session on every plan. Video is HD up to Launch and Full HD from Grow. — [Digital Samba pricing table](https://www.digitalsamba.com/pricing-digital-samba-embedded)

### Inferences
- If we expect to grow past 500 viewers, JaaS and Whereby would need a second delivery path (RTMP to an HLS player). That gives up the in-site token control and the attendance webhooks for those viewers, and adds the cost of a second platform.
- Whereby's limit of 24 cameras is fine for "a few viewers may talk later".

### Gaps
- Whereby Enterprise: whether bigger rooms are available. Not stated.
- Stream: any per-call cap on the Pay-As-You-Go plan. Not stated.

## Q3. Recording: built in, composite, straight to our own S3 (ap-south-1), extra cost

### Takeaway
**Stream** and **Whereby** can both write recordings straight into our own S3 bucket. **JaaS** gives a download link that lasts 24 hours, and our server must copy the file to S3. **Digital Samba** keeps recordings on its own servers and gives a download link; I found no option to send them to our own S3.

### Cited Findings
- Stream: you create an "external storage" entry (`storage_type: s3`, bucket, path, region, keys), check it, then set it as the default for a call type or per recording (`recording_external_storage`). The bucket policy grants Stream's AWS principal `s3:PutObject`. — [Stream docs: recording storage](https://getstream.io/video/docs/api/recording/storage). Recording is billed per call minute, only while it is active, and the price depends on the chosen resolution (HD $6, Full HD $12 per 1,000 call-min). — [Stream pricing guide](https://getstream.io/video/docs/javascript/pricing-guide/); [Stream pricing](https://getstream.io/video/pricing/)
- Whereby: cloud recording is a paid Embedded feature, saved "to a storage bucket accessible by you", or to Whereby-hosted storage. You set the S3 bucket name, access key ID and secret in the dashboard. A `recording.finished` webhook fires once the file is uploaded. The recorder joins as a client with roleName "recorder". Breakout groups are not supported. — [Whereby cloud recording](https://docs.whereby.com/whereby-product-features/recording-with-embedded/cloud-recording); [Whereby S3 access-key auth](https://docs.whereby.com/whereby-product-features/secure-authentication-for-s3-storage/configure-access-key-authentication). Price: $0.01/min. — [Whereby pricing](https://whereby.com/information/embedded/pricing)
- JaaS: recording costs "$0.01 per min". Files are "temporarily stored in the 8x8 cloud for 24 hours" and can be fetched by a link in the UI and/or a webhook event; you can then keep them in your own storage. Dropbox is an option if enabled. Only the main room is recorded, not breakout rooms. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Digital Samba: recordings are stored on Digital Samba's servers and downloaded as MP4. The REST call `/recordings/:id/download` returns a download link that expires. — [DS recordings download API](https://docs.digitalsamba.com/reference/rest-api/recordings/download); [DS dashboard recordings](https://docs.digitalsamba.com/dashboard/recordings). A webhook "recording ready for download" exists. — [DS webhooks](https://docs.digitalsamba.com/dashboard/webhooks)

### Inferences
- Copying recordings ourselves (JaaS, Digital Samba) means a worker job that listens for the webhook, downloads the file and uploads it to S3. Our pg-boss worker could do this. JaaS's 24-hour window means a failed job must be retried quickly.
- Stream recording and Whereby cloud recording appear to be composite (one mixed video). Stream's per-resolution price and Whereby's single price per minute suggest this, but neither page says "composite" in the text I fetched.

### Gaps
- Whether Whereby, Stream or JaaS support S3 in **ap-south-1** specifically. Not stated; nothing suggests a limit.
- Recording layouts (speaker + slides side by side vs screen only), for all four.

## Q4. Phone browsers (Android Chrome, iPhone Safari) and how it is embedded

### Takeaway
**Whereby** officially supports iOS Safari 13.1+ and Android Chrome, but phones cannot share their screen. **JaaS** works in mobile browsers, but 8x8 itself warns that iOS Safari "might be suboptimal". **Stream** is a full SDK: we build our own UI. **Whereby**, **JaaS** and **Digital Samba** are mainly ready-made iframe rooms.

### Cited Findings
- Whereby supports the two latest versions of each listed browser. iOS: Safari 13.1+, Chrome, Firefox, Edge. Android: Chrome, Firefox, Edge. "Screen sharing is currently unavailable on Mobile devices due to browser API limitations." — [Whereby supported browsers](https://docs.whereby.com/end-user/end-user-support-guides/supported-browsers-and-devices). Video up to 720p/30fps; screen share at 1–5 fps by default, up to 1080p. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting)
- Whereby embed: a web component / embed element plus a Browser SDK. 2025 releases added a "cancel knock" event and iframe permissions for the embed element (Browser SDK 3.12 to 3.18). — [Whereby changelog (LaunchNotes)](https://whereby.launchnotes.io/)
- JaaS mobile: "Yes, but we recommend to use the preferred chrome based browsers"; "the experience might be suboptimal in non-chrome based browsers like iOS Safari." — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Stream: participants connect over WebRTC or HLS, and there are SDKs for JS/React, iOS, Android, Flutter and React Native (each docs tree has a pricing guide). — [Stream React docs](https://getstream.io/video/docs/react/pricing-guide/); [Stream livestreaming guide](https://getstream.io/video/docs/flutter/guides/livestreaming/)
- Digital Samba: "an API and SDK that lets organisations embed fully customisable, branded video conferencing directly into their own apps". This comes from a directory listing. — [CB Insights profile](https://www.cbinsights.com/company/digital-samba)
- One anecdotal review mentions "several issues when I was redirected to the Safari browser on my iPhone" with Jitsi. — [AWS Marketplace review](https://aws.amazon.com/marketplace/reviews/reviews-list/prodview-jxsppdgm4elq4)

### Inferences
- Our viewers are mostly on phones, and iPhone Safari is a must. Whereby has the clearest official iOS Safari support. JaaS carries a warning from the vendor itself. Stream's quality on phones depends on our own UI code.
- Jitsi web on phones has historically shown an "open in app" page. This was not checked in this research; test it on a real iPhone and Android phone (see Gaps).

### Gaps
- Stream and Digital Samba: an official mobile-browser support matrix was not found.
- JaaS: whether the "download the app" prompt on mobile web can be turned off in the iframe embed. Verify on devices.
- Hands-on 4G tests in India for all four. No published data found.

## Q5. Access control: per-user signed token with role; stopping one account on two devices

### Takeaway
**JaaS**, **Digital Samba** and **Stream** all use short-lived tokens that our server signs, with a role inside. **Whereby** mainly uses role-specific room links (host, normal or viewer URLs), which act like shared passwords. None of the four has a documented "one device per account" switch.

### Cited Findings
- JaaS: the JWT carries a moderator flag. "If this value is missing or is set to 'false' the user will not have moderator permissions." Feature flags (recording, livestreaming, transcription) sit under `context.features`. — [JaaS API keys and JWT](https://developer.8x8.com/jaas/docs/api-keys-jwt). Lobby is enabled through the `SETTINGS_PROVISIONING` webhook; moderator rights come from the JWT. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Digital Samba: room tokens are JWTs signed with HS256 using the team developer key. An optional `role` claim takes a role id or name. Preset roles are Moderator, Speaker and Attendee, and custom roles can be added. — [DS tokens docs](https://docs.digitalsamba.com/reference/rest-api/tokens); [DS developer API](https://developer.digitalsamba.com/); [DS roles blog](https://www.digitalsamba.com/blog/introducing-roles-and-permissions-for-digital-sambas-video-conferencing-api-sdk)
- Stream: server-made user tokens (examples set an expiry such as 3600 s); call members can hold a "host" role; custom roles are set in the dashboard. — [Stream livestreaming guide](https://getstream.io/video/docs/flutter/guides/livestreaming/); [Stream call types](https://getstream.io/video/docs/javascript/v2/guides/configuring-call-types/). Stream has a "backstage" mode for livestreams. — [Stream backstage docs](https://getstream.io/video/docs/api/streaming/backstage)
- Whereby: hosts get `hostUrls`, viewers get `viewerRoomUrls`/`viewerUrl`. Rights last until 1 hour after the meeting's `endDate`, and host access "can't be revoked" from users already given `hostUrls`. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting). The API must be called from a server so the API key stays secret. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting)

### Inferences
- "One account, one device" can be built on top of any of the four. Listen for join webhooks, and when a second join arrives for the same user ID, remove one session (where a remove API exists) or refuse to mint a new token while a session is live.
- With Whereby, a viewer link pasted into WhatsApp lets anyone in until the meeting ends. That is weaker than per-user expiring tokens, and our rule (CLAUDE.md) is that video access is signed and expiring.

### Gaps
- Whereby: whether it supports per-participant signed tokens or an external user ID in the join URL (useful for attendance). Not confirmed.
- Stream, JaaS and Digital Samba: the API calls to remove or kick a participant, and how long token lifetimes can be. Not verified.

## Q6. Attendance: join/leave webhooks we can store

### Takeaway
All four send join and leave events by webhook, so attendance can live in our own database.

### Cited Findings
- Stream: `call.session_participant_joined` and `call.session_participant_left`. — [Stream webhook events](https://getstream.io/video/docs/api/webhooks/events/)
- Whereby: `room.client.joined` and `room.client.left` (with `roleName`), plus `recording.finished`. An admin configures webhooks in the dashboard. — [Whereby webhooks](https://docs.whereby.com/whereby-product-features/insights-suite-and-api/webhooks); [Whereby cloud recording](https://docs.whereby.com/whereby-product-features/recording-with-embedded/cloud-recording)
- JaaS: `PARTICIPANT_JOINED` with `sessionId`, `timestamp`, `fqn` (room) and a `moderator` field. — [JaaS webhook payload](https://developer.8x8.com/jaas/docs/webhooks-payload)
- Digital Samba: 'participant joined', 'participant left', 'recording started/stopped', 'recording ready for download'. Created via REST with an optional `authorization_header`. — [DS webhooks](https://docs.digitalsamba.com/dashboard/webhooks). A third party says DS **does not sign** webhooks (it uses a static bearer secret) and documents only the `participant_joined` payload. — [Hookdeck guide](https://hookdeck.com/webhooks/platforms/guide-to-digital-samba-webhooks-features-and-best-practices)

### Inferences
- Our rules require signature-checked, idempotent webhooks. Digital Samba's static bearer header is weaker than an HMAC signature.

### Gaps
- Webhook signing method for Stream, Whereby and JaaS. Not checked.
- Whether webhook payloads carry our own user ID (so we never have to store names from the vendor).

## Q7. India: media servers, data residency, latency

### Takeaway
Only **JaaS** clearly lists a **Mumbai (ap-south-1)** media region. **Stream** has a Mumbai region for chat, but its published video locations are in the US and EU. **Whereby**'s regions were not found. **Digital Samba** says "Hosted in European Union", which likely means higher delay for Indian viewers.

### Cited Findings
- JaaS regions include "AP-South-1 (Mumbai, India)", plus Tokyo, Sydney, Frankfurt, London, São Paulo, Ashburn and Oregon. By default JaaS picks the location nearest the first person to join, and a region can be forced. If the first joiner dials in by phone, the room is created in Oregon. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Stream: SFUs are "distributed across every major region", but the benchmark lists only N. Virginia, Ohio, Oregon, London, Frankfurt and Milan. — [Stream architecture & benchmark](https://getstream.io/video/docs/react/architecture-and-benchmark/). Stream has a Mumbai (ap-south-1) region for **chat**. — [Stream blog: Mumbai region](https://getstream.io/blog/low-latency-chat-messaging-asia-pacific/)
- Digital Samba: "Hosted in European Union" on all plans. — [Digital Samba pricing table](https://www.digitalsamba.com/pricing-digital-samba-embedded). A weak third-party claim puts round trips from India to Frankfurt or Amsterdam at about 200–280 ms. — [besthostingindia guide](https://besthostingindia.vercel.app/guides/server-location-guide)
- Whereby: its FAQ notes access problems in the UAE, China and Russia, but lists no data centres. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting)

### Inferences
- For a one-way class, 200–300 ms of extra delay is tolerable for watching. It still hurts Q&A, and it makes poor 4G links worse (a longer path means more loss and retries).
- JaaS's "nearest to the first joiner" rule means the host should join first from India, or we force the Mumbai region.

### Gaps
- Stream video SFU in India, and Whereby media regions: ask both vendors.
- Data residency or DPDP Act statements: none found for any of the four.

## Q8. Web SDK (React/Next.js), our own watermark, branding

### Takeaway
**Stream** gives the most UI control: it has a React SDK and we draw everything. **Whereby** has an embed element plus a Browser SDK. **JaaS** and **Digital Samba** brand their ready-made room through settings. No vendor documents a built-in per-user watermark.

### Cited Findings
- Whereby: "powered by Whereby" is removed on paid plans, and the Build plan includes custom branding. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting); [Whereby pricing](https://whereby.com/information/embedded/pricing)
- JaaS: branding in the console with no code, advanced branding per room, and "white-label branding" listed as an advantage. A custom invite URL changes only the displayed link; no CNAME is needed. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Digital Samba: CNAME and white-labelling are factors in its price; it offers "fully customisable, branded" embeds. — [Digital Samba pricing](https://www.digitalsamba.com/pricing); [CB Insights profile](https://www.cbinsights.com/company/digital-samba). It launched an MCP server for its Embedded API in June 2025. — [DS press release](https://www.digitalsamba.com/hubfs/Press%20releases/Press%20Release%20WAD%202025%20-%20Digital%20Samba%20Launches%20Embedded%20Video%20Conferencing%20API%20MCP%20Server.pdf)
- Stream: React docs tree exists (`/video/docs/react/`). — [Stream React docs](https://getstream.io/video/docs/react/pricing-guide/)

### Inferences
- A watermark (for example, the learner's phone number faintly over the video) can be a CSS layer on our page over the iframe or video element with any vendor. It will not appear in the recording and can be removed with dev tools. With Stream we render the `<video>` ourselves, so the overlay is fully ours.
- Next.js 16: every option here is a client-side island (`"use client"`), and tokens are minted in a server action.

### Gaps
- Built-in watermark features: not found for any of the four.
- Official Next.js guides: not checked.

## Q9. Ready host tools (screen share, mute all, remove participant, raise hand)

### Takeaway
**JaaS** (the full Jitsi Meet room) and **Whereby** give hosts a ready room UI with moderation. **Digital Samba** has role-based permissions. With **Stream** we build host controls ourselves from SDK pieces.

### Cited Findings
- Whereby host controls: hosts can assign some or all attendees a viewer role that "only permits attendees to participate and ask questions via chat". — [Whereby blog: host controls](https://whereby.com/blog/how-to-use-host-controls/)
- JaaS moderators "select and approve who can participate in the meeting" (lobby). — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Digital Samba: presets for Moderator, Speaker and Attendee, plus custom roles and permissions. — [DS roles blog](https://www.digitalsamba.com/blog/introducing-roles-and-permissions-for-digital-sambas-video-conferencing-api-sdk)
- Stream: host role on call members, and backstage mode before going live. — [Stream livestreaming guide](https://getstream.io/video/docs/flutter/guides/livestreaming/); [Stream backstage](https://getstream.io/video/docs/api/streaming/backstage)

### Gaps
- A feature-by-feature list (mute all, remove, raise hand) for each vendor was not pulled from the docs. Verify in a trial.

## Q10. Portability and lock-in

### Takeaway
**JaaS** has the lowest lock-in: it runs open-source Jitsi, so we could self-host Jitsi later with the same iframe approach, but without 8x8 support. **Stream**, **Whereby** and **Digital Samba** are closed services; leaving any of them means rewriting the video layer.

### Cited Findings
- "JaaS is only available as a hosted service from 8x8"; self-hosted Jitsi is possible, but 8x8 gives no support or SLA for it. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Jitsi Meet is Apache 2.0; running it on AWS for 50 concurrent users 24/7 costs roughly $60–100/month in servers (third party). — [Meetrix: LiveKit alternatives, Sep 2026](https://meetrix.io/blogs/livekit-alternatives/)
- Real-world example of a forced move: when Mux shut its real-time product, customers were sent to LiveKit with an adapter and a migration guide. — [Mux shutdown changelog](https://www.mux.com/docs/changelog/real-time-video-and-studio-shutdown); [Mux Spaces to LiveKit](https://docs.mux.com/guides/spaces-to-livekit)

### Inferences
- Our wrapper rule (`@/integrations/<name>`) limits the rewrite to one module whichever vendor we choose. Iframe-based vendors (Whereby, JaaS, Digital Samba) are the easiest to swap because our UI around them is thin.

## Q11. Vendor stability, SLA, support

### Takeaway
**8x8** is a listed company with about $736M revenue and a small profit, and it is paying down debt. Steady, but video is a side line for it. **Stream** last raised money in 2021 and its SLA is for Enterprise only. **Whereby** is small (last round 2021) and has now bet the company on Embedded. **Digital Samba** is a long-running private Spanish firm that sells on EU privacy.

### Cited Findings
- 8x8 FY2026 (to 31 Mar 2026): revenue $735.8M (+3%); GAAP net income $1.6M (vs a $27.2M loss); debt $323.9M (down from $353.9M); cash $95.0M; FY2027 guidance $727–747M; usage-based revenue grew more than 50% for the year. — [8x8 FY2026 results (BusinessWire, 18 May 2026)](https://www.businesswire.com/news/home/20260518495907/en/8x8-inc.-reports-fourth-quarter-and-fiscal-year-2026-financial-results/). JaaS: commercial support and SLA, 24x7 tickets. — [JaaS FAQ](https://developer.8x8.com/jaas/docs/faq)
- Stream: $38M Series B in March 2021, led by Felicis; the company put total funding at $53M. — [Stream Series B blog](https://getstream.io/blog/stream-series-b-funding-announcement/); [VentureBeat](https://venturebeat.com/business/stream-raises-38-million-series-b-led-by-felicis-ventures). Aggregators say $58.3M and estimate a ~$200M valuation (unverified). — [Clay](https://www.clay.com/dossier/stream-funding). Headcount 51–200. — [Wellfound](https://wellfound.com/company/stream/funding). No later round found. Support: community (Build), tickets with an average 30-minute response (Pay-As-You-Go), 24/7 + Slack + 99.999% SLA (Enterprise); paid add-ons include a dedicated region stack and a 24/7 emergency phone line. — [Stream pricing](https://getstream.io/video/pricing/)
- Whereby: Norwegian; $12M round in March 2021 (Point Nine). — [TechCrunch 2021](https://techcrunch.com/2021/03/17/whereby-which-allows-more-collaboration-over-video-calls-raises-12m-from-point-nine-and-20-angels). Videonor acquired it in 2017 (aggregator). — [Crunchbase](https://www.crunchbase.com/organization/videonor). July 2025 blog: "As we've pivoted to building Whereby Embedded, our video call API…" — [Whereby company blog](https://whereby.com/blog/company/). 99.9% availability; Explore plan has no support SLA. — [Whereby pricing](https://whereby.com/information/embedded/pricing). Status page: wherebystatus.com. — [Whereby FAQ](https://docs.whereby.com/whereby-101/faq-and-troubleshooting)
- Digital Samba S.L., Barcelona, founded 2003 (directory data). — [CB Insights](https://www.cbinsights.com/company/digital-samba). Ticket support by email on all plans; Slack and priority support from Grow; account manager from Scale. These tier boundaries come from icon order on the pricing page. — [DS pricing table](https://www.digitalsamba.com/pricing-digital-samba-embedded). No SLA figure found.

### Inferences
- Shutdown risk: lowest for JaaS (owner is public and the product is open source underneath). Whereby's risk is now tied entirely to Embedded's success. For Stream, the risk is that video is newer than its chat business and there has been no funding since 2021.

### Gaps
- Stream and Whereby revenue or profit: private, not found.
- Digital Samba SLA percentage and funding: not found.

## Q12. Developer sentiment (2025–2026)

### Takeaway
Little hard evidence. Jitsi reviews keep mentioning shaky quality in large meetings. I found no meaningful 2025–2026 review threads for Stream Video, Whereby Embedded or Digital Samba Embedded.

### Cited Findings
- Jitsi reviews: "inconsistent audio/video quality in larger meetings"; one user says "when there are many users it crashes"; integration is praised for its API. — [G2 Jitsi reviews](https://www.g2.com/products/Jitsi/reviews); [Capterra Jitsi](https://www.capterra.com/p/162665/Jitsi/reviews/). An AI-generated profile (73% confidence, low quality) notes complaints about large-meeting stability. — [RFP Wiki](https://www.rfp.wiki/it-security/unified-communications-as-a-service/jitsi)

### Gaps
- Specific feedback on JaaS, Stream Video, Whereby Embedded and Digital Samba from Reddit, Hacker News or GitHub issues: not found in the time available. These reviews are mostly about the free Jitsi Meet product, not JaaS.

## Q13. Other managed WebRTC video APIs still on sale (Dec 2026), and ones that shut down 2023–2026

### Takeaway
Still on sale: LiveKit Cloud, Daily, Agora, 100ms, Twilio Video (its shutdown was cancelled), Vonage Video, Zoom Video SDK, Amazon Chime SDK and Cloudflare RealtimeKit (ex-Dyte, beta). Shut down or ending: Mux Real-Time Video (end of 2023), Dolby.io Communications APIs (July 2024), Dyte as a brand (bought by Cloudflare, 2025), Azure Communication Services standalone calling (retirement announced Sept 2026, ends Sept 2028) and the Amazon Chime meeting app (Feb 2026).

### Cited Findings
**Still on sale (one line each; prices from third-party or competitor pages, so verify)**
- **LiveKit Cloud:** Build $0 (5,000 connection-min), Ship $50/month (150,000), Scale $500/month; overage $0.0005/connection-min and $0.12/GB. — [Stream blog, Apr 2026](https://getstream.io/blog/webrtc-companies/)
- **Daily:** $0.004 per participant-minute after 10,000 free, falling to $0.0015 at volume; audio $0.00099. Also maker of the Pipecat voice-agent framework. — [Meetrix, Sep 2026](https://meetrix.io/blogs/livekit-alternatives/)
- **Agora:** HD $3.99, Full HD $8.99, live streaming $0.99 per 1,000 minutes; 10,000 free minutes a month. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/); [Stream blog](https://getstream.io/blog/webrtc-companies/)
- **100ms:** $0.004 per participant-minute after 10,000 free; recording $10 and RTMP out $12 per 1,000 minutes. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/)
- **Twilio Video:** group rooms $0.004 per participant-minute; shutdown announced late 2023, reversed in October 2024. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/); [BlogGeek, Oct 2026](https://bloggeek.me/azure-communication-services-retirement/)
- **Vonage Video (ex-TokBox):** $0.0041 per participant-minute up to 25 publishers; HLS HD $0.0031 per viewer-minute; 100,000 free minutes for new customers. — [Stream blog](https://getstream.io/blog/webrtc-companies/); [Meetrix](https://meetrix.io/blogs/livekit-alternatives/)
- **Zoom Video SDK:** $0.0035 per session-minute after 10,000 free, sold as $100 or $450 credit blocks. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/)
- **Amazon Chime SDK:** $0.0017 per attendee-minute, bandwidth included, 250-attendee limit. Still running, "shipped little of note recently"; its PSTN audio part is in maintenance mode. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/); [BlogGeek](https://bloggeek.me/azure-communication-services-retirement/)
- **Cloudflare RealtimeKit (ex-Dyte):** in beta; planned $0.002/min audio+video, $0.01/min recording, 10,000 free minutes ("may change"). — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/)
- **OpenVidu PRO** (built on LiveKit/mediasoup, self-managed): from $0.0006 per core-minute. — [Meetrix](https://meetrix.io/blogs/livekit-alternatives/)

**Shut down, acquired or retiring**
- **Mux Real-Time Video (Spaces) and Mux Studio:** access ended 31 Dec 2023; changelog dated 3 Jan 2024; customers sent to LiveKit. — [Mux changelog](https://www.mux.com/docs/changelog/real-time-video-and-studio-shutdown); [muxinc/meet README](https://github.com/muxinc/meet)
- **Dolby.io Communications APIs:** sunset on 30 July 2024. — [Dolby docs](https://docs.dolby.io/communications-apis)
- **Dyte:** acquired by Cloudflare (April 2025, per an employee post and an aggregator); became RealtimeKit; legacy Dyte SDKs in maintenance. — [X post](https://x.com/Ibhatiarohit/status/1910041351871455532); [startups.rip](https://startups.rip/company/dyte); [BlogGeek](https://bloggeek.me/azure-communication-services-retirement/)
- **Azure Communication Services:** retirement of standalone calling announced 23 Sept 2026; no new onboarding from 23 Oct 2026; most services end 30 Sept 2028 unless tied to Teams. — [BlogGeek, 26 Oct 2026](https://bloggeek.me/azure-communication-services-retirement/)
- **Amazon Chime (the meeting app, not the SDK):** no new customers from Feb 2025; shut down Feb 2026. — [BlogGeek](https://bloggeek.me/azure-communication-services-retirement/)

### Inferences
- From 2023 to 2026, about one notable video API each year closed or was absorbed (Mux, Dolby, Dyte, Azure). This supports keeping the vendor behind our wrapper and preferring a vendor with an open-source exit (JaaS/Jitsi, LiveKit).

### Gaps
- Amazon IVS Real-Time, VideoSDK.live, ZEGOCLOUD, Tencent RTC, EnableX and Sariska.io (the last two are Indian): status and price not checked in this research.
- Twilio Live: a migration guide exists ([Twilio support](https://support.twilio.com/hc/en-us/articles/10623861544987-Twilio-Live-Migration-Guide)), but the shutdown date was not confirmed.
