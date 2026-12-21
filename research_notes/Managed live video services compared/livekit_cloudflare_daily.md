# Managed live video for an embedded weekly class: LiveKit Cloud, Cloudflare RealtimeKit + raw Cloudflare Realtime SFU, Daily

Research date: 17 Dec 2026. All prices in USD from vendor pages unless marked. ₹ at 88 per USD, GST excluded. Yearly = monthly x 12 (4.33 x 12 ≈ 52 sessions).

Usage model used for every vendor (from the brief):
- Participants per session = viewers + 1 host. Minutes per month = participants x 60 x 4.33.
  - 100 viewers: 26,240 min/mo · 300: 78,200 · 500: 130,160 · 1,000: 260,060
- Video data to viewers = 0.7 GB per viewer-hour x viewers x 4.33 h.
  - 100: 303 GB/mo · 300: 909 GB · 500: 1,516 GB · 1,000: 3,031 GB
- Recording: 1 composite recording, 60 min x 4.33 = 260 recorded min/mo.

---

## 1. Price list and worked monthly / yearly cost at 100, 300, 500 and 1,000 viewers

### Takeaway
At 100 viewers, Cloudflare RealtimeKit is the cheapest of the full-featured services (about $34/mo, ₹3,000), then LiveKit Cloud Ship (about $56/mo, ₹4,960), then Daily (about $68/mo, ₹6,025). The raw Cloudflare Realtime SFU costs $0 up to roughly 1,400 viewer-hours a month because of its 1,000 GB free allowance, but it gives you only a media relay: no rooms, no recording, no UI. At 1,000 viewers, LiveKit (Scale plan) and RealtimeKit both come to about $500/mo, Daily about $956/mo, and the raw SFU about $102/mo.

### Cited Findings

**LiveKit Cloud: price list (vendor page, no date shown on the page)**
- Plans: Build $0/mo; Ship "starting at" $50/mo; Scale "starting at" $500/mo; Enterprise custom. — [LiveKit pricing](https://livekit.com/pricing)
- Included WebRTC participant minutes: Build 5,000, Ship 150,000, Scale 1.5M. Overage: Ship $0.0005/min, Scale $0.0004/min. — [LiveKit pricing](https://livekit.com/pricing)
- Included downstream data transfer: Build 50 GB, Ship 250 GB, Scale 3 TB. Overage: Ship $0.12/GB, Scale $0.10/GB. — [LiveKit pricing](https://livekit.com/pricing)
- Concurrent end-user and agent connections: Build 100, Ship 1,000, Scale 5,000. — [LiveKit pricing](https://livekit.com/pricing)
- Recording/export with video transcode: Build 60 min included then $0.02/min; Ship 600 min included then $0.02/min; Scale 8,000 min included then $0.015/min. Raw single-track egress $0.001/min after the allowance. Concurrent exports: Build 2, Ship 100, Scale 500. — [LiveKit pricing](https://livekit.com/pricing)
- On Build, "the included allowance is a hard cap, so requests fail rather than incur overage charges." — [LiveKit quotas and limits](https://docs.livekit.io/home/cloud/quotas-and-limits/)
- Billing is metered on time (seconds, min 1 s) and data (GB, min 0.01 GB); "WebRTC media and SIP trunking sessions have a 10-second minimum per session"; invoices issued at month end. — [LiveKit billing docs](https://docs.livekit.io/deploy/admin/billing/)
- Pricing history: LiveKit moved existing projects to the current plans from 1 Feb 2025, cut bandwidth from $0.18/GB to $0.12/GB and stopped metering upstream traffic. — [LiveKit blog "Towards a future-aligned pricing model"](https://livekit.com/blog/towards-a-future-aligned-pricing-model) (seen via search summary, not fetched in full)
- No separate cheaper "watch-only / HLS viewer" price exists; the only route is egress to HLS segments (video transcode rate above) served from your own storage/CDN. Egress "supports recording to an MP4 file or HLS segments." — [LiveKit egress overview](https://docs.livekit.io/home/egress/overview/)

**LiveKit Cloud: worked cost (Ship plan; Scale at 1,000 because Ship caps at 1,000 concurrent connections and 1,000 viewers + host = 1,001)**

| Viewers | Minutes (included?) | Data over allowance | Recording | USD / month | ₹ / month | USD / year | ₹ / year |
|---|---|---|---|---|---|---|---|
| 100 | 26,240 (within 150k) | 53 GB x $0.12 = $6.37 | 260 of 600 incl. = $0 | **$56.37** | ₹4,961 | $676 | ₹59,527 |
| 300 | 78,200 (within) | 659 GB x $0.12 = $79.12 | $0 | **$129.12** | ₹11,362 | $1,549 | ₹1,36,347 |
| 500 | 130,160 (within) | 1,266 GB x $0.12 = $151.86 | $0 | **$201.86** | ₹17,764 | $2,422 | ₹2,13,164 |
| 1,000 (Scale $500) | 260,060 (within 1.5M) | ~31 GB over 3 TB x $0.10 = $3.10 | 260 of 8,000 incl. = $0 | **$503.10** | ₹44,273 | $6,037 | ₹5,31,274 |
| 1,000 if LiveKit lets Ship exceed 1,000 connections | 110,060 x $0.0005 = $55.03 | 2,781 GB x $0.12 = $333.72 | $0 | $438.75 | ₹38,610 | $5,265 | ₹4,63,320 |

(Build/free plan is not usable even at 100 viewers: 100-connection cap and 5,000-minute hard cap.)

**Cloudflare RealtimeKit (ex-Dyte): price list (vendor docs page, dateModified 2026-11-05)**
- Audio/video participant: 10,000 min/month included, then $0.002/min. Audio-only participant: 10,000 min included, then $0.0005/min. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- Export (recording, RTMP or HLS streaming): 100 min included, then $0.010/min; audio-only export $0.003/min; raw RTP export into R2 $0.0005/min. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- "The included usage applies to all accounts, including Free and Enterprise accounts." No minimum or base fee stated. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- In webinars, "Both presenters and viewers are billed as Audio/Video Participants." — [RealtimeKit webinar docs](https://developers.cloudflare.com/realtime/realtimekit/webinar/)
- No separate bandwidth (per-GB) charge is listed for RealtimeKit. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- CONFLICT on beta status: a cached copy of the pricing page (seen via search snippet) said RealtimeKit "is currently in Beta and is available at no cost during this period" with these rates applying at GA — [search snippet of pricing page](https://developers.cloudflare.com/realtime/realtimekit/pricing/index.md). The live platform pricing page fetched today says "RealtimeKit usage is charged according to the pricing model below" with no beta wording — [RealtimeKit platform pricing](https://developers.cloudflare.com/realtime/realtimekit/platform/pricing/). The live page is more authoritative: assume billing is active.
- Launch post (9 Apr 2025): "There is currently no cost to test it out during the beta." — [Cloudflare blog](https://blog.cloudflare.com/introducing-cloudflare-realtime-and-realtimekit/)

**Cloudflare RealtimeKit: worked cost (pay as you go; no base fee)**

| Viewers | Billable A/V minutes | Recording export | USD / month | ₹ / month | USD / year | ₹ / year |
|---|---|---|---|---|---|---|
| 100 | (26,240 − 10,000) x $0.002 = $32.48 | (260 − 100) x $0.01 = $1.60 | **$34.08** | ₹2,999 | $409 | ₹35,988 |
| 300 | 68,200 x $0.002 = $136.40 | $1.60 | **$138.00** | ₹12,144 | $1,656 | ₹1,45,728 |
| 500 | 120,160 x $0.002 = $240.32 | $1.60 | **$241.92** | ₹21,289 | $2,903 | ₹2,55,468 |
| 1,000 | 250,060 x $0.002 = $500.12 | $1.60 | **$501.72** | ₹44,151 | $6,021 | ₹5,29,816 |

- Cheaper one-way option (HLS livestream): host in a meeting, export to HLS at $0.010/min. Host minutes (260) fit in the free 10,000; HLS export 260 min + recording 260 min = 520 export min − 100 free = $4.20/mo. Viewers open an .m3u8 playback URL. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/); [RealtimeKit create independent livestream API](https://developers.cloudflare.com/api/resources/realtime_kit/subresources/livestreams/methods/create_independent_livestream); [older Cloudflare RealtimeKit livestream docs](https://docs.realtime.cloudflare.com/guides/livestream/livestream-any-rtmp). Whether HLS viewers incur any delivery charge is NOT stated (see Gaps).

**Raw Cloudflare Realtime SFU: price list (vendor docs)**
- "The SFU and TURN services cost $0.05 per GB of egress." "The first 1,000 GB each month is free," shared between SFU and TURN. Ingress is free. TURN-to-SFU traffic "is not charged twice." No minimum. — [Realtime SFU pricing](https://developers.cloudflare.com/realtime/sfu/pricing/)
- Same rates announced at GA in April 2025: "5 cents per GB after 1,000 GB of free usage each month." — [Cloudflare blog](https://blog.cloudflare.com/introducing-cloudflare-realtime-and-realtimekit/)

**Raw Cloudflare Realtime SFU: worked cost (media relay only; recording, signalling, UI not included)**

| Viewers | GB/mo | Billable GB | USD / month | ₹ / month | USD / year | ₹ / year |
|---|---|---|---|---|---|---|
| 100 | 303 | 0 | **$0** | ₹0 | $0 | ₹0 |
| 300 | 909 | 0 | **$0** | ₹0 | $0 | ₹0 |
| 500 | 1,516 | 516 x $0.05 | **$25.78** | ₹2,268 | $309 | ₹27,218 |
| 1,000 | 3,031 | 2,031 x $0.05 | **$101.55** | ₹8,936 | $1,219 | ₹1,07,237 |

**Daily (daily.co): price list (vendor page)**
- 10,000 free participant-minutes per month; video/audio $0.004/participant-min for 10,001–100,000; $0.0037 for 100,001–500,000; $0.0034 for 500,001–1M; down to $0.0015 at 50M+. Audio-only from $0.00099. — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/)
- Cloud video recording $0.01349 per recorded minute (wall-clock, not per participant), plus $0.003/min if Daily stores it. RTMP live streaming $0.015 per encoded minute; HLS live streaming $0.03 per encoded minute. — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/)
- "Recordings stored in a customer's S3 bucket do not incur an additional Daily storage rate." — [Daily custom S3 bucket guide](https://docs.daily.co/guides/products/live-streaming-recording/storing-recordings-in-a-custom-s3-bucket)
- No minimum commitment, SLA or uptime figure listed on the pricing page. Up to 100,000 concurrent calls with a card on file. — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/)

**Daily: worked cost (pay as you go; tiers applied as graduated bands; recording to our S3)**

| Viewers | Participant-minute charge | Recording (260 x $0.01349) | USD / month | ₹ / month | USD / year | ₹ / year |
|---|---|---|---|---|---|---|
| 100 | 16,240 x $0.004 = $64.96 | $3.51 | **$68.47** | ₹6,025 | $822 | ₹72,301 |
| 300 | 68,200 x $0.004 = $272.80 | $3.51 | **$276.31** | ₹24,315 | $3,316 | ₹2,91,780 |
| 500 | 90,000 x $0.004 + 30,160 x $0.0037 = $471.59 | $3.51 | **$475.10** | ₹41,809 | $5,701 | ₹5,01,705 |
| 1,000 | 90,000 x $0.004 + 160,060 x $0.0037 = $952.22 | $3.51 | **$955.73** | ₹84,104 | $11,469 | ₹10,09,250 |

- Cheaper one-way option: HLS live streaming at $0.03/encoded min = 260 x $0.03 = $7.80/mo, plus recording $3.51 = about $11.31/mo; host minutes fit in the free tier. Whether Daily delivers HLS to viewers or only writes segments for you to serve is NOT confirmed (see Gaps). — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/)

**Side-by-side monthly totals (USD)**

| Viewers | LiveKit Cloud | RealtimeKit | Raw CF SFU (relay only) | Daily |
|---|---|---|---|---|
| 100 | 56.37 (Ship) | 34.08 | 0 | 68.47 |
| 300 | 129.12 (Ship) | 138.00 | 0 | 276.31 |
| 500 | 201.86 (Ship) | 241.92 | 25.78 | 475.10 |
| 1,000 | 503.10 (Scale) | 501.72 | 101.55 | 955.73 |

### Inferences
- LiveKit's cost grows with data (GB), RealtimeKit's and Daily's with minutes. If phones on weak 4G receive lower simulcast layers, actual GB falls below the 0.7 GB/viewer-hour assumption, which helps LiveKit and the raw SFU but not RealtimeKit or Daily.
- LiveKit beats RealtimeKit from about 300 viewers up to 999 viewers. The jump to Scale ($500 base) at 1,000+ concurrent connections is a cliff unless LiveKit agrees to raise the Ship limit.
- Daily is roughly 2x RealtimeKit at every size for real-time viewers, and needs a sales conversation above 200 participants (see section 11).
- The HLS modes (RealtimeKit ~$4/mo, Daily ~$11/mo, LiveKit egress-to-HLS within included minutes) are far cheaper, but add 3+ seconds of delay and make "let a few viewers talk" harder; viewer delivery costs are unknown.
- Raw SFU at $0 for 100–300 viewers is real, but recording and all room logic must be built and hosted by us, so that cost moves to AWS and engineering time.

### Gaps
- LiveKit: whether "starting at $50" for Ship has any other mandatory add-ons; whether the recording egress worker counts as a connection or as downstream GB; whether "3 TB" means 3,000 or 3,072 GB. Ask LiveKit.
- RealtimeKit: whether HLS livestream viewers are billed (per viewer-minute, per GB, or via Cloudflare Stream rates). Not on the pricing page. Ask Cloudflare.
- Daily: whether volume tiers are graduated or apply to all minutes once a tier is reached (pricing table reads as graduated); whether HLS output is delivered to viewers by Daily; whether viewers in "interactive live streaming" mode bill at the normal participant-minute rate.

---

## 2. Recording: built in, composite (host + slides in one MP4), direct to our S3 in Mumbai, extra cost

### Takeaway
LiveKit, RealtimeKit and Daily all record a composite MP4 and can write it straight to our own S3 bucket in ap-south-1. Daily is the most polished here (IAM role, no Daily copy at any point). The raw Cloudflare SFU has no recording.

### Cited Findings
- LiveKit: room composite egress "Export an entire room's video and/or audio using a web layout rendered by Chrome"; output MP4 or HLS; auto-egress can start recording when a room is created; layouts are "customizable web pages that can be hosted anywhere." — [LiveKit egress overview](https://docs.livekit.io/home/egress/overview/)
- LiveKit: egress "writes its output to a storage bucket that you specify"; S3 fields are access_key, secret, region, bucket, optional endpoint; also GCS and Azure; on LiveKit Cloud "local storage isn't available, so a request that resolves to no storage fails." No assume-role field documented. — [LiveKit egress outputs](https://docs.livekit.io/home/egress/outputs/)
- LiveKit: file output (MP4) has a 3-hour limit per egress; when hit, egress ends with `LIMIT_REACHED` and data is still sent to outputs. — [LiveKit quotas and limits](https://docs.livekit.io/home/cloud/quotas-and-limits/)
- LiveKit cost: 600 min/mo of video recording included on Ship, then $0.02/min. — [LiveKit pricing](https://livekit.com/pricing)
- RealtimeKit: composite mode records "the audio and video of multiple users in a meeting" in one file; codecs H.264 and VP8; by default the file is first stored in RealtimeKit's R2 bucket and "kept on RealtimeKit's server for seven days before being deleted." — [RealtimeKit recording guide](https://developers.cloudflare.com/realtime/realtimekit/recording-guide/)
- RealtimeKit: you can "publish the recording directly to your cloud provider" via `storage_config` with `type: aws`; supported R2, AWS S3, Azure, DigitalOcean, GCS; the AWS example region is `ap-south-1`; needs access key ID + secret; Cloudflare advises keys "have only limited access." — [RealtimeKit custom cloud storage](https://developers.cloudflare.com/realtime/realtimekit/recording-guide/custom-cloud-storage/)
- RealtimeKit has a separate "Disable Upload to RealtimeKit Bucket" page and an "Add Watermark" page for recordings. — [RealtimeKit recording guide](https://developers.cloudflare.com/realtime/realtimekit/recording-guide/); [Disable upload page](https://developers.cloudflare.com/realtime/realtimekit/recording-guide/configure-realtimekit-bucket-config/)
- RealtimeKit cost: $0.010/min after 100 free export min. — [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- Daily: recording modes `cloud`, `cloud-audio-only`, `local`, `raw-tracks`; `recordings_bucket` "Configures an S3 bucket in which to store recordings," supports Amazon S3 and OCI. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)
- Daily: "Daily does not store the recording on its own servers at any point"; "The target S3 bucket can be in any AWS region" (examples use ap-south-1); access via cross-account IAM role with your Daily domain as external ID. — [Daily custom S3 guide](https://docs.daily.co/guides/products/live-streaming-recording/storing-recordings-in-a-custom-s3-bucket)
- Daily cost: $0.01349 per recorded minute; no Daily storage fee when using your S3. — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/); [Daily custom S3 guide](https://docs.daily.co/guides/products/live-streaming-recording/storing-recordings-in-a-custom-s3-bucket)
- Raw Cloudflare SFU: forwards media and DataChannels only; rooms, signalling, presence and permissions are application state; recording is not listed among its features. — [Realtime SFU introduction](https://developers.cloudflare.com/realtime/sfu/introduction/)

### Inferences
- Daily's IAM-role approach avoids storing long-lived AWS keys with the vendor; LiveKit and RealtimeKit need an access key/secret (scope it to one bucket prefix with write-only rights).
- RealtimeKit keeps a 7-day copy in its own R2 unless the "disable upload" setting is used; check this for data-protection reasons.
- On the raw SFU we would need our own recorder (for example a headless browser joining as a hidden participant on AWS), which is extra servers and code.

### Gaps
- Exact RealtimeKit and LiveKit composite layout options for "camera small + slides large" were not verified page by page (both support custom layouts/templates per their docs).
- Daily maximum recording length not found.

---

## 3. Phone browsers (Android Chrome, iPhone Safari), weak networks, simulcast, TURN over 443

### Takeaway
All three are WebRTC browser SDKs with no app install, and all support simulcast-style quality layers, but I could not find vendor statements specific to iOS Safari on 4G in India. A 1-day phone test is needed for whichever is shortlisted.

### Cited Findings
- RealtimeKit: default camera frame rate "24/30 FPS based on the simulcast layer"; screen share default 5 FPS; VP8 + Opus by default; Picture-in-Picture works only in Chromium browsers, not Safari; "The mobile SDKs do not support Picture-in-Picture." — [RealtimeKit FAQ](https://developers.cloudflare.com/realtime/realtimekit/faq/)
- RealtimeKit release notes include a fix for "a socket failing to reconnect if left disconnected for 30 seconds" and a 2.0.2 Web Core major breaking release. — [RealtimeKit Web Core release notes](https://developers.cloudflare.com/realtime/realtimekit/release-notes/web-core/) (via search summary)
- Raw Cloudflare SFU supports simulcast; clients connect to the nearest Cloudflare location by anycast. — [Cloudflare TURN/SFU product page](https://www.cloudflare.com/products/turn-sfu/); [Calls vs SFUs docs](https://developers.cloudflare.com/realtime/sfu/calls-vs-sfus/)
- Daily large calls: each participant receives tracks from at most 12 others; `experimental_optimize_large_calls` required for Prebuilt; `enable_terse_logging` must be true above 200 participants. — [Daily large real-time calls](https://docs.daily.co/guides/scaling-calls/large-real-time-calls)
- LiveKit: each participant can subscribe to 100 video and 100 audio tracks at once; docs suggest selective subscriptions for high-volume video. — [LiveKit quotas and limits](https://docs.livekit.io/home/cloud/quotas-and-limits/)

### Inferences
- With one host publishing and 100 watch-only viewers, the subscription limits above are not a constraint for any vendor.
- TURN/TLS on 443 is normally bundled in all three managed services (LiveKit Cloud, RealtimeKit on Cloudflare TURN, Daily), but this was not confirmed from a page in this session.

### Gaps
- No 2025–2026 vendor page found that documents iOS Safari-specific limitations for LiveKit or Daily. Test on real iPhones (Safari, low-power mode, switching Wi-Fi to 4G).
- TURN-over-TCP/TLS-443 inclusion not verified for LiveKit Cloud and Daily in this session.

---

## 4. Access control: server-signed short-lived per-user token with roles; blocking one account on two devices

### Takeaway
LiveKit is the best fit: our server signs a JWT with per-user publish/subscribe rights, and a second join with the same identity automatically kicks the first. RealtimeKit issues tokens through its REST API (default validity 100 days) and allows multiple devices per participant, so blocking needs our own logic. Daily has role/permission controls; the duplicate-device behaviour was not confirmed.

### Cited Findings
- LiveKit: tokens are JWTs "signed with your API secret to prevent forgery", must be generated on a backend; default TTL 6 hours in most server SDKs; expiry "only impacts the initial connection, and not subsequent reconnects." — [LiveKit tokens and grants](https://docs.livekit.io/frontends/authentication/tokens/)
- LiveKit grants: `roomJoin`, `roomAdmin`, `roomRecord`, `canPublish` (default true), `canPublishData`, `canPublishSources` (camera, microphone, screen_share…), `canSubscribe` (default true), `hidden`, etc. "Omitted publish and subscribe permissions are granted by default", so set `canPublish:false` explicitly for viewers. — [LiveKit tokens and grants](https://docs.livekit.io/frontends/authentication/tokens/)
- LiveKit: identity "must be unique to each participant"; the server disconnects other participants using that identity (disconnect reason `DUPLICATE_IDENTITY`), leaving only the most recent joiner. — [LiveKit participants docs](https://docs.livekit.io/intro/basics/rooms-participants-tracks/participants/); [LiveKit connect docs](https://docs.livekit.io/home/client/connect) (via search summary)
- RealtimeKit: backend calls the REST API with a Cloudflare API token to create a meeting and add a participant; the API returns a participant auth token for the client; roles come from reusable presets (e.g. `webinar_presenter`, `webinar_viewer`). — [RealtimeKit overview](https://developers.cloudflare.com/realtime/realtimekit/); [RealtimeKit webinar docs](https://developers.cloudflare.com/realtime/realtimekit/webinar/)
- RealtimeKit: auth tokens are valid "100 days from when it is issued" by default, custom window max 100 days; a participant "can be represented by multiple peers if the user joins the same meeting from different devices or tabs." — [RealtimeKit FAQ](https://developers.cloudflare.com/realtime/realtimekit/faq/)
- Daily: room-level default `permissions` for non-owners: `canSend` (video, audio, screenVideo, screenAudio), `canAdmin` (participants, streaming, transcription), `hasPresence`; `eject_at_room_exp` ends a meeting at room expiry. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)
- Daily: device access can be limited via the `is_owner` meeting token property so only owners use camera/mic. — [Daily scaling calls guide](https://docs.daily.co/guides/scaling-calls) (via search summary)
- Raw SFU: "Your application authenticates users and authorizes every SFU request." — [Realtime SFU introduction](https://developers.cloudflare.com/realtime/sfu/introduction/)

### Inferences
- With LiveKit, using our user ID as the identity gives "one device per account" for free; with RealtimeKit or Daily we would check a "currently in session" flag in our DB (via join webhooks) and kick the older connection via API.
- RealtimeKit's 100-day default token life is long for paid content; we should set a short validity window per session.

### Gaps
- Daily meeting-token fields (expiry, per-user `canSend`, `user_id`) and what Daily does on a duplicate `user_id` were not fetched; check docs.daily.co meeting-tokens reference.

---

## 5. Attendance: join/leave webhooks or API

### Takeaway
All three managed services push signed join/leave events we can store in our own Postgres; LiveKit and Daily document them clearly, and both say delivery can duplicate or fail, so we must de-duplicate.

### Cited Findings
- LiveKit webhooks: `room_started`, `room_finished`, `participant_joined`, `participant_left`, `participant_connection_aborted`, `track_published`, `egress_started/updated/ended`, etc.; signed JWT in the Authorization header containing a sha256 hash of the payload; "there are no guarantees around delivery"; retries several times. — [LiveKit webhooks](https://docs.livekit.io/home/server/webhooks/)
- RealtimeKit: "Receive signed meeting, participant, and recording events in your backend." — [RealtimeKit overview](https://developers.cloudflare.com/realtime/realtimekit/); [RealtimeKit webhooks](https://developers.cloudflare.com/realtime/realtimekit/webhooks/)
- Daily webhooks: `meeting.started`, `meeting.ended`, `participant.joined`, `participant.left`, waiting-room and streaming events; webhooks are a paid-plans feature; Daily advises de-duplicating join/leave on event type + `session_id`. — [Daily webhook events](https://docs.daily.co/reference/rest-api/webhooks/events); [Daily webhooks overview](https://docs.daily.co/reference/rest-api/webhooks) (via search summary)
- Raw SFU: no presence protocol; "The SFU does not supply a room-presence protocol." — [Realtime SFU introduction](https://developers.cloudflare.com/realtime/sfu/introduction/)

### Inferences
- LiveKit's `participant_left` fires after cleanup, so session length = left − joined is usable for attendance minutes.
- "Paid plans only" for Daily webhooks likely means a card on file / pay-as-you-go account; confirm.

### Gaps
- Exact RealtimeKit event names for participant join/leave (older Dyte-era list at [docs.realtime.cloudflare.com webhook events](https://docs.realtime.cloudflare.com/guides/capabilities/webhooks/webhook-events) was not fetched).

---

## 6. India: servers in India, data residency, latency

### Takeaway
LiveKit Cloud and Daily both have a Mumbai media region (LiveKit can pin a project to India on request); Cloudflare runs its SFU in every Cloudflare data centre with automatic nearest-site routing. No independent India latency measurements were found.

### Cited Findings
- LiveKit: an `india` region group (Mumbai, South India); region pinning keeps realtime traffic in a region group but must be enabled by LiveKit support; agents deployable in ap-south (Mumbai). — [LiveKit regions and endpoints](https://docs.livekit.io/deploy/admin/regions/endpoints); [LiveKit region pinning](https://docs.livekit.io/deploy/admin/regions/region-pinning.md) (via search summary)
- LiveKit field guide warns that if the India data centre is down, pinned calls cannot fail over elsewhere. — [LiveKit field guide on India data sovereignty](https://livekit.com/field-guides/guide/support-india-data-sovereignty) (via search summary; the exact guide carrying this warning is uncertain)
- Cloudflare: "every metal in Cloudflare's network runs our SFU/TURN/STUN services"; clients reach the nearest site through anycast/BGP; footprint over 330 locations. — [Cloudflare TURN/SFU product page](https://www.cloudflare.com/products/turn-sfu/); [Cloudflare Calls launch blog (2022, pre-2025)](https://blog.cloudflare.com/announcing-cloudflare-calls/)
- Cloudflare SFU: "your application does not deploy SFU servers or select an SFU region." — [Realtime SFU introduction](https://developers.cloudflare.com/realtime/sfu/introduction/)
- Daily: `geo` room property includes `ap-south-1` (Mumbai) among 10 regions. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)

### Inferences
- For Indian phone users, all three should have a media server in India; Cloudflare's model cannot be pinned to India (no region selection), which may matter if strict data residency is ever required.

### Gaps
- No 2025–2026 third-party latency reports from India for any of the three. Cloudflare's specific Indian cities were not verified in this session.

---

## 7. Web SDK: React / Next.js, prebuilt UI vs build-your-own, own watermark

### Takeaway
RealtimeKit and Daily offer the most "ready-made" UI (UI Kit / Daily Prebuilt). LiveKit is mainly build-your-own with React components. Raw SFU has no SDK UI at all.

### Cited Findings
- RealtimeKit: Web SDKs for React, Angular, vanilla JS and WebComponents plus mobile SDKs; a UI Kit with prebuilt setup screen, participant grid, media controls, chat and polls; a Core SDK to build every screen yourself. — [Cloudflare blog](https://blog.cloudflare.com/introducing-cloudflare-realtime-and-realtimekit/); [RealtimeKit overview](https://developers.cloudflare.com/realtime/realtimekit/)
- RealtimeKit recording has an "Add Watermark" option. — [RealtimeKit recording guide](https://developers.cloudflare.com/realtime/realtimekit/recording-guide/)
- Daily Prebuilt features configurable per room: prejoin camera/mic check, People UI, hand raising, screen share, captions button. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)
- LiveKit composite recording layouts are custom web pages, so a watermark can be drawn into the recording template. — [LiveKit egress overview](https://docs.livekit.io/home/egress/overview/)

### Inferences
- An on-screen per-user watermark (e.g. learner phone/ID) in the live player is a plain HTML overlay on top of the video element in any custom UI; this is easiest with LiveKit/RealtimeKit Core/daily-js custom UIs, harder inside an iframe-style prebuilt UI.

### Gaps
- LiveKit React components package and Daily's React library were not fetched in this session; confirm Next.js App Router compatibility (client components only) during the 1-day test.

---

## 8. Host tools: screen share, mute all, remove participant, raise hand

### Takeaway
RealtimeKit (UI Kit + webinar stage) and Daily Prebuilt give a usable host UI out of the box; LiveKit gives server APIs/permissions but we build the host screen; raw SFU gives nothing.

### Cited Findings
- RealtimeKit webinars: viewers request to join the stage; presenters with "Accept Requests" accept or reject; accepted viewers can then publish audio/video; "UI Kit handles this by default." — [RealtimeKit webinar docs](https://developers.cloudflare.com/realtime/realtimekit/webinar/)
- RealtimeKit livestreaming: hosts on a virtual stage; viewers can use chat or raised hand to ask to join. — [RealtimeKit livestreaming docs](https://developers.cloudflare.com/realtime/realtimekit/core/livestreaming) (via search summary)
- Daily: `enable_hand_raising` for Prebuilt hand raising; `canAdmin: participants` lets a participant manage others; `enable_screenshare`. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)
- LiveKit: `roomAdmin` grant to "Moderate a room"; `canPublishSources` to limit what a participant may share. — [LiveKit tokens and grants](https://docs.livekit.io/frontends/authentication/tokens/)

### Inferences
- With LiveKit, "let a few viewers talk later" = our server updates that participant's permission to `canPublish: true`; the UI for raise-hand/approve is ours to build.

### Gaps
- Exact "mute all" / "remove participant" controls in RealtimeKit UI Kit and Daily Prebuilt not confirmed page by page.

---

## 9. Portability and lock-in: open source, self-host later

### Takeaway
LiveKit is the only one where the same client and server code can later run on our own servers (open-source server, self-hostable). RealtimeKit and Daily are proprietary; raw SFU uses standard WebRTC but Cloudflare's own HTTP API.

### Cited Findings
- LiveKit can be self-hosted; "If you're self-hosting LiveKit, egress must be deployed separately." — [LiveKit egress overview](https://docs.livekit.io/home/egress/overview/)
- Dyte SDKs "are now in maintenance mode and will no longer receive feature updates or bug fixes"; migration to RealtimeKit is mostly renaming packages, components, hooks and classes. — [Dyte SDK migration guide](https://docs.dyte.io/guides/realtimekit-migration/sdk-guide) (via search summary)
- Daily's open-source project is Pipecat (voice-AI framework, BSD-2), not the video SFU. — [TechCrunch, 29 Oct 2026](https://techcrunch.com/2026/10/29/deepgram-acquires-pipecat-maker-daily-to-bolster-its-voice-ai-infrastructure/); [The Next Web](https://thenextweb.com/news/deepgram-daily-acquisition-pipecat-open-source)

### Inferences
- LiveKit Cloud → self-hosted LiveKit on AWS Mumbai is the clearest exit path if costs grow (the "Own, self-hosted LiveKit on AWS" option in the user's list).

### Gaps
- LiveKit server licence (Apache 2.0 per common knowledge) not verified from a page in this session.

---

## 10. Vendor stability: age, funding, acquisitions, shutdown history, uptime/SLA, support

### Takeaway
LiveKit is well funded and growing (unicorn in Jan 2026) but its focus is voice AI. RealtimeKit is backed by Cloudflare (public company) but is young and recently left beta. Daily was bought by Deepgram on 29 Oct 2026; Deepgram says existing products continue, but this is a change-of-owner risk.

### Cited Findings
- LiveKit: $100M Series C at $1B valuation on 22 Jan 2026, led by Index Ventures with Salesforce Ventures, Altimeter, Redpoint and others. — [TechCrunch](https://www.techcrunch.com/2026/01/22/voice-ai-engine-and-openai-partner-livekit-hits-1b-valuation/); [LiveKit blog](https://livekit.com/blog/livekit-series-c)
- LiveKit: a $40M Series C-1 on 3 Aug 2026 at $1.45B is reported only by Forge Global (third party, unconfirmed). — [Forge Global](https://forgeglobal.com/livekit_ipo/)
- LiveKit: 99.99% uptime listed on every plan; support SLA only on Enterprise; Ship/Scale support is community + email. — [LiveKit pricing](https://livekit.com/pricing)
- Cloudflare RealtimeKit: launched 9 Apr 2025 as closed beta; Dyte team "joined Cloudflare to accelerate the development of RealtimeKit"; SFU and TURN declared GA the same day. — [Cloudflare blog](https://blog.cloudflare.com/introducing-cloudflare-realtime-and-realtimekit/); acquisition headline also in [Venture Intelligence](https://news.ventureintelligence.com/private-equity/multimedia-integration-s'ware-maker-dyte-acquired-by-cloudflare) (third party, no deal terms)
- Dyte customers: SDKs moved to maintenance mode with a rename-style migration to RealtimeKit; no special pricing for former Dyte customers found. — [Dyte SDK migration guide](https://docs.dyte.io/guides/realtimekit-migration/sdk-guide)
- RealtimeKit incidents: a June 2026 "RealtimeKit performance issues" incident; a minor incident where recordings stayed in an invoked state, resolved in about 39 minutes. — [Cloudflare community thread](https://community.cloudflare.com/t/realtimekit-performance-issues/932539); [Pulsetic Cloudflare status mirror](https://pulsetic.com/status/cloudflare/incidents/170217/) (third party)
- RealtimeKit post-meeting transcription went GA on 8 Jun 2026. — [Cloudflare changelog](https://developers.cloudflare.com/changelog/post/2026-06-08-realtimekit-post-meeting-transcription-ga/)
- One developer's LinkedIn post says they were billed during the beta and Cloudflare later refunded it (anecdotal). — [LinkedIn](https://sg.linkedin.com/in/kyx2410)
- Daily: Deepgram announced on 29 Oct 2026 that it is acquiring Daily; price not disclosed; Pipecat stays open source. — [TechCrunch](https://techcrunch.com/2026/10/29/deepgram-acquires-pipecat-maker-daily-to-bolster-its-voice-ai-infrastructure/)
- Daily: Deepgram/Daily state existing customers should see no disruption and Deepgram will continue to sell, support and develop existing products including WebRTC infrastructure and cross-platform libraries; Kwindla Hultman Kramer becomes Deepgram's Head of Open Source. — [Deepgram blog](https://deepgram.com/blog/daily-pipecat-deepgram); [Unite.AI](https://www.unite.ai/deepgram-acquires-daily-commits-to-keeping-pipecat-open-source/) (both via search summary, not fetched in full)
- Daily funding: $40M Series B in Nov 2021 (pre-2025 source). — [TechCrunch 2021](https://techcrunch.com/2021/11/10/daily-grabs-another-40m-so-developers-can-add-video-audio-features-to-any-product/). A 2025 ~$45M raise is reported only by one secondary blog. — [BlogGeek.me](https://bloggeek.me/future-video-api-ai/) (third party; totals conflict with [Sacra](https://sacra.com/c/daily-co) at $62.1M)
- Daily product shutdown history: Daily sunset its hosted "Daily Bots" product in 2025 and replaced it with Pipecat Cloud. — [BlogGeek.me](https://bloggeek.me/future-video-api-ai/) (third party)
- Daily support: free developer support (email, Discord, best effort); enterprise support with SLAs is "Talk to us"; no uptime figure on the pricing page. — [Daily Video SDK pricing](https://www.daily.co/pricing/video-sdk/)

### Inferences
- All three vendors are now steering toward voice AI agents; plain "one teacher, many students" video is a secondary use case for each, so price/plan changes aimed at AI could hit us.
- Daily under Deepgram (a speech-AI company) has the highest owner-change risk of the three in 2027.

### Gaps
- Cloudflare RealtimeKit SLA and support tiers for pay-as-you-go accounts not found.
- Daily's post-acquisition roadmap for the video SDK and Prebuilt specifically not found.

---

## 11. Concurrency limits per room and per plan

### Takeaway
LiveKit Ship allows 1,000 concurrent connections per project (Scale 5,000). Daily defaults to 200 per room, 1,000 for "large calls", 100,000 with interactive live streaming, the last two after contacting them. RealtimeKit's limits were not found.

### Cited Findings
- LiveKit concurrent end-user/agent connections: Build 100, Ship 1,000, Scale 5,000; Enterprise custom with annual commitment. — [LiveKit pricing](https://livekit.com/pricing); [LiveKit quotas and limits](https://docs.livekit.io/home/cloud/quotas-and-limits/)
- LiveKit: max participants per room not stated; "New operations of the affected type fail until capacity frees up." — [LiveKit quotas and limits](https://docs.livekit.io/home/cloud/quotas-and-limits/)
- Daily: `max_participants` default 200; "Contact us" to go above 200. — [Daily room config reference](https://docs.daily.co/reference/rest-api/rooms/get-room)
- Daily large calls: "up to 1,000 active participants" with all cameras on. — [Daily large real-time calls](https://docs.daily.co/guides/scaling-calls/large-real-time-calls)
- Daily interactive live streaming: up to 25 participants with devices on and 100,000 watching in real time (<400 ms); "Contact us to enable 100,000 participant support"; calls over 1,000 should be set up as interactive live streams. — [Daily ILS docs](https://docs.daily.co/guides/scaling-calls/interactive-live-streaming-rtmp-output); [Daily blog, 15,000 → 100,000 participants (likely pre-2025)](https://www.daily.co/blog/introducing-15-000-person-large-calls/)
- RealtimeKit: launch post says it can scale to "millions of concurrent participants" (marketing claim); SDK has a configurable `maxActiveParticipantsCount`. — [Cloudflare blog](https://blog.cloudflare.com/introducing-cloudflare-realtime-and-realtimekit/); [RealtimeKit participants API reference (preview docs)](https://codex-container-api-docs.previews.developers.cloudflare.com/realtime/realtimekit/core/api-reference/rtkparticipants/index.md)

### Inferences
- 100 viewers fits all three without asking. 300–1,000 needs a Daily sales conversation; 1,000+ needs LiveKit Scale or an exception.

### Gaps
- RealtimeKit per-meeting and per-webinar viewer limits: the FAQ lists these questions but the answers were not available (old FAQ URL now redirects). Ask Cloudflare.

---

## 12. Developer sentiment 2025–2026

### Takeaway
Little independent 2025–2026 discussion was found for any of the three; what exists is mostly changelogs, status incidents and vendor-written comparisons. Treat sentiment as "unknown" and rely on a hands-on test.

### Cited Findings
- A 2026 vendor comparison notes LiveKit Cloud bandwidth at $0.10–$0.12/GB versus raw hosting bandwidth of about $0.001–$0.09/GB (third-party, agency blog). — [Forasoft](https://www.forasoft.com/blog/article/livekit-vs-agora-cost-analysis)
- A third-party tracker reports LiveKit "private links" are unavailable on Build/Ship and cost $50/link + $0.10/GB on Scale/Enterprise (Sept 2026; unverified). — [usagepricing.com](https://www.usagepricing.com/blueprint/activity/livekit-2026-09-20-private-links-add-on)
- LiveKit community forum threads exist on duplicate `egress_ended` webhooks and on agent join latency at ~50 concurrent users on Scale (titles only seen). — [LiveKit community: duplicate egress](https://community.livekit.io/t/duplicate-egress-triggered-for-a-room-duplicate-egress-ended-webhooks-before-room-ended-and-no-way-to-tell-which-egress-instance-sent-them/1339); [LiveKit community: agent latency](https://community.livekit.io/t/agent-join-latency-spikes-at-50-concurrent-users-on-scale-plan/261)
- RealtimeKit: breaking Web Core 2.0.2 release; iOS freeze fix after rejoin + stop screenshare; legacy media engine removed with users told to contact support. — [RealtimeKit release notes](https://developers.cloudflare.com/realtime/realtimekit/release-notes); [RealtimeKit notice board](https://developers.cloudflare.com/realtime/realtimekit/release-notes/notice-board) (via search summary)

### Inferences
- Duplicate webhooks (LiveKit forum, Daily docs) confirm our attendance handler must be idempotent, matching the project's existing webhook rule.

### Gaps
- No Reddit or Hacker News threads from 2025–2026 about RealtimeKit or Daily video quality were found in this session.
