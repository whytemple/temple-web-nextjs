# Agora, ZEGOCLOUD and Tencent RTC (TRTC) as managed live-class video for our website

Research date: 17 December 2026. Usage model used for every number: 1 host (camera + screen share), N viewers, 60-minute session, 4.33 sessions a month. Minutes per viewer per month = 60 x 4.33 = 259.8. Host minutes = 260 a month. Recording = 260 minutes a month. Rate: ₹88 per US$. GST not included. All prices are list prices in USD unless marked CNY.

## 1. Current price lists: resolution tiers, aggregate resolution, audience rates, free minutes, minimums, recording, CDN

### Takeaway
Agora and TRTC publish the same headline rates: $0.99 audio, $3.99 HD and $8.99 Full HD per 1,000 minutes. Both price a viewer on the **sum** of the pixels they receive, so camera plus a 720p screen share moves a viewer into the Full HD tier, which costs 2.25 times as much. Only Agora has a cheaper watch-only audience rate ($1.99 HD). ZEGOCLOUD's public USD price list is thin ($3.99 video call; a "$0.39" live streaming figure nobody explains). Its own docs bill **per stream** rather than by summed pixels, and the most detailed rate card on its docs is in CNY.

### Cited Findings
**Agora (list prices, per 1,000 minutes, charged per participant)**
- Video Calling, and the Ultra-Low Latency audience in live streaming: Audio $0.99, HD $3.99, Full HD $8.99, 2K $15.99, 2K+ $35.99. The Low Latency watch-only audience in live streaming pays Audio $0.59, HD $1.99, Full HD $4.59, 2K $7.99, 2K+ $17.99. — [Agora RTC pricing](https://www.agora.io/en/pricing/agora-rtc/)
- The docs call these two audience types "Interactive Live Audience", billed at the same coefficients as hosts (1/4/9/16/36 standard minutes), and "Broadcast Streaming Audience", billed at the lower coefficients 0.57/2/4.57/8/18. — [Agora Video Calling pricing doc](https://docs.agora.io/en/video-calling/overview/pricing)
- Aggregate resolution is "the combined resolution of all video streams a user subscribes to". Tier thresholds in pixels: HD up to 921,600 (1280x720); Full HD 921,600 to 2,073,600; 2K 2,073,600 to 3,686,400; 2K+ above that. The docs' example: 1280x720 + 1920x1080 = 2,995,200, which is billed as 2K. A user who gets both audio and video is billed for video only. — [Agora pricing doc](https://docs.agora.io/en/video-calling/overview/pricing)
- Free tier: "Without a paid package, Agora provides a default Free package with 10,000 Standard minutes per month." When the free minutes run out, service is **suspended**; there is no overage billing. "Once you buy a paid package ... the 10,000 free minutes no longer apply." — [Agora pricing doc](https://docs.agora.io/en/video-calling/overview/pricing). Agora's marketing page still advertises "10,000 free minutes to start". — [Agora ILS page](https://www.agora.io/en/pricing/interactive-live-streaming)
- Standard-minute ratios: Audio 1:1, HD 1:4, Full HD 1:9, 2K 1:16, 2K+ 1:36. So 10,000 free standard minutes equal only 2,500 HD video minutes. — [Agora pricing doc](https://docs.agora.io/en/video-calling/overview/pricing)
- Prepaid monthly packages (in standard minutes): Starter $45.99 / 50,000; Pro $133.99 / 150,000; Business $339.99 / 400,000; Business Advanced $659.99 / 800,000; Business Plus $1,217.99 / 1,500,000 (7–18% below list). Overage is billed after use, weekly. Enterprise is custom, with a minimum commitment. Top-ups: 25,000 for $23.50, 250,000 for $230, 1,000,000 for $891, valid 12 months. — [Agora RTC pricing](https://www.agora.io/en/pricing/agora-rtc/)
- Monthly postpaid billing "requires a minimum monthly usage". The amount is not published; contact support@agora.io. — [Agora pricing doc](https://docs.agora.io/en/video-calling/overview/pricing)
- Cloud Recording per 1,000 minutes: Audio $1.49, HD $5.99, Full HD $13.49, 2K $23.99, 2K+ $53.99. "The recording fee does not depend on the recording mode you choose" (composite or individual). The tier is set by the summed resolution of all streams recorded at once. Recording is **not** covered by the 10,000 free minutes. — [Agora Cloud Recording pricing](https://docs.agora.io/en/realtime-media/cloud-recording/reference/pricing.md)
- Not to be confused with On-Premise Recording, which has its own price (HD $3.99). — [Agora search result: on-premise recording pricing](https://docs.agora.io/en/realtime-media/on-premise-recording/reference/pricing)
- Media Push (CDN) and cloud transcoding prices are not on the RTC pricing page. — [Agora RTC pricing](https://www.agora.io/en/pricing/agora-rtc/)

**Tencent RTC / TRTC (pay as you go, per 1,000 minutes)**
- Audio $0.99, HD $3.99 (aggregate up to 921,600 px), Full HD $8.99 (up to 2,073,600), 2K $15.99, 4K $35.99. "The resolution of each video stream will be added up. The result is the user's aggregate resolution". A screen share counts as its own stream. The rate is the same for every role (no audience discount). A user who receives no video pays the audio rate, and a host who only publishes is still billed audio "regardless of whether they ... publish any streams". Daily totals are rounded up to the minute. 10,000 free minutes are deducted before prepaid packages. The page was last updated 2026-11-26. — [Tencent Cloud TRTC billing doc](https://www.tencentcloud.com/document/product/647/42734)
- The summed-resolution model applies to accounts whose first TRTC app was created on or after 27 October 2021. — [TRTC billing, search summary of same doc family](https://intl.cloud.tencent.com/document/product/647/42734)
- trtc.io pricing: Video recording HD $5.99, Full HD $13.49, 2K $23.99, 4K $53.99. Audio recording $1.49. Recording delivery "from $0.13" (video). "MixTranscoding and relay to CDN from $1.99". MAU $0.05/user/month. Subscriptions: RTC Engine from $9.9/mo ("10,000 free minutes every month"); Call / Room / Live (UI kits) from $39.9/mo with 70–140-day trials. Each account gets 10,000 free minutes a month, shared across its apps. Recording and MixTranscoding are not taken from packages. No minimum fee is stated. Accounts spending over $3,000 a month can ask for contract pricing. A Start-up Program offers up to $3,000 off. — [trtc.io pricing](https://trtc.io/pricing). Note: the fetch tool found the table layout ambiguous when matching prices to labels. The billing doc above confirms the RTC rates.

**ZEGOCLOUD**
- USD pricing page: Video Call $3.99 per 1,000 participant minutes; Voice $0.99; "Live Streaming $0.39 / 1,000 minutes" (not said whether audio, video or CDN); Cloud Recording $0.59 per 1,000 recording minutes; Super Board $1.99. New sign-ups get "10,000 free minutes". Billing is "based on the number of streams", and if video is off the minutes are billed as audio. Starter plans offer "Up to 90% off" but no figures are shown. — [ZEGOCLOUD pricing](https://www.zegocloud.com/pricing); [pricing ?index=1](https://www.zegocloud.com/pricing?index=1)
- Calculator example on that page: 1 host, 100 audience, 60 min, 10 streams → host minutes 600, audience minutes 60,000, "10,000 free minutes for hosts", estimate **$91.79**. Recording example: 300 minutes → **$2.07**. — [ZEGOCLOUD pricing](https://www.zegocloud.com/pricing)
- ZEGO docs rate card, **in CNY**, dated 2025-03-26 (Web Video Call): Audio 7.00; SD (≤360p) 12.00; HD (≤720p) 25.00; Full HD (≤1080p) 98.00; 2K 112.00; 4K 252.00 RMB per 1,000 minutes, tax included. Only **playing** is billed: "if a user does not play any audio or video streams in the room, no fee is charged". The tier is set **per stream**. "Resolutions are not added together, and there is no tier jumping." A stream with both audio and video is billed once, as video. The page does not say whether it is the international or the China price list. — [ZEGOCLOUD Video Call pricing (Web)](https://www.zegocloud.com/docs/real-time-video-web/introduction/pricing/rtc)
- Ultra-low-latency live streaming (audience playback), CNY: audio 4.00, SD 7.00, 720p 14.50, 1080p 57.00 per 1,000 minutes. Server-side stream mixing output at 720p: 25.00 RMB per 1,000 minutes. — [ZEGO L3 pricing](https://www.zegocloud.com/docs/live-streaming-web/pricing/basic-services/l3); [ZEGO stream mixing pricing](https://www.zegocloud.com/docs/live-streaming-web/pricing/value-added-services/server-side-stream-mixing)
- An older USD doc (dated December 2022, **pre-2025**) lists Video HD $3.99 and Full HD $8.99. — [ZEGO pricing doc via search summary](https://www.zegocloud.com/docs/live-streaming-linux-java/introduction/pricing/rtc)
- Live streaming billing structure: (1) "live streaming creation", based on stream duration x number of streams, not on viewers; (2) viewing time = number of participants x viewing time. Live Streaming and Interactive Live Streaming have different unit prices, which are not published. Hosts are billed like Voice & Video Call. — [ZEGO FAQ: fee for live streaming](https://www.zegocloud.com/docs/console/faqs/pricing/fee-for-live-streaming)

### Inferences
- **The camera + slides trap (Agora, TRTC):** camera 640x360 (230,400 px) + slides 1280x720 (921,600 px) = 1,152,000 px, which is billed as **Full HD**. To stay in HD the total must be ≤ 921,600 px. Ways to do that: slides at 960x540 plus camera at 640x360 (748,800 px); viewers subscribe only to the slides at 720p and the camera stays off or tiny; or the host merges camera and slides into one 720p stream in the browser. This one design choice changes the video cost by 2.25 times.
- **ZEGO calculator, worked back (my inference, not stated by ZEGO):** $91.79 = 60,000 audience minutes x **$1.49**/1,000 ($89.40) + 600 stream-creation minutes x **$3.99**/1,000 ($2.39), with host minutes inside the 10,000 free. The match is exact, so the calculator's default audience rate is very likely about $1.49 per 1,000 minutes. That resolution tier is not shown. Recording: $2.07 / 300 min = about **$6.90 per 1,000 minutes**, so the "$0.59" headline is probably an audio-only or "from" price.
- The ZEGO CNY ratio of low-latency live (14.50) to RTC (25.00) at 720p is 0.58, about the same as Agora's broadcast-to-interactive audience ratio (1.99/3.99 = 0.5). This supports a ZEGO watch-only rate of roughly $1.5–2.3 per 1,000 minutes, but it must be confirmed.
- On Agora, the Free package is useless for production at our size: 100 watch-only HD viewers already use about 52,000 standard minutes a month, and service stops at 10,000. The answer to "do Agora's 10,000 free minutes still apply in 2026?": yes, but only on the Free package, counted in standard (audio) minutes, with the service suspended once they run out, and they disappear once you buy any package.

### Gaps
- ZEGOCLOUD: no current official USD per-tier rate for (a) audience / live streaming viewers, (b) SD/Full HD video call, (c) cloud recording by resolution, or (d) CDN relay. The meaning of "$0.39 / 1,000 min" is not explained. Unclear whether the free 10,000 minutes are one-time or monthly (the FAQ says "new sign-ups"). The USD calculator counts host minutes, while the CNY docs say publishing is not billed (conflict; the docs are more detailed but are in CNY and may be the China list). **Ask ZEGO:** USD rate card for Live Streaming audience at 720p, the Interactive Live Streaming audience rate, whether a host who only publishes is billed, per-stream vs summed-resolution billing for international accounts, the recording rate by resolution, and starter-plan prices.
- Agora: Media Push (CDN) price, the postpaid minimum, and whether overage beyond a package is at list ($0.99 per 1,000 standard minutes). None of these were published.
- TRTC: whether the 10,000 free minutes need the $9.9/mo RTC Engine subscription; which tier the free minutes are charged against; what the "MAU $0.05" line applies to (likely the UI kits or Chat); the exact meaning of "recording delivery from $0.13".

## 2. Worked monthly and yearly cost at our usage (100 / 300 / 500 / 1,000 viewers)

### Takeaway
At 100 viewers, video for a weekly 1-hour class costs roughly **$40–$104 a month (₹3,500–₹9,100)** if we keep the stream in the HD tier. The cheapest published option is Agora's watch-only audience at about $48–52 a month. Costs grow in a straight line with viewers. At 1,000 viewers, expect about $460–$520 a month on Agora watch-only HD, about $1,000 on TRTC or ZEGO video call, and over $2,000 if viewers land in the Full HD tier.

### Cited Findings
- Input rates: Agora watch-only HD $1.99 and Full HD $4.59; Agora in-call HD $3.99 and Full HD $8.99; audio $0.99; packages as above. — [Agora RTC pricing](https://www.agora.io/en/pricing/agora-rtc/)
- TRTC HD $3.99, Full HD $8.99, audio $0.99 for every user including the host; 10,000 free minutes a month. — [TRTC billing](https://www.tencentcloud.com/document/product/647/42734); [trtc.io pricing](https://trtc.io/pricing)
- ZEGO video call $3.99 per 1,000 participant minutes, billed per stream. Free 10,000 minutes for new sign-ups. — [ZEGOCLOUD pricing](https://www.zegocloud.com/pricing)
- Recording: Agora and TRTC HD $5.99 and Full HD $13.49 per 1,000 minutes. — [Agora recording pricing](https://docs.agora.io/en/realtime-media/cloud-recording/reference/pricing.md); [trtc.io pricing](https://trtc.io/pricing)

### Inferences (my calculations from the cited rates)
Viewer-minutes a month: 100 → 25,980; 300 → 77,940; 500 → 129,900; 1,000 → 259,800. The host adds 260 audio minutes ($0.26) on Agora and TRTC. Yearly = monthly x 12. ₹ = $ x 88.

**A. Watch-only audience mode**

| Viewers | Agora broadcast audience, HD, list | Agora same, cheapest package | Agora broadcast audience, Full HD, list | ZEGO live streaming (inferred $1.49 audience + $3.99 creation) |
|---|---|---|---|---|
| 100 | $51.96/mo (₹4,572) · $624/yr (₹54,870) | Starter $45.99 + overage = **$48.19/mo (₹4,241)** · ₹50,889/yr | $119.51/mo (₹10,517) · ₹1,26,203/yr | $39.75/mo (₹3,498) · ₹41,976/yr |
| 300 | $155.36/mo (₹13,672) · ₹1,64,060/yr | Pro + overage = $140.07/mo (₹12,326) · ₹1,47,914/yr | $358.01/mo (₹31,505) · ₹3,78,059/yr | $117.17/mo (₹10,311) · ₹1,23,732/yr |
| 500 | $258.76/mo (₹22,771) · ₹2,73,251/yr | Pro + overage = $242.95/mo (₹21,380) · ₹2,56,555/yr | $596.51/mo (₹52,493) · ₹6,29,915/yr | $194.59/mo (₹17,124) · ₹2,05,487/yr |
| 1,000 | $517.26/mo (₹45,519) · ₹5,46,227/yr | Business + overage = $458.65/mo (₹40,361) · ₹4,84,334/yr | $1,192.76/mo (₹1,04,963) · ₹12,59,555/yr | $388.14/mo (₹34,156) · ₹4,09,876/yr |

TRTC has **no** cheaper watch-only rate inside RTC. Its viewers pay the in-call rates (table B). A CDN route ("relay to CDN from $1.99" plus Tencent's CDN fees) exists, but CDN prices were not found.

**B. Everyone in the call (interactive audience; viewers can be promoted to speak without reconnecting)**

| Viewers | Agora in-call HD ($3.99) | Agora in-call Full HD ($8.99) | TRTC HD, minus 10k free min (worth $39.90) | TRTC Full HD, minus 10k free (worth $89.90) | ZEGO video call, 1 stream at HD ($3.99) | ZEGO, 2 streams (camera + slides, both HD) |
|---|---|---|---|---|---|---|
| 100 | $103.92 (₹9,145) · ₹1,09,740/yr | $233.82 (₹20,576) · ₹2,46,914/yr | **$64.02 (₹5,634)** · ₹67,605/yr | $143.92 (₹12,665) · ₹1,51,980/yr | $103.66 (₹9,122) · ₹1,09,465/yr | $207.32 (₹18,244) · ₹2,18,930/yr |
| 300 | $311.24 (₹27,389) · ₹3,28,669/yr | $700.94 (₹61,683) · ₹7,40,193/yr | $271.34 (₹23,878) · ₹2,86,535/yr | $611.04 (₹53,772) · ₹6,45,258/yr | $310.98 (₹27,366) · ₹3,28,395/yr | $621.96 (₹54,732) · ₹6,56,790/yr |
| 500 | $518.56 (₹45,633) · ₹5,47,599/yr | $1,168.06 (₹1,02,789) · ₹12,33,471/yr | $478.66 (₹42,122) · ₹5,05,465/yr | $1,078.16 (₹94,878) · ₹11,38,537/yr | $518.30 (₹45,610) · ₹5,47,325/yr | $1,036.60 (₹91,221) · ₹10,94,650/yr |
| 1,000 | $1,036.86 (₹91,244) · ₹10,94,924/yr | $2,335.86 (₹2,05,556) · ₹24,66,668/yr | $996.96 (₹87,732) · ₹10,52,790/yr | $2,245.96 (₹1,97,644) · ₹23,71,734/yr | $1,036.60 (₹91,221) · ₹10,94,650/yr | $2,073.20 (₹1,82,442) · ₹21,89,299/yr |

Agora in-call figures are at list. Packages would cut them by about 7–16%. If TRTC needs the $9.9/mo RTC Engine plan, add $9.90/mo (₹871). The ZEGO 2-stream column assumes both streams are billed at the HD rate; if the camera is ≤360p and billed at a lower SD rate, the cost is lower (the USD SD rate was not found).

**C. Recording add-on, 260 minutes a month (one composite file per session)**
- Agora or TRTC composite at HD (if the recorded streams add up to ≤ 921,600 px): $1.56/mo (₹137), $18.69/yr (₹1,645). TRTC adds about $0.03 for "delivery".
- Agora or TRTC at Full HD (camera 360p + slides 720p): $3.51/mo (₹309), $42.09/yr (₹3,704).
- ZEGO: $0.15/mo at the $0.59 headline, or about $1.79/mo (₹158) at the calculator-implied $6.90 per 1,000.
- S3 storage and egress are billed by AWS on top.
- Recording is a rounding error next to viewer minutes at every size.

**Main points**
- Cost grows in a straight line with viewer-minutes. None of these vendors gives a volume discount below about $3,000 a month except by contract (TRTC) or through packages (Agora, up to 18%).
- Keeping each viewer at ≤ 921,600 summed pixels is the single biggest lever (2.25x) on Agora and TRTC.
- The second biggest lever is a watch-only audience tier (Agora about 0.5x). Confirm ZEGO's equivalent.

### Gaps
- Real ZEGO USD audience rates (column A is an inference from the calculator).
- Agora overage rate after a package (assumed list, $0.99 per 1,000 standard minutes).
- TRTC CDN viewing cost for very large audiences.

## 3. Recording: built in, composite, straight to our own S3 in Mumbai (ap-south-1)?

### Takeaway
All three have server-side cloud recording that can write to AWS S3. **Agora is the only one where the docs explicitly list AP_SOUTH_1 (Mumbai).** TRTC's current docs support AWS S3 with a region you choose. ZEGO lists S3 but gives no region list.

### Cited Findings
- Agora Cloud Recording third-party storage: Amazon S3 = vendor 1. The region list includes "14: AP_SOUTH_1", plus 25 other AWS regions. Other vendors: Alibaba, Tencent, Azure, Google Cloud, Huawei, Baidu, and S3-compatible storage (11). — [Agora region-vendor reference](https://docs.agora.io/en/realtime-media/cloud-recording/reference/region-vendor.md)
- Agora composite and individual recording cost the same; the tier comes from the summed resolution of the recorded streams. — [Agora Cloud Recording pricing](https://docs.agora.io/en/realtime-media/cloud-recording/reference/pricing.md)
- Agora has a FAQ on choosing the bucket region and on cross-region upload problems. — [Agora FAQ bucket region](https://docs.agora.io/en/api-reference/faq/integration/bucket_region)
- TRTC: current docs say recordings can be stored in VOD, COS or **AWS S3**. For S3 you supply the bucket, the region (example "ap-southeast-1"), an access key and a secret. An older version of the On-Cloud Recording page said only COS/VOD, and the API reference still lists only VOD/COS. Storage is billed by AWS. — [TRTC recording storage](https://www.tencentcloud.com/document/product/647/60094); [TRTC doc 77024](https://intl.cloud.tencent.com/document/product/647/77024); [TRTC API 45169](https://tencentcloud.com/document/product/647/45169)
- TRTC recording prices: HD $5.99, Full HD $13.49 per 1,000 minutes; delivery from $0.13. — [trtc.io pricing](https://trtc.io/pricing)
- ZEGOCLOUD Cloud Recording "Supports storing recorded files in third-party cloud storage, such as Alibaba Cloud, AWS S3, Tencent Cloud, Qiniu Cloud, Alibaba Cloud VOD (MP4, FLV)". No region list was found. — [ZEGO Cloud Recording overview](https://www.zegocloud.com/docs/cloud-recording/overview)

### Inferences
- Agora is the most proven fit for "composite MP4 straight into our ap-south-1 bucket". TRTC probably works, since the region is a free-text AWS region, but test it with ap-south-1. ZEGO needs confirmation.
- All three write with an access key we give them. We should create an IAM user that can only write (PutObject) to a recordings/ prefix.

### Gaps
- ZEGO: supported S3 regions and the composite recording price in USD.
- TRTC: confirmation that ap-south-1 works, and whether "delivery" is billed per minute of recording.
- Whether watermarks can be burned into the composite recording. Not researched for any vendor; ask.

## 4. Phone browsers (Android Chrome, iPhone Safari), autoplay, weak networks, TURN/proxy

### Takeaway
All three Web SDKs are WebRTC-based and need no app install, but iPhone Safari is the weak spot. **Agora's own FAQ says it "does not recommend" its Web SDK on iOS Safari** because of many known issues. ZEGO supports Safari 11+ on iOS. On Android it supports only Chrome and Firefox; **in-app browsers (WhatsApp, Instagram and similar) are not supported**. TRTC's mobile-web limits were not researched in depth.

### Cited Findings
- Agora: "does not recommend using the Web SDK on iOS Safari due to the large amount of known issues and limitations"; supports iOS 11+ only "in a general sense". — [Agora FAQ: browser support](https://docs.agora.io/en/api-reference/faq/product/browser_support.md)
- Agora autoplay: video without sound usually plays. On iOS Safari, audio plays only after a user action. Video autoplay can be blocked in Low Power Mode and in WKWebView in-app browsers. The WeChat browser does not autoplay. The older doc suggests showing a button from `onAutoplayFailed`; a newer page says the restrictions are not lifted after interaction (conflict; test on devices). — [Agora autoplay doc](https://docs.agora.io/en/realtime-media/rtc/build/optimize-and-operate/autoplay)
- Agora Web release notes include a fix for Safari on iOS 26+, where "audio and video connections could fail in some scenarios". — [Agora Web release notes](https://docs.agora.io/en/realtime-media/voice/reference/release-notes/web)
- ZEGO Web: Android supports only Chrome and Firefox for playing and publishing. "All browsers/application embedded WebViews (such as WeChat built-in browser, QQ browser, UC browser, etc.) are not supported" on Android. Chrome lacks H.264 on some Android devices (for example Huawei). iOS: Safari 11+ can play and publish; Chrome on iOS 14.3+ can publish. No screen sharing on mobile. One of the docs was last updated December 2023 (**pre-2025**). — [ZEGO browser restrictions](https://www.zegocloud.com/docs/real-time-video-web/introduction/browser-restrictions); [ZEGO browser compatibility](https://www.zegocloud.com/docs/video-call/browser-compatibility)
- 100ms (a comparable vendor) notes that iOS Safari can take away the autoplay permission after a quiet period, which then needs a new tap. This is an iOS-wide behaviour. — [100ms known issues](https://100ms.live/docs/javascript/v2/how-to-guides/debugging/known-issues)

### Inferences
- iOS Safari audio autoplay is a WebKit rule, not a vendor bug. Any vendor needs a "Tap to join with sound" button. Budget real-device testing on iPhone whichever vendor we pick.
- Indian students often open links from WhatsApp, whose in-app browser on Android is a WebView. ZEGO says this is unsupported; Agora and TRTC were not checked. We will likely need an "Open in Chrome" prompt.
- The host shares slides from a desktop, so the lack of screen sharing on mobile does not affect us.

### Gaps
- TRTC Web SDK support for iOS Safari and Android WebViews: not researched.
- Adaptive bitrate and simulcast on weak 4G: all three advertise dual or simulcast streams, but no sources were gathered for this.
- TURN or cloud proxy for strict firewalls: not researched. Ask whether it is included and whether proxy traffic costs extra.

## 5. Access control: short-lived per-user tokens with roles; blocking one account on two devices

### Takeaway
All three let our server sign a short-lived token for a user, with publish rights limited to the host. On Agora and TRTC the same user ID on a second device pushes out the first, which is what we want for one-account-one-screen. For ZEGO this is not documented.

### Cited Findings
- Agora AccessToken2: role Publisher (1) can publish; Subscriber (2) "can only subscribe to streams, not publish them". There are separate join, publish-audio, publish-video and publish-data privileges, each with its own expiry. The publish privileges are enforced only if "co-host authentication" is enabled. The client gets a warning 30 s before expiry and calls `renewToken`. The Web SDK needs 4.8.0+ for AccessToken2. — [Agora 3.x token server reference](https://docs.agora.io/en/3.x/voice-calling/basic-features/token-server); [Agora AccessToken upgrade guide](https://docs.agora.io/en/realtime-media/rtc/build/authenticate-users/integrate-token-generation.md); [third-party Ruby wrapper docs](https://rubydoc.info/gems/agora_rails/AgoraDynamicKey2/RtcTokenBuilder) (third-party)
- Agora Notifications event 104 (host leave) reason codes include "5 (new device joined)". This shows that the same UID joining from a new device removes the old session. — [Agora Notifications doc](https://docs.agora.io/en/video-calling/advanced-features/receive-notifications)
- ZEGO token: the userID passed to `loginRoom` must match the token. Publish privileges can be updated, and changes apply from the next publish. Kicking users out when the token expires (SDK 2.13.0+) happens only if Technical Support configures it. — [ZEGO token doc](https://www.zegocloud.com/docs/video-call/token)
- TRTC: "unless under different applications (SDKAppID), you cannot use the same UserID on two devices simultaneously". Two users with the same UserID cannot be in one room at once. UserSig is the entry ticket. With advanced permission control, a PrivateMapKey (encrypted room ID + permission bits) also controls who may enter or go on mic. The native SDKs have an `onKickedOffline` callback. — [TRTC FAQ 36058](https://intl.cloud.tencent.com/document/product/647/36058); [TRTC 35157](https://intl.cloud.tencent.com/document/product/647/35157)

### Inferences
- Mapping our learner ID to the vendor user ID gives one device per account on Agora and TRTC for free. On ZEGO we may need our own check: watch the room-login callback and kick the older session through the server API.
- For a watch-only class, viewers should get subscriber-only tokens. Promoting a learner to speak means issuing a new publisher token (on Agora, also turn on co-host authentication).

### Gaps
- What ZEGO does when the same userID logs into the same room from two devices: not documented in the sources found. Ask ZEGO.
- How TRTC's Web SDK behaves on a duplicate login (the event name on web).

## 6. Attendance: join/leave webhooks into our own database

### Takeaway
All three send server webhooks for join and leave. Agora Notifications (events 105/106 for audience join and leave) and TRTC room callbacks (103/104) are both documented with reason codes and the warning that events can arrive twice or out of order. ZEGO has room_login and room_logout callbacks.

### Cited Findings
- Agora Notifications: 103/104 host join/leave, 105/106 audience join/leave, 107/108 join/leave in communication mode, 111/112 role change. Fields: channelName, uid, platform (7 = Web), clientSeq, ts, and reason and duration on leave. No order guarantee, and duplicates are possible. Your server must return 200 within 10 s; Agora retries up to 3 times. Use clientSeq to order events. Whether the service costs extra is not stated. — [Agora Notifications](https://docs.agora.io/en/video-calling/advanced-features/receive-notifications)
- TRTC room webhook: 101 create, 102 dismiss, 103 enter room, 104 exit room, 105 role switch, with entry and exit reason codes (timeout, removed, and others). Repeat 103/104 events can happen on network switches. Set up under Console > General Configuration > Webhook. — [TRTC callbacks 39558](https://intl.cloud.tencent.com/document/product/647/39558); [TRTC 51586 (CN)](https://cloud.tencent.com/document/product/647/51586); [TRTC 39559](https://intl.cloud.tencent.com/document/product/647/39559)
- ZEGO server callbacks: "User Logged in" (`room_login`, with room_seq) and "User Logged out" (`room_logout`, with login and logout times and session ID). POST with a JSON body; a 2XX reply means success. Retries stop after a 32 s interval, and callbacks "may be lost" after the retries. — [ZEGO logged-in callback](https://www.zegocloud.com/docs/real-time-video-server/callback/room/logged-in); [ZEGO logged-out callback](https://www.zegocloud.com/docs/real-time-video-server/callback/room/logged-out)

### Inferences
- Any of the three can feed an `attendance` table. Our webhook handler must be idempotent and ordered by clientSeq or timestamp, which fits our existing webhook rules (signature check plus idempotency).
- Webhooks can be lost after the retries run out (stated for ZEGO and Agora). So attendance should also be reconciled after each session through the vendor's usage or query API.

### Gaps
- How each vendor signs its webhooks (to verify the sender): not researched.
- Agora Notifications price: not stated.

## 7. India: edge and data centres, data residency, latency, legal and reputational risk of Chinese-linked vendors

### Takeaway
No source found shows India banning or restricting B2B real-time video SDKs. India's 2020–2022 bans used Section 69A against **consumer apps**, including several Tencent apps. Tencent has run Mumbai data centres since 2018. India-specific node and residency details for Agora and ZEGO were not found. Our ranking of reputational and regulatory risk, which is an inference: TRTC (Tencent-owned, Tencent apps banned in India) > ZEGO (China-founded, Tencent-led funding round) > Agora (NASDAQ-listed, with its China business run separately as Shengwang).

### Cited Findings
- In September 2020 India banned 118 China-linked apps, including PUBG, Tencent's WeChat Work and Tencent Weiyun, under Section 69A of the IT Act. The stated concern was "stealing and surreptitiously transmitting users' data ... to servers which have locations outside India". — [MLex](https://www.mlex.com/mlex/articles/2070941/india-bans-another-118-chinese-linked-apps-claiming-stealing-of-users-data); [Global Cyber Strategies](https://globalcyberstrategies.substack.com/p/india-bans-more-chinese-apps-what)
- A February 2022 ban covered 54 more apps, including Tencent's Xriver and Garena Free Fire. — [TechCrunch](https://techcrunch.com/?p=2271546); [Zee News](https://zeenews.india.com/india/breaking-govt-to-ban-54-chinese-apps-posing-threat-to-national-security-say-sources-2436372.html)
- June 2020: 59 apps banned, including TikTok and "Mi Video Call". — [Deccan Herald](https://www.deccanherald.com/amp/story/specials%2Fgovt-of-india-bans-tiktok-shareit-mi-video-call-and-56-other-chinese-apps-full-list-855159.html)
- Tencent opened a Mumbai data centre in 2018 as a "core hub for Tencent Cloud in Southern Asia", and a second Mumbai site later that year. — [Data Center Knowledge (2018, pre-2025)](https://www.datacenterknowledge.com/cloud/tencent-kicks-off-data-center-expansion-with-new-sites-in-us-india-hong-kong); [TechNode (2018, pre-2025)](https://technode.com/2018/12/24/tencent-cloud-india/). A third-party database lists the Mumbai DC as operational. — [dchub.cloud](https://dchub.cloud/facilities/tencent-cloud-tencent-cloud-mumbai-dc-a942bd38) (third-party)
- Agora's China business is reported separately as Shengwang: 2025 revenue RMB 472.7 million, down 3.5%. — [Agora FY2025 results](https://investor.agora.io/news-releases/news-release-details/agora-inc-reports-fourth-quarter-and-fiscal-year-2025-financial)
- ZEGO: founded 2015 (Guangzhou per one source). Operates internationally as ZEGOCLOUD PTE. LTD. (Singapore). Investors include Tencent, IDG and Qiming; a $50M round was led by Tencent. — [ZEGOCLOUD about](https://zegocloud.com/about); [Multiples](https://multiples.vc/private-comps/zegocloud) (third-party); [Alibaba Cloud marketplace listing](https://marketplace.alibabacloud.com/doc/blog/detail/mplace-sgcmfw00032398.html)

### Inferences
- The bans' stated reason was user data flowing to servers outside India. For a learning site, the practical safeguards are: route media through Indian or nearby edges, keep recordings in our own ap-south-1 bucket (possible on Agora, likely on TRTC), and disclose the video processor in our privacy notice (DPDP Act).
- We found no evidence that using these SDKs is illegal for an Indian company in 2026. The risk is about reputation and the future: a new ban or a procurement rule could force a fast vendor switch. This argues for keeping the video vendor behind our `@/integrations/video` wrapper.

### Gaps
- Agora and ZEGO edge nodes in India and any India data-residency option: not found. Ask each vendor for India PoPs and the media and recording processing location.
- TRTC: whether India traffic is served from the Mumbai region for RTC.
- Any 2025–2026 MeitY or CERT-In action against China-linked SDKs or B2B cloud: none found by our searches.

## 8. Web SDK (React / Next.js), prebuilt UI kits, watermark, host tools

### Takeaway
All three ship JavaScript Web SDKs that we would wrap in a client component. TRTC and ZEGO sell or ship prebuilt UI kits (TRTC "Call / Room / Live" from $39.9/mo). Ready-made host tools such as mute-all and raise-hand mostly come from those kits or from Agora's classroom product, and we have no sources that confirm them feature by feature.

### Cited Findings
- TRTC sells UI-kit subscriptions: Call, Room and Live, each from $39.9/mo with 70–140-day trials. The base RTC Engine is from $9.9/mo. — [trtc.io pricing](https://trtc.io/pricing)
- TRTC TUIRoom is a room UI kit (docs exist for Windows and macOS). — [trtc.io TUIRoom](https://trtc.io/document/44054)
- ZEGO's pricing page mentions starter plans and products (Super Board whiteboard $1.99 per 1,000 minutes, In-app Chat $99 per 10,000 MAU) but gives no UIKit price. — [ZEGOCLOUD pricing](https://www.zegocloud.com/pricing)
- Agora has a Flexible Classroom product with its own pricing page. — [Agora Flexible Classroom pricing (JP)](https://www.agora.io/jp/pricing/flexible-classroom)
- TRTC's room webhook includes "removed" exit reasons, so removing a participant from the server side exists. — [TRTC callbacks](https://intl.cloud.tencent.com/document/product/647/39558)

### Inferences
- A watermark on screen (the learner's name or phone hash over the video) is a plain HTML/CSS layer over the `<video>` element. It works with any vendor and does not need SDK support. A watermark inside the recording is a different question (see section 3 gaps).
- Our host UI is small: start/stop camera, share screen, mute a speaker, end class. Building it ourselves on the raw SDK is probably simpler than adapting a vendor UI kit to our design system.

### Gaps
- React / Next.js samples, SSR caveats, and server-side moderation APIs (mute all, kick) for each vendor: not researched in depth.
- Agora Flexible Classroom price and features; ZEGO UIKit licence terms.

## 9. Portability and lock-in

### Takeaway
All three are closed, proprietary platforms. Their SDKs, tokens, webhooks and recording APIs do not transfer to another vendor. Moving away means rewriting the client media code, the token server, the webhooks and the recording calls, though our room, entitlement and attendance data stays ours.

### Cited Findings
- Each vendor uses its own token format (Agora AccessToken2, ZEGO token, TRTC UserSig/PrivateMapKey), its own webhook event codes and its own recording APIs. — [Agora tokens](https://docs.agora.io/en/realtime-media/rtc/build/authenticate-users/integrate-token-generation.md); [ZEGO token](https://www.zegocloud.com/docs/video-call/token); [TRTC 35157](https://intl.cloud.tencent.com/document/product/647/35157)
- Their pricing even uses different units: summed pixels on Agora and TRTC, per-stream tiers on ZEGO. — [Agora pricing doc](https://docs.agora.io/en/video-calling/overview/pricing); [ZEGO pricing doc](https://www.zegocloud.com/docs/real-time-video-web/introduction/pricing/rtc)

### Inferences
- Lock-in is moderate and limited to code: there are no long contracts on pay-as-you-go or monthly packages, and recordings land in our own S3. A thin `@/integrations/video` interface (create room, issue token, start/stop recording, parse webhook) keeps a later switch, for example to LiveKit, to a few weeks.
- Unlike LiveKit (open source, can be self-hosted), none of the three can be self-hosted.

### Gaps
- Data export and retention terms after account closure: not researched.

## 10. Vendor stability, SLA, support

### Takeaway
Agora is a public company that is small but stable: Q3 2026 revenue was $42.1M (+19%), with eight straight profitable quarters and about $353–363M in cash. Its paid support is expensive ($1,200–$4,900 a month, billed yearly). ZEGO is a private, VC-backed company founded in 2015, with $100–175M raised. TRTC belongs to Tencent Cloud: stability is not a worry, but the political risk in India is the highest of the three. No public uptime SLA figure was found for any of them.

### Cited Findings
- Agora Q3 2026 (reported 16 Nov 2026): revenue $42.1M, up 19% from $35.4M; GAAP net income $3.0M, its eighth straight GAAP-profitable quarter; gross margin 63.4% (down from 66.0%); 4,024 active customers; dollar-based net retention 110%. Q4 2026 guidance $44–45M. Cash is reported as $353M or $363M (sources differ; the press release is authoritative). — [SEC 6-K exhibit](https://www.sec.gov/Archives/edgar/data/0001802883/000119312526464790/api-ex99_1.htm); [Finviz](https://finviz.com/news/423612/agora-inc-reports-third-quarter-2026-financial-results); [MarketBeat call highlights](https://www.marketbeat.com/instant-alerts/transcript-agora-q3-earnings-call-highlights-2026-11-16/)
- Agora FY2025 net income $9.5M, compared with a net loss of $42.7M in 2024. — [Agora FY2025 results](https://investor.agora.io/news-releases/news-release-details/agora-inc-reports-fourth-quarter-and-fiscal-year-2025-financial)
- Agora had restructuring and severance costs in Q3 2024 and "optimized its global workforce" in 2025. A Pandaily headline reports a 30% layoff, but its date could not be verified. — [Agora FY2024 results](https://www.globenewswire.com/news-release/2025/02/24/3031576/0/en/Agora-Inc-Reports-Fourth-Quarter-and-Fiscal-Year-2024-Financial-Results.html); [Agora Q2 2025 6-K](https://www.sec.gov/Archives/edgar/data/1802883/000095017025109923/api-ex99_1.htm); [Pandaily](https://pandaily.com/?p=150031)
- Agora support plans: Starter free; Standard $1,200, Premium $2,900, Enterprise $4,900, "Prices are monthly. Agreement is annual and charged annually." — [Agora support plans](https://www.agora.io/en/support-plans); [JP page](https://www.agora.io/jp/support-plans)
- ZEGO: founded 2015. Total funding is reported at $102M (VCBacked), $172M across four rounds (Multiples) or $175.5M (CB Insights), all third-party; the latest widely cited round is a Series D in January 2022. — [VCBacked](https://www.vcbacked.co/company/zegocloud); [Multiples](https://multiples.vc/private-comps/zegocloud); [CB Insights](https://www.cbinsights.com/company/zego-4)
- ZEGO advertises "up to 14 days of free and exclusive technical support" and "Dedicated support for launches", with no SLA terms published. — [ZEGOCLOUD pricing](https://www.zegocloud.com/pricing)
- TRTC offers contract pricing above $3,000 a month spend. — [trtc.io pricing](https://trtc.io/pricing)

### Inferences
- For a ₹5–50k a month account, none of these vendors will give us a named engineer without a paid plan. Agora's cheapest paid support ($1,200 a month) costs more than our whole video bill. In practice we rely on docs and the free tier of support for all three.

### Gaps
- Uptime SLA percentages and credits: not published on the pages checked. Ask each vendor.
- Product shutdown history (for example, any sunset SDKs) for ZEGO and TRTC: not researched.

## 11. Developer sentiment (2025–2026)

### Takeaway
Sources are thin. Agora gets praise for its API and criticism for billing and its dashboard (Trustpilot, G2). ZEGO's small set of reviews praises support and video quality but notes integration problems. TRTC averages 4.5 on G2, with good docs but slower support for international users.

### Cited Findings
- Agora: Trustpilot reviewers complain about billing ("this billing behavior is unacceptable"). One reviewer says free-plan minutes were taken out of a paid Starter plan, so they paid for 50,000 minutes and got about 41,000. Another reports poor support and an outage after paying. G2 reviewers ask for a better dashboard, and the G2 profile has had few recent reviews. — [Trustpilot UK](https://uk.trustpilot.com/review/agora.io); [Trustpilot NL-BE](https://nl-be.trustpilot.com/review/agora.io); [Trustpilot CA](https://ca.trustpilot.com/review/agora.io); [G2 Agora](https://g2.com/products/agora-io-agora/reviews)
- ZEGOCLOUD: mostly positive G2 reviews (support and video quality), with integration problems as a repeated complaint. G2 support scores are 9.0–9.3 from few reviews. Capterra has only 2 reviews. — [G2 ZEGOCLOUD](https://g2.com/products/zegocloud-zegocloud/reviews); [G2 Agora vs ZEGOCLOUD](https://g2.com/compare/agora-io-agora-vs-zegocloud-zegocloud); [Capterra](https://www.capterra.com/p/265363/ZEGOCLOUD/)
- Tencent RTC: 27 G2 reviews averaging 4.5, with good docs and SDKs; "customer support could be more responsive, especially for international users"; may not support all devices. — [G2 Tencent RTC](https://g2.com/products/tencent-rtc-tencent-rtc/reviews)

### Inferences
- The Agora complaint about free minutes being "deducted" after upgrading matches the documented package rule (free minutes are built into package pricing). The rule is confusing, not hidden. Read the package terms before buying.

### Gaps
- No useful 2025–2026 Reddit or Hacker News threads were found for any of the three. Review samples are small and anecdotal.
