# India-based managed live video services: 100ms, VideoSDK.live, EnableX

Research date: 17 December 2026. Prices were read from the live vendor pages on that date unless noted. Neither the 100ms page nor the VideoSDK page shows a "last updated" date. EnableX's own site (enablex.io and developer.enablex.io) refused every automated fetch (HTTP 403), so EnableX prices come from search snippets of its page and from third-party listings, and are marked as such.

Usage used for every sum below: 1 host, N viewers, 60 minutes, 4.33 sessions a month (52 a year). The yearly figure is the monthly figure times 12. ₹88 = $1. GST is left out.
- Everyone in the call: (N+1) x 60 x 4.33 participant-minutes = 26,240 (N=100), 78,200 (N=300), 130,160 (N=500), 260,060 (N=1,000) a month.
- Watch-only stream: N x 259.8 viewer-minutes = 25,980 / 77,940 / 129,900 / 259,800 a month, plus about 260 host minutes.
- Recording: about 260 composite minutes a month.
- All three vendors charge per minute. None of the pricing pages read shows a separate bandwidth or GB charge, so the 300 GB a month of viewer data adds no line item for these vendors (unlike bandwidth-billed vendors such as LiveKit Cloud).

## 1. Price lists and worked monthly and yearly cost (100 / 300 / 500 / 1,000 viewers)

### Takeaway
At 100 viewers, all three cost about $0.004 per participant-minute when everyone is in the call, which comes to about ₹5,700–9,600 a month. 100ms is cheapest at small sizes because it gives 10,000 free conferencing minutes and 10,000 free live-streaming minutes every month. Watch-only HLS streaming costs about a quarter to a third as much at 1,000 viewers (about ₹24–26k a month against about ₹88–92k), but adds several seconds of delay. EnableX publishes no price above 50 participants, so it needs a custom quote.

### Cited Findings
**100ms (official pricing page, read 17 Dec 2026)**
- Free plan, included minutes every month: Conferencing 10,000; Live Streaming 10,000; Encoding 1,000; Recording 300; External Streaming (RTMP out) 300; Live Transcription 300 — [100ms pricing](https://www.100ms.live/pricing)
- Pay-As-You-Grow rates after the included minutes: Conferencing $0.004/min per participant; Live Streaming $0.0012/min per viewer; Encoding $0.04/min; Recording $0.0135/min; RTMP out $0.04/min; Live Transcription $0.017/min; audio-only use gets 75% off — [100ms pricing](https://www.100ms.live/pricing)
- The page has an SD/HD toggle but shows no separate SD or HD rates — [100ms pricing](https://www.100ms.live/pricing)
- Custom plan: discounts above $5,000 a month of usage, plus up to 50% off for teams moving from more than 50 Zoom licences. No minimum commitment is listed — [100ms pricing](https://www.100ms.live/pricing)
- Support packages: Developer is "Free, or 5% of MRR per month, whichever is greater"; Premium is $1,500 or 5% of MRR; Enterprise is $2,500 or 8% of MRR. The uptime SLA is 99.99% on all three tiers. Developer support is best effort; Premium and Enterprise give a 1-hour Sev-1 response around the clock, plus service credits — [100ms pricing](https://www.100ms.live/pricing)
- Noise cancellation costs $0 up to 299 min a month and $100 a month from 300 to 49,999 min — [100ms pricing](https://www.100ms.live/pricing)
- No INR prices are shown — [100ms pricing](https://www.100ms.live/pricing)

**VideoSDK.live (official pricing page, read 17 Dec 2026)**
- Plans: Free ($20 credit on sign-up, with no monthly free minutes stated); Pay-As-You-Go ("usage-based prepaid billing", "No minimums. No expiration."); Enterprise (custom) — [VideoSDK pricing](https://www.videosdk.live/pricing)
- Audio/video calling per participant-minute: audio $0.001; HD 720p $0.004; Full HD 1080p $0.009; 2K $0.016 — [VideoSDK pricing](https://www.videosdk.live/pricing)
- Interactive live streaming per viewer-minute: voice $0.0005; HD $0.002; Full HD $0.0045. "RTMP Out included" — [VideoSDK pricing](https://www.videosdk.live/pricing)
- HLS live streaming per viewer-minute: HD $0.001, Full HD $0.001. HLS encoding: HD $0.04 and Full HD $0.08 per livestream minute — [VideoSDK pricing](https://www.videosdk.live/pricing)
- Recording: 720p composite $0.015 per recorded minute; 1080p composite $0.03; per-participant recording $0.006; per track $0.001. Storage on VideoSDK costs $0.003 per minute stored per month — [VideoSDK pricing](https://www.videosdk.live/pricing)
- Concurrency add-on packs at $20 a month each: "100 hosts", "200 viewers", "10 recordings", "10 HLS encoding units", "10 RTMP streams". The page does not say what concurrency is included by default — [VideoSDK pricing](https://www.videosdk.live/pricing)
- SLA: 99.90% on Free, 99.99% on Pay-As-You-Go, custom on Enterprise. Pay-As-You-Go gets ticket support; a Slack channel and 24/7 phone support are paid add-ons with no price shown. The currency selector shows USD only; no INR — [VideoSDK pricing](https://www.videosdk.live/pricing)

**EnableX (official page could not be fetched; figures from search snippets and third parties)**
- Video is billed per participant per minute, with "no setup fees, per-seat charges, or minimum commitments". The default room limit is 12 active video participants, with larger rooms on enterprise plans. RTMP streaming to YouTube or Facebook is billed per minute on top of the call charge. Media stored more than 72 hours is billed. These points come from a search-engine summary of the official page; the rate cell itself was not visible — [EnableX Video API pricing (official, via search snippet)](https://www.enablex.io/cpaas/pricing/video-api)
- $0.004/participant/minute for calls of up to 50 participants; "Custom pricing" above 50; SIP $0.005/min. Page metadata is dated 2026-07-06 (third party) — [SoftwareFinder](https://softwarefinder.com/collaboration-productivity-software/enablex-webrtc-video-api)
- SpotSaaS (third party, undated) shows the same $0.004, plus recording at "$0.01 per participant-minute" and transcoding at $0.01/min, with a room size of up to 50 — [SpotSaaS via search](https://www.spotsaas.com/product/enablex-face-ai/pricing). FitGap (third party) gives $0.003 instead — [FitGap](https://us.fitgap.com/products/003563/enablex-programmable-cloud). The sources disagree; none is authoritative.
- TechBloat (third party) mentions volume discounts at 100,000+ minutes a month and says rooms above 50 need sales — [TechBloat](https://www.techbloat.com/software/enablex-video-api/)

**Delay (latency) of the stream modes**
- 100ms's own blog says standard HLS is about 30–60 s and Low-Latency HLS is about 3 s or less. This is a general explainer, not a measured 100ms product figure — [100ms blog](https://www.100ms.live/blog/hls-low-latency-streaming)
- VideoSDK's HLS docs give about 5–6 s for its HLS — [VideoSDK HLS docs](https://docs.videosdk.live/ios/guide/interactive-live-streaming/integrate-hls/overview). VideoSDK says its WebRTC-based Interactive Live Streaming has sub-second delay (vendor marketing article) — [VideoSDK developer hub](https://www.videosdk.live/developer-hub/hls/hls-low-latency)

### Inferences
All sums use the cited rates and the usage above. "Free" means the monthly included minutes have been taken off. 100ms's free minutes are shown on the Free plan, and the Pay-As-You-Grow rates are labelled "after included minutes"; I have assumed the included minutes also apply on Pay-As-You-Grow. Confirm this with 100ms.

**A. Everyone in the call (WebRTC room, 720p)**

| Viewers | 100ms (10k free min) | VideoSDK HD $0.004 + recording $0.015 | EnableX at $0.004 (indicative only, above 50 is custom) |
|---|---|---|---|
| 100 | $64.96/mo (₹5,716) · $779.52/yr (₹68,598) | $108.86/mo (₹9,580) · $1,306.32/yr (₹1,14,956) | $104.96/mo (₹9,236) + recording · ~$1,260/yr (₹1,10,838) |
| 300 | $272.80/mo (₹24,006) · $3,273.60/yr (₹2,88,077) | $316.70/mo (₹27,870) · $3,800.40/yr (₹3,34,435) | $312.80/mo (₹27,526) · ~$3,754/yr (₹3,30,317) |
| 500 | $480.64/mo (₹42,296) · $5,767.68/yr (₹5,07,556) | $524.54/mo (₹46,160) · $6,294.48/yr (₹5,53,914) | $520.64/mo (₹45,816) · ~$6,248/yr (₹5,49,796) |
| 1,000 | $1,000.24/mo (₹88,021) · $12,002.88/yr (₹10,56,253) | $1,044.14/mo (₹91,884) · $12,529.68/yr (₹11,02,612) | $1,040.24/mo (₹91,541) · ~$12,483/yr (₹10,98,494) |

- 100ms recording (260 min) fits inside the 300 free minutes, so it costs $0. Without free minutes it would be 260 x $0.0135 = $3.51 a month. If no free minutes applied at all, 100 viewers would cost $104.96 + $3.51 = $108.47 a month.
- 100ms Developer support, read literally ("5% of MRR, whichever is greater"), adds 5% to the bill: about $3 a month at 100 viewers and about $50 a month at 1,000. Confirm the wording with 100ms.
- EnableX recording, if the SpotSaaS "$0.01" is per recorded minute, adds about $2.60 a month. If it really is per participant-minute it would add about $262 a month at 100 viewers. This is ambiguous.

**B. Watch-only live stream (host in a room, viewers on HLS or interactive stream)**

| Viewers | 100ms HLS (viewers $0.0012 after 10k free; host, encoding and recording inside free) | VideoSDK HLS (viewers $0.001 + encoding $10.39 + host $1.04 + recording $3.90) | VideoSDK Interactive Live Streaming, low delay (viewers $0.002 + host + recording) |
|---|---|---|---|
| 100 | $19.18/mo (₹1,688) · $230.11/yr (₹20,250) | $41.31/mo (₹3,635) · $495.72/yr (₹43,623) | $56.90/mo (₹5,007) · $682.80/yr (₹60,086) |
| 300 | $81.53/mo (₹7,175) · $978.34/yr (₹86,094) | $93.27/mo (₹8,208) · $1,119.24/yr (₹98,493) | $160.82/mo (₹14,152) · $1,929.84/yr (₹1,69,826) |
| 500 | $143.88/mo (₹12,661) · $1,726.56/yr (₹1,51,937) | $145.23/mo (₹12,780) · $1,742.76/yr (₹1,53,363) | $264.74/mo (₹23,297) · $3,176.88/yr (₹2,79,565) |
| 1,000 | $299.76/mo (₹26,379) · $3,597.12/yr (₹3,16,547) | $275.13/mo (₹24,211) · $3,301.56/yr (₹2,90,537) | $524.54/mo (₹46,160) · $6,294.48/yr (₹5,53,914) |

- 100ms HLS without free minutes, at 100 viewers: viewers $31.18 + encoding $10.39 + host $1.04 + recording $3.51 = $46.12 a month.
- VideoSDK's "200 viewers / $20 per month" concurrency pack may add cost at 300–1,000 viewers: about $100 a month if five packs were needed for 1,000 viewers. The default allowance is unknown.
- EnableX: no per-viewer HLS price was found. Its streaming appears to be RTMP out to YouTube or Facebook, billed per minute, so a watch-only EnableX setup could not be costed.
- In both modes, 100ms is cheapest up to about 500 viewers because of the free minutes. VideoSDK HLS is about $25 a month cheaper at 1,000 viewers. The differences are small next to a ₹ budget; the mode chosen (call vs HLS) matters far more than the vendor (about 3x).
- HLS delay of several seconds (VideoSDK documents about 5–6 s; 100ms's figure is not documented) means viewers cannot have a live back-and-forth. Live questions would need text chat or a switch into the WebRTC call ("bring on stage").

### Gaps
- 100ms: whether 720p is billed at the same $0.004 as SD (the toggle shows no HD rate); whether the free minutes continue on Pay-As-You-Grow; the meaning of "5% of MRR" for Developer support; the exact HLS delay. Ask 100ms sales.
- VideoSDK: concurrency included by default (viewers, hosts, recordings, HLS encoders) before $20 packs are needed; whether HLS mode can record the HLS output instead of paying for a separate composite recording.
- EnableX: the official current rate (blocked page), the price above 50 participants, the live-streaming viewer price, recording and transcoding prices. Ask EnableX for an INR quote for 101–1,001 participant rooms.
- No vendor showed INR billing on the pages read. EnableX's pricing page title mentions "Select Currency", so INR may exist (unverified).

## 2. Recording (built in, composite, straight to our own S3, extra cost)

### Takeaway
100ms and VideoSDK both offer built-in composite recording that can be written to our own AWS S3. 100ms sets this up in the dashboard (S3, GCP or Alibaba OSS). VideoSDK uses an `awsDirPath` setting with auto-start. EnableX records and composites too, but delivers files by FTP/SFTP/SCP; no direct-to-S3 option was confirmed.

### Cited Findings
- 100ms has three recording types: track, stream (per peer) and composite (one file of the whole room). Livestream recordings come as HLS VOD or per-layer MP4 — [100ms recordings overview](https://www.100ms.live/docs/get-started/v2/get-started/features/recordings/overview)
- 100ms can upload recordings to AWS S3, Google Cloud Storage or Alibaba OSS ("Self-storage", set in the template's Recording tab). Without it, recordings sit in 100ms storage for 15 days — [100ms storage configuration](https://www.100ms.live/docs/get-started/v2/get-started/features/recordings/recording-assets/storage-configuration)
- 100ms recording costs $0.0135/min after 300 free minutes a month — [100ms pricing](https://www.100ms.live/pricing)
- VideoSDK `autoStartConfig.recording` supports layouts (GRID/SPOTLIGHT/SIDEBAR), quality low/med/high, portrait or landscape, and an `awsDirPath` ("Your AWS S3 Bucket Path"). An `onFailure` "close-room" action ends the room if recording fails — [VideoSDK create-room API](https://docs.videosdk.live/api-reference/realtime-communication/create-room)
- VideoSDK webhook: when recordings are stored with your own storage credentials, `fileUrl` is null in the recording-stopped event — [VideoSDK user webhooks](https://docs.videosdk.live/api-reference/realtime-communication/user-webhooks)
- VideoSDK composite 720p costs $0.015/recorded min; storing on VideoSDK costs $0.003 per minute stored per month (avoided with own S3) — [VideoSDK pricing](https://www.videosdk.live/pricing)
- EnableX records automatically or on demand, captures each stream, then composites one MP4 or WebM file with several layouts — [EnableX tech specs (via search snippet)](https://developer.enablex.io/video/tech-specs.html); [EnableX blog on recording](https://www.enablex.io/insights/audio-video-recording-at-enablex/)
- EnableX recordings can be uploaded to the customer's server by FTP, SFTP or SCP — [dev.to EnableX recording article (third party)](https://dev.to/yashsrivastava176/enablex-video-api-and-sdk-video-call-recording-and-watermarking-1md2)

### Inferences
- For "one composite recording straight into our Mumbai S3 bucket", 100ms and VideoSDK both fit. 100ms is set once per template; VideoSDK is set per room.
- EnableX would need an SFTP endpoint or a copy job to reach S3, which is extra work.

### Gaps
- How 100ms and VideoSDK get write access to our bucket (IAM role or access keys), and whether a region (ap-south-1) can be chosen. Not in the pages read.
- Whether EnableX supports S3 upload directly.

## 3. Phone browsers (Android Chrome, iOS Safari), weak networks, TURN

### Takeaway
VideoSDK documents support for iOS Safari 12.1+ and Chrome 74+, and says mobile users can watch but not share their screen. 100ms has a known-issues page that includes an iOS Safari audio-to-earpiece bug. No support matrix was found for 100ms or EnableX. Adaptive quality and TURN details were not confirmed for any of the three.

### Cited Findings
- VideoSDK supports Chrome 74+, Safari 12.1+, Firefox 78 ESR+ and Edge 74+, plus iOS Safari from iOS 12.1. A newer version of the page adds third-party and in-app browsers that use WKWebView from iOS 14. "A mobile user can see a screen share (but only a call participant on desktop can share their screen)" — [VideoSDK device/browser support](https://docs.videosdk.live/docs/realtime-communication/see-also/device-browser-support)
- 100ms known issue: "In iOS Safari, the audio is at times routed to the phone earpiece instead of the speaker" (a workaround exists on the page) — [100ms known issues](https://100ms.live/docs/javascript/v2/how-to-guides/debugging/known-issues)
- 100ms's livestream recording output is HLS VOD "with adaptive bitrates" — [100ms recordings overview](https://www.100ms.live/docs/get-started/v2/get-started/features/recordings/overview)
- For context only, a different vendor: Agora does not recommend its Web SDK on iOS Safari because of known issues — [Agora browser support](https://docs.agora.io/en/api-reference/faq/product/browser_support)

### Inferences
- The host (camera plus slides) must use a desktop browser on VideoSDK. That is fine for us.
- HLS viewing on iPhone Safari uses the phone's built-in HLS player, which is usually the most robust option on patchy 4G (general knowledge, not vendor-confirmed).

### Gaps
- 100ms and EnableX official browser support lists; simulcast or adaptive bitrate in WebRTC mode for each vendor; whether TURN or TCP/TLS relay is included and priced. Not found in the pages read. Ask each vendor.

## 4. Access control (server-signed per-user token with role; block two devices)

### Takeaway
100ms gives the strongest server-side control: our server signs a JWT with `role`, `room_id` and `user_id`, and the role's permissions are set on the 100ms side. VideoSDK tokens only control join and moderation (`allow_join` / `ask_join` / `allow_mod`); publishing and screen share are not controlled by the token and must be enforced in our app. None of the three documents a built-in "one device per account" lock.

### Cited Findings
- 100ms auth tokens are JWTs from our token server. The payload includes role, room_id and user_id. Separate management tokens (HS256, built from the app access key and secret; a 24 h expiry in the example) authenticate REST calls — [100ms security and tokens](https://www.100ms.live/docs/javascript/v2/foundation/security-and-tokens)
- 100ms fires a `role.change.success` webhook (with previous_role) when a peer's role changes — [100ms webhook events](https://100ms.live/docs/server-side/v2/how-to-guides/configure-webhooks/webhook)
- VideoSDK permissions: `allow_join` (enter directly), `ask_join` (request entry), `allow_mod` (turn others' mic or camera on and off). "Publishing, screen sharing, recording… are not governed by tokens" — [VideoSDK authentication and token](https://docs.videosdk.live/python/guide/introduction/authentication-and-token); [VideoSDK auth API](https://docs.videosdk.live/api-reference/realtime-communication/authentication)
- EnableX: no token or role documentation could be read (site blocked).

### Inferences
- With VideoSDK, a viewer who changed the client code might be able to publish unless the room mode or server-side checks prevent it. Our "viewers watch only, some may talk" rule is safer on 100ms's server-defined roles.
- Blocking two devices could be built on 100ms or VideoSDK with join webhooks plus a remove-participant call (100ms's leave reasons include "peer kicked"). Our server would track one active peer per user.

### Gaps
- Whether any vendor rejects a second join with the same user_id; VideoSDK's server-side enforcement of a receive-only mode; EnableX's token and role model.

## 5. Attendance (join/leave webhooks or API)

### Takeaway
100ms and VideoSDK both send join and leave webhooks, so we can store attendance in our own database. EnableX was not confirmed.

### Cited Findings
- 100ms: `peer.join.success`, `peer.leave.success`, `peer.join.failure` and `peer.leave.failure`, with session_id and peer_id. `peer.leave.success` gained a `joined_at` field. Leave reasons include client request, peer kicked and websocket closed — [100ms webhook events](https://100ms.live/docs/server-side/v2/how-to-guides/configure-webhooks/webhook); [100ms release notes](https://www.100ms.live/docs/server-side/v2/changelog/release-notes)
- 100ms webhook signing is disputed: Hookdeck says payloads are not signed and a secret header should be used instead — [Hookdeck guide](https://hookdeck.com/webhooks/platforms/guide-to-100ms-webhooks-features-and-best-practices). APIs.io says an `X-100ms-Signature` HMAC header is used — [APIs.io schema](https://apis.io/schemas/100ms-live/100ms-live-webhook-event/). Neither is first-party; check the official docs.
- VideoSDK: a `participant-joined` webhook, plus session, recording, HLS and livestream events. The endpoint and event filters (exact names or regex such as `recording-*`) are set per room — [VideoSDK user webhooks](https://docs.videosdk.live/api-reference/realtime-communication/user-webhooks); [VideoSDK create-room](https://docs.videosdk.live/api-reference/realtime-communication/create-room)

### Inferences
- How webhooks are authenticated matters for our "webhooks are signature-checked" rule (CLAUDE.md). It must be confirmed for 100ms and VideoSDK before choosing.

### Gaps
- Whether HLS viewers (as opposed to WebRTC peers) appear in join/leave webhooks on 100ms or VideoSDK. HLS viewers may not be tracked as peers, which would weaken attendance in watch-only mode.
- EnableX webhooks.

## 6. India presence (media servers, data residency, latency, INR billing, support hours)

### Takeaway
100ms says it can keep data in India for enterprise customers. VideoSDK is headquartered in Surat and lists CERT-In as a compliance add-on. No vendor page read confirms a Mumbai media server region, and none of the vendor pages read shows INR billing.

### Cited Findings
- 100ms "can implement data residency in United States, Europe and India for enterprise customers. Contact sales" — [100ms security policy](https://www.100ms.live/docs/get-started/v2/get-started/security-and-privacy/100ms-policy-on-security-and-privacy)
- VideoSDK lists offices in San Francisco and Surat, India; "<80ms" global latency on Free and Pay-As-You-Go; and compliance add-ons including CERT-In, SOC 2 Type 2 and ISO 27001 (custom price) — [VideoSDK pricing](https://www.videosdk.live/pricing)
- EnableX (Singapore HQ, founded 2017) can be deployed on its cloud, on the customer's own data centre, or hybrid/on-prem — [CB Insights](https://www.cbinsights.com/company/enablex); [SlideShare EnableX deck (vendor)](https://www.slideshare.net/slideshow/enablex-videopptx/260099127)

### Gaps
- Media server regions with India points of presence for each vendor (VideoSDK region codes did not appear on the create-room page; 100ms regions were not found); support hours in IST; GST invoicing in INR. Ask each vendor.

## 7. Web SDK (React / Next.js, prebuilt UI vs custom, watermark)

### Takeaway
100ms has a maintained React SDK plus a prebuilt React UI kit (Roomkit). Both were published on npm on 10 Dec 2026. VideoSDK's React and JS SDKs were published on 1 Dec 2026. Both SDKs are under active release. EnableX's web SDK was not found on npm under the expected name.

### Cited Findings
- npm registry, checked 17 Dec 2026: `@100mslive/react-sdk` 0.13.4 and `@100mslive/roomkit-react` 0.6.4, both modified 2026-12-10; `@videosdk.live/react-sdk` 1.3.1 and `@videosdk.live/js-sdk` 1.3.3, both modified 2026-12-01; `enx-rtc-js` is not in the npm registry — [npm registry (npm view)](https://www.npmjs.com/package/@100mslive/react-sdk); [npm @videosdk.live/react-sdk](https://www.npmjs.com/package/@videosdk.live/react-sdk)
- VideoSDK recording and HLS accept a `templateUrl` (a custom layout page) and theme settings — [VideoSDK create-room](https://docs.videosdk.live/api-reference/realtime-communication/create-room)
- EnableX promotes recording with watermarking (third-party tutorial) — [dev.to EnableX watermarking](https://dev.to/yashsrivastava176/enablex-video-api-and-sdk-video-call-recording-and-watermarking-1md2)

### Inferences
- A watermark over the live video (the learner's ID) can be done on all three as a CSS overlay in our own UI. A watermark burned into the recording needs a custom recording template (VideoSDK `templateUrl`; 100ms custom composite layout not confirmed).
- Version 0.x on 100ms's React packages means the API surface can still change.

### Gaps
- Next.js server-side rendering notes for each SDK; EnableX's web SDK package name and release date.

## 8. Host tools (screen share, mute all, remove, raise hand, role change)

### Takeaway
There is indirect evidence only. 100ms supports role change and removing ("kicking") peers. VideoSDK supports moderator mic and camera control (`allow_mod`) and desktop screen share. A full host-UI feature check was not done.

### Cited Findings
- 100ms: `role.change.success` webhook; "peer kicked" leave reason — [100ms webhook events](https://100ms.live/docs/server-side/v2/how-to-guides/configure-webhooks/webhook)
- 100ms ships a prebuilt UI package (`@100mslive/roomkit-react`) — [npm](https://www.npmjs.com/package/@100mslive/roomkit-react)
- VideoSDK: `allow_mod` lets a participant toggle others' mic and camera; screen share is from desktop only — [VideoSDK auth](https://docs.videosdk.live/python/guide/introduction/authentication-and-token); [VideoSDK browser support](https://docs.videosdk.live/docs/realtime-communication/see-also/device-browser-support)

### Gaps
- Whether the prebuilt UIs include raise hand, mute all and "bring viewer on stage" for each vendor. Not verified in this pass.

## 9. Portability and lock-in

### Takeaway
100ms and VideoSDK are closed, hosted-only services; no self-host option was found. EnableX alone offers on-prem or hybrid deployment. Switching away from any of them means rewriting the client integration, because each has its own SDK.

### Cited Findings
- EnableX supports public cloud, on-premise and hybrid deployment — [SlideShare EnableX deck (vendor)](https://www.slideshare.net/slideshow/enablex-videopptx/260099127); [SoftwareReviews listing](https://softwarereviews.com/products/enablex-communication-apis/download/download_attachment?id=539507)

### Inferences
- If we keep our own thin `@/integrations/video-live` wrapper (as CLAUDE.md requires), moving vendor means rewriting the wrapper, the token endpoint and the UI. The data stays ours if recordings go to our own S3.

### Gaps
- No open-source media server from 100ms or VideoSDK was found (not exhaustively checked).

## 10. Vendor stability (age, funding, layoffs, pivots, SLA, support)

### Takeaway
100ms is the most established and best funded: founded in October 2020 by ex-Disney+ Hotstar engineers, about $24.5M raised (Accel; Alpha Wave Incubation led the March 2022 Series A). An unverified third-party profile says it is small but profitable. VideoSDK and EnableX are much smaller (about $1–1.2M raised each). No layoffs, acquisitions or shutdowns were found for any of the three in 2025–2026.

### Cited Findings
- 100ms raised a $20M Series A in March 2022, led by Alpha Wave Incubation, with Matrix Partners India, LocalGlobe, Accel and Strive. Its seed round was $4.5M (Accel, Oct 2021). Total raised is about $24.5M — [TechCrunch, 10 Mar 2022](https://techcrunch.com/2022/03/10/100ms-secures-20m-to-power-next-generation-of-live-video-apps). One aggregator search summary dated the Series A to "January 2026"; TechCrunch is authoritative, so treat that date as wrong.
- 100ms was founded in October 2020; CEO Kshitij Gupta was previously VP Engineering at Disney+ Hotstar — [100ms about](https://www.100ms.live/about); [Tracxn](https://tracxn.com/d/companies/100ms/__tJNwyoIFG_yvI_q--pfyTNs_QXEfxJVFJGZ5STE8tQo)
- 100ms revenue: about ₹19.1 cr in FY24 and about ₹16.6 cr in FY25 (down about 13%), with an FY25 profit after tax of about ₹1.9 cr. This is an unverified third-party profile, not filings — [Indian Startup Times](https://www.indianstartuptimes.com/startup-deep-dive/100ms-deep-dive/). GetLatka estimated $5.6M revenue for 2023 and $16.3M raised (third-party estimate) — [GetLatka](https://getlatka.com/companies/100ms)
- A search for 100ms layoffs, acquisition or shutdown in 2025 returned nothing about 100ms — [search: general 2025 layoff trackers, e.g. TechCrunch list](https://techcrunch.com/2025/12/22/tech-layoffs-2025-list/)
- VideoSDK raised a $1.2M seed from GVFL (Apr 2023) and joined Google for Startups Accelerator: AI First (Sept 2025). It has 11–50 staff (third party) — [VideoSDK seed blog](https://videosdk.live/blog/seed-round); [Entrepreneur India](https://india.entrepreneur.com/news-and-trends/video-sdk-secures-12-million-in-funding-from-gvfl-ltd/450341); [CB Insights](https://www.cbinsights.com/company/video-sdk/financials); [FundedIQ](https://fundediq.co/video-sdk-videosdk-live-funding/)
- EnableX (formerly vCloudx) is a Singapore company founded in 2017. PitchBook lists $1M seed and 68 employees; CB Insights lists an Angel round with no amount. A 2021 press piece claimed 10x revenue growth in FY2020–21 (no figures) — [CB Insights](https://www.cbinsights.com/company/enablex); [PitchBook](https://pitchbook.com/profiles/company/467753-95); [UC Today](https://uctoday.com/enablex-io-achieves-incredible-10x-revenue-growth)
- SLAs: 100ms 99.99% on all support tiers (service credits only on Premium at $1,500+ a month and Enterprise) — [100ms pricing](https://www.100ms.live/pricing). VideoSDK 99.99% on Pay-As-You-Go — [VideoSDK pricing](https://www.videosdk.live/pricing)

### Inferences
- 100ms's falling revenue but positive profit (if true) suggests a lean, cost-cut company rather than one in hyper-growth. Its SDKs are still being released (npm, Dec 2026), so it is not abandoned.
- VideoSDK's small funding and team raise long-term shutdown risk. It is very active (frequent releases, AI-agent push), but the AI pivot could pull focus from classic live classes.
- EnableX looks stable but small. Its CPaaS focus (SMS, WhatsApp, voice) means video is one of many products.

### Gaps
- VideoSDK and EnableX revenue; any 2025–2026 layoffs, which none of the searches found. Not confirmed from filings.

## 11. Developer sentiment (2025–2026)

### Takeaway
Independent sentiment is thin. EnableX has the most reviews (G2 4.6/5 from 189), with praise for support and complaints about missing features, documentation and occasional slow responses. VideoSDK reviews are few and mostly old, and many comparison pages on the web are written by VideoSDK itself. No useful Reddit threads were found.

### Cited Findings
- EnableX on G2: 4.6/5 from 189 reviews. Pros: easy-to-reach support. Cons: missing features (background effects, chat), price, documentation (cited in 9 reviews), occasionally slow responses — [G2 EnableX reviews](https://www.g2.com/products/enablex-programmable-cloud/reviews)
- SoftwareFinder (third party, July 2026) lists EnableX cons as "support gaps can slow down problem resolution" and "limited reporting options" — [SoftwareFinder](https://softwarefinder.com/collaboration-productivity-software/enablex-webrtc-video-api)
- VideoSDK: G2 reviews are sparse (2021–2023), with support praised. Capterra has 23 reviews, all positive — [G2 VideoSDK](https://g2.com/products/video-sdk/reviews?page=2); [Capterra VideoSDK](https://www.capterra.com/p/232476/VideoSDKlive/)
- Most "100ms vs LiveKit" and "LiveKit alternative" pages are published by VideoSDK and always rank VideoSDK first; treat them as marketing — [VideoSDK 100ms vs LiveKit](https://www.videosdk.live/100ms-vs-livekit). An independent 2026 guide points to LiveKit for self-hosting and no lock-in, and to Agora or 100ms for webinar or event use — [PkgPulse 2026](https://www.pkgpulse.com/guides/livekit-vs-agora-vs-100ms-real-time-video-audio-sdks-2026)

### Gaps
- No 100ms G2 data or Reddit threads from 2025–2026 were found; GitHub issues for the 100ms and VideoSDK web SDKs were not reviewed.
