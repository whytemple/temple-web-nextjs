# Managed live-video APIs from large companies: Zoom Video SDK, Twilio Video, Vonage Video API, Amazon Chime SDK, Amazon IVS Real-Time (Stages)

Scope: managed real-time video to embed a weekly live class in our own website (India, phones, 1 host with camera + slides, 100 viewers, growth to 300/500/1,000). Research date: 17 Dec 2026. All prices USD, converted at ₹88 = $1, GST excluded.

Usage model used for every vendor (from the brief):
- Participants per session = viewers + 1 host. 60 min per session, 4.33 sessions/month, 52 sessions/year.
- Participant-minutes per month = (N+1) × 60 × 4.33: 100 viewers = 26,240; 300 = 78,200; 500 = 130,160; 1,000 = 260,060.
- Participant-minutes per year = (N+1) × 60 × 52: 100 = 315,120; 300 = 939,120; 500 = 1,563,120; 1,000 = 3,123,120.
- Participant-hours per month = (N+1) × 4.33: 437.3 / 1,303.3 / 2,169.3 / 4,334.3. Per year = (N+1) × 52: 5,252 / 15,652 / 26,052 / 52,052.
- Recording: one composite recording, 259.8 min/month (≈ 4.33 h), 3,120 min/year (52 h).
- Assumption: the host's camera and screen share are counted as one participant (101 at 100 viewers), as the brief asks. Where a vendor bills screen share as an extra participant, this is noted in Inferences.

## 1. Product status as of December 2026 (still sold to new customers?)

### Takeaway
All five are still sold to new customers. Twilio Video was saved from its planned shutdown in Oct 2024 and is still being developed in 2026. The Amazon Chime meeting app closed on 20 Feb 2026, but the Chime SDK goes on (some side features of it are closing). Vonage Video is active under Ericsson. Zoom has moved the Video SDK onto a prepaid-credit "Zoom Build Platform" and no longer has a free pay-as-you-go plan for new sign-ups.

### Cited Findings
- **Twilio Video:** In March 2024 Twilio announced Video end-of-life for 5 Dec 2026. In an Oct 2024 changelog entry Twilio reversed this: "Twilio Video will remain a standalone product", and current customers need no action — [Twilio changelog, Oct 21 2024](https://www.twilio.com/en-us/changelog/-twilio-video-will-remain-a-standalone-product); analyst view: "back from the dead" — [BlogGeek.me](https://bloggeek.me/twilio-programmable-video-back/)
- Twilio is still shipping Video features in 2026: GA Samsung Internet browser support (29 Apr 2026), and a Twilio Video Media SDK for Node.js in Public Beta (30 Sep 2026); Real-Time Transcriptions for Video are in Public Beta — [Twilio changelog (Video)](https://www.twilio.com/en-us/changelog?products=video) (reported via search summary; individual entries not opened)
- The Twilio Video pricing page has no end-of-life notice and says "Pricing current as of December 2026" — [Twilio Video pricing](https://www.twilio.com/en-us/video/pricing)
- Twilio Live (Twilio's large-audience live-streaming product) stopped selling on 30 Nov 2022 and reached end of life on 30 Nov 2023 — [Twilio changelog: Twilio Live EOL](https://www.twilio.com/en-us/changelog/twilio-live-end-of-life); [Twilio Live Migration Guide](https://support.twilio.com/hc/en-us/articles/10623861544987-Twilio-Live-Migration-Guide)
- **Amazon Chime (the meeting app)** support ended 20 Feb 2026. Only organisations with a Chime Team/Enterprise account created before 19 Feb 2025 counted as existing customers. AWS says this "does not impact the availability of the Amazon Chime SDK service" — [AWS Messaging blog: Update on support for Amazon Chime](https://aws.amazon.com/blogs/messaging-and-targeting/update-on-support-for-amazon-chime); [Amazon Chime docs](https://docs.aws.amazon.com/chime/)
- Chime SDK side features are being cut back. SIP media applications close to new customers on 29 Oct 2026 — [Chime SDK admin guide: SIP applications maintenance mode](https://docs.aws.amazon.com/chime-sdk/latest/ag/sip-applications-maintenance-mode.md). AWS's March 2026 availability update moves Chime SDK Proxy Sessions to maintenance, closed to new customers from 30 Apr 2026 — [AWS What's New: Service availability updates, Mar 2026](https://aws.amazon.com/about-aws/whats-new/2026/03/aws-service-availability). (Neither affects the meetings/WebRTC part we would use.)
- Commentary: "Amazon concedes that Chime SDK makes far more sense than the Chime application itself" — [Computerworld](https://www.computerworld.com/article/3830591/amazon-concedes-that-chime-sdk-makes-far-more-sense-than-the-chime-application-itself.html) (third-party; not opened)
- **Vonage:** describes itself as "a wholly-owned subsidiary of Ericsson … within Ericsson Group Business Area Global Communications Platform". No Ericsson-driven change to the Video API was found. Vonage's release notes for Dec 2026 (v2026.12.0) add an AI-assisted migration skill to move Twilio Video web apps or OpenTok projects to Vonage Video credentials. Vonage Video Connector SDK is GA, and Vonage Video Express has been deprecated — [Vonage Video API release notes](https://developer.vonage.com/en/video/product/release-notes) (search summary; localized pages give inconsistent dates for some releases)
- New Vonage Video accounts can only be created in the Vonage API Dashboard. Old OpenTok (TokBox) accounts still work — [tokbox.com developer page](https://tokbox.com/developer/)
- Vonage press release (27 May 2026): "Vonage Ranked #1 for Video in the 2026 Gartner Critical Capabilities for CPaaS and a Leader in the 2026 Gartner Magic Quadrant for CPaaS" — [Vonage newsroom](https://www.vonage.com/about-us/newsroom/press-releases/press-release-landing-page/Vonage-Ranked-1-for-Video-in-the-2026-Gartner-Critical-Capabilities-for-Communications-Platform-as-a-Service-CPaaS-and-a-Leader-in-the-2026-Gartner-Magic-Quadrant-for-CPaaS/58912aa8-9377-496f-ae28-f020de07ceff/) (vendor press release)
- A third-party blog (updated Nov 2026) says there is no announced end-of-life for Vonage Video API, and that the product Vonage is sunsetting is the separate Meetings API — [Fora Soft blog](https://www.forasoft.com/blog/article/vonage-video-api-alternative) (third-party, not Vonage)
- **Zoom Video SDK:** A Zoom developer-forum answer (8 Sep 2026) says the Video SDK "now falls under the Build Platform", with 20 free credits for new sign-ups — [Zoom devforum: Zoom video sdk pricing](https://devforum.zoom.us/t/zoom-video-sdk-pricing/146241.md). The Video SDK product page now advertises "20 free credits" and a "500 credits plan" — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/)
- **Amazon IVS Real-Time:** actively developed. Web Broadcast SDK version 1.42.0, with release notes dated 19 Nov 2026 — [IVS Web Broadcast SDK guide](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/broadcast-web.html). EventBridge examples in the docs show event times from Nov 2025 (token exchange, replication features) — [IVS EventBridge docs](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html)

### Inferences
- Twilio has already announced an end-of-life once (2024) and reversed it. Its large-audience product (Twilio Live) was actually shut down. This is a real "will it last?" risk compared with AWS or Vonage, even though Video is active today.
- The Chime SDK core is safe for now. But AWS is trimming Chime SDK side features (SIP media apps, Proxy Sessions) in 2026, so the risk of slow decline is higher than for IVS, which AWS is clearly investing in.
- Zoom changed its Video SDK commercial model in 2025–2026 (from PAYG with 10,000 free minutes to prepaid credits). Older blog numbers about "10,000 free minutes" should not be relied on.

### Gaps
- No Twilio statement written in 2026 that says "the 5 Dec 2026 date no longer applies" was found. Only the Oct 2024 reversal and later feature releases. Ask Twilio sales for a written product-continuity statement.
- No official date found for when Zoom ended the Video SDK pay-as-you-go plan for new sign-ups.

## 2. Exact price lists and worked monthly/yearly cost at 100, 300, 500, 1,000 viewers

### Takeaway
Cheapest for our pattern is **Amazon IVS Real-Time**. At India rates it costs **$41.53/month (₹3,655) / $498.78/year (₹43,893)** for 100 viewers, including an HD composite recording to S3. Next is **Amazon Chime SDK** at about $48.82/month (₹4,296). **Zoom Video SDK** has a $100/month minimum (₹8,800). **Twilio** (~$108.60) and **Vonage** (~$117.01) cost more than twice as much. Twilio also cannot hold 100 viewers in one room (50-participant cap). At 1,000 viewers: IVS ≈ $400/month, Chime ≈ $455, Zoom ≈ $820–$900, Twilio ≈ $1,044 (not possible in one room), Vonage ≈ $1,076 for WebRTC delivery (≈ $431 if switched to its HLS broadcast mode).

### Cited Findings — price lists
**Amazon IVS Real-Time Streaming** — [AWS IVS pricing](https://aws.amazon.com/ivs/pricing/)
- Billed per participant-hour. Hosts (publishers) and viewers (subscribers) pay the **same rate**. There is no separate publisher/subscriber price and no resolution tiers for real-time. Metered to the second. A host alone on a stage is still billed. An empty stage costs nothing.
- The rate depends on where the participant connects from, not where the stage was created. Participants in Mumbai/India pay India rates.
- **India: $0.092/participant-hour for the first 10,000 h/month**, $0.084 next 40,000 h, $0.078 next 100,000 h, $0.070 next 350,000 h, $0.062 over 500,000 h. North America/Europe: $0.072 first tier. Audio-only is 1/10 of the rate (India $0.0092).
- Server-side composition: **SD $0.15, HD $0.30, Full HD $0.60 per rendition-hour**. Client-side composition is free. When output goes to S3, standard S3 storage/request costs apply.
- Free tier: 20 participant-hours/month for the first 12 months. From 15 Jul 2025, new AWS customers get up to $200 in Free Tier credits usable on IVS (free plan lasts 6 months; credits must be used within 12 months).
- AWS's own Example Five: 2 hosts + 100 viewers, ten 2-hour events, 2,040 participant-hours × $0.072 = $146.88. (The page's Example One has line items that do not add up; noted by the fetch.)
- No per-GB data-transfer charge is listed for real-time participants.

**Amazon Chime SDK** — [AWS Chime SDK pricing](https://aws.amazon.com/chime/chime-sdk/pricing/)
- WebRTC media: **$0.0017 per attendee-minute**, whatever the media type. Billed in 6-second steps (6-second minimum). Standard sessions: up to 250 interactive participants, video up to 720p. HD sessions: up to 25 participants, video up to 1080p.
- Media replication (for more than 250 people): **$0.0085 per minute per replica WebRTC session**, on top of attendee-minutes.
- Media capture: **$0.0125/min for 1080p composited** media; $0.0017/stream-minute for individual streams. Concatenation (joining chunks into one file): **$0.002/min**. S3 storage and transfer extra.
- Live connector (RTMP out): $0.09/stream-minute for HD.
- No free tier described. Volume discounts only with minimum commitments (contact sales).
- AWS's Example 4 ("LMS with 1080p capture") prices WebRTC at $3.162 for 30 attendees × 60 min. That equals 31 × 60 × $0.0017, which means the capture pipeline is billed as one extra attendee. (One example on the page, Example 5, has a stated total that does not match its parts.)

**Twilio Video** — [Twilio Video pricing](https://www.twilio.com/en-us/video/pricing) ("Pricing current as of December 2026")
- Group Rooms: **$0.004 per participant-minute**.
- Recordings: $0.004 per participant-minute (audio and video track recordings).
- Compositions (combine into one MP4): **$0.01 per composed minute**.
- Storage: $0.00167/GB/day, first 10 GB free.
- Transcription: $0.027 per room-minute.
- Free trial credit offered (amount not stated).

**Vonage Video API** — [Vonage UK pricing page](https://www.vonage.co.uk/communications-apis/video/pricing) (the US page returned HTTP 403 to the fetcher)
- **$0.00410 per participant-minute** (€0.00350). Pay as you go, commitment optional, volume discounts on request. **No monthly minimum or plan fee listed.**
- 100,000 free minutes for new customers (75,000 video + 25,000 advanced features).
- Archiving (recording): individual streams $0.01295/min; **composed SD $0.02600, HD $0.03630, Full HD $0.04660 per archive-minute**.
- Experience Composer: $0.02070/min (+ archive price for webview archives).
- Live streaming: WebRTC broadcast "charged at standard usage pricing, up to 15,000 participants". HLS: content composition SD $0.0725 / HD $0.1035 / FHD $0.13 per session-minute, plus HLS viewer-minutes $0.00155 (up to HD) or $0.00310 (FHD). RTMP streaming included.
- Paid add-ons per month: e.g. regional media zones $550 (EU+US) or $1,100 (Germany, Canada, Australia, Japan, Singapore, South Korea, Brazil). Encrypted composed recordings $550. Enterprise environment $1,100.
- The participant-minute rate is higher in sessions with many publishers: 26–35 active publishers $0.01865, 36+ $0.02275 — [Vonage support article (search summary)](https://api.support.vonage.com/hc/en-us/articles/6646227378204-How-does-participant-based-video-pricing-work) (page returned 403; figures from search snippet). Does not affect us (1 publisher).
- **Conflict:** third-party aggregators list older archive prices ($0.0125 individual, $0.025 SD, $0.035 HD, $0.045 FHD) and a 5% automatic discount above 100,000 participant-minutes/month — [search summary citing apis.io / frontdeskreview, "Updated June 2026"](https://frontdeskreview.com/software/video-api/vonage-video/). The Vonage-owned UK page is more authoritative. Its higher numbers look like a later price rise. The 5% discount was not confirmed on a Vonage page.

**Zoom Video SDK** — sources conflict:
- **Old official page (undated, ©2021):** "Pay As You Go": $0 annual fee, **10,000 included minutes/month, $0.0035 per minute** after that. Minutes are per participant (5 people × 10 min = 50 min). Partial minutes round up — [explore.zoom.us Video SDK rates](https://explore.zoom.us/docs/en-us/video-sdk-rates.html). *Page is old (copyright 2021). Treat as outdated for new sign-ups.*
- **Current model (2026):** the Video SDK is sold through the **Zoom Build Platform** using prepaid "Universal Credits" shared across products. New users get 20 free credits. A 500-credit plan gives "greater savings" — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/); [Zoom Platform Studio docs](https://developers.zoom.us/docs/build/platform-studio/); [Zoom devforum, Sep 2026](https://devforum.zoom.us/t/zoom-video-sdk-pricing/146241.md). Zoom's developer pricing page lists no per-minute rates (says "billed on a minutes usage basis") — [zoom.us/pricing/developer](https://zoom.us/pricing/developer)
- **Plan prices (third-party, competitor, 8 May 2026, citing Zoom's Build Platform Value page accessed 23 Apr 2026):** Entry **$100/month = 100 credits**. Pro $450/month = 500 credits (10% saving). Enterprise custom. **No true pay-as-you-go; minimum $100/month.** Worked example: 28,571 session-minutes = 100 credits, i.e. **$0.0035 per participant-minute**. Cloud recording **$0.01/min**, recording storage **$0.25/GB**, recording transcript $0.0075/min. Unused credits may not roll over (depends on contract) — [Tencent RTC blog: Zoom Video SDK pricing 2026](https://trtc.io/blog/details/zoom-video-sdk-pricing-2026). *Third-party competitor source. The per-minute rate matches Zoom's old page.*
- Older recording prices (Dec 2023 Zoom forum): $0.01/min on Universal Credit plans, $0.015/min on PAYG; an older add-on of $100/month for 30,000 recording minutes is also mentioned — [Zoom devforum: Pricing for Video SDK recording module](https://devforum.zoom.us/t/pricing-for-zoom-video-sdk-recording-module/97925). *Pre-2025, outdated.*

### Cited Findings — worked costs (our usage)
Formulas use the rates above. Recording = one composite of 259.8 min/month or 3,120 min/year.

**A. Amazon IVS Real-Time (India rate $0.092/participant-hour, all cases stay in the first 10,000 h/month tier) + HD server-side composition to S3 ($0.30/h)**
| Viewers | Video $/month | Rec $/month | **Total $/month** | **₹/month** | Video $/year | Rec $/year | **Total $/year** | **₹/year** |
|---|---|---|---|---|---|---|---|---|
| 100 | 40.23 | 1.30 | **41.53** | **3,655** | 483.18 | 15.60 | **498.78** | **43,893** |
| 300 | 119.91 | 1.30 | **121.21** | **10,666** | 1,439.98 | 15.60 | **1,455.58** | **128,091** |
| 500 | 199.58 | 1.30 | **200.88** | **17,677** | 2,396.78 | 15.60 | **2,412.38** | **212,289** |
| 1,000 | 398.76 | 1.30 | **400.06** | **35,205** | 4,788.78 | 15.60 | **4,804.38** | **422,785** |
Plus S3 storage (not computed). Year-1 offsets: 20 free participant-hours/month (≈ $1.84/month) and up to $200 in new-account credits.

**B. Amazon Chime SDK ($0.0017/attendee-minute; one primary session holds 250; each extra 250 needs a replica at $0.0085/min) + 1080p media capture ($0.0125/min) + concatenation ($0.002/min) + capture bot billed as one attendee ($0.0017/min)**
Replicas needed: 100 → 0; 300 → 1; 500 → 2; 1,000 → 4 (4 is the default quota; see section 10). Recording = $4.21/month, $50.54/year.
| Viewers | Attendee $/mo | Replica $/mo | **Total incl. rec $/month** | **₹/month** | **Total incl. rec $/year** | **₹/year** |
|---|---|---|---|---|---|---|
| 100 | 44.61 | 0 | **48.82** | **4,296** | **586.24** | **51,589** |
| 300 | 132.94 | 2.21 | **139.36** | **12,264** | **1,673.56** | **147,273** |
| 500 | 221.27 | 4.42 | **229.90** | **20,231** | **2,760.88** | **242,957** |
| 1,000 | 442.10 | 8.83 | **455.14** | **40,052** | **5,465.92** | **481,001** |
Video only (no recording), 100 viewers: $44.61/month (₹3,926), $535.70/year (₹47,142). No free tier.

**C. Zoom Video SDK (Build Platform; $0.0035/participant-minute, recording $0.01/min; credit assumed = $1 on Entry; Entry $100 = 100 credits, Pro $450 = 500 credits)**
| Viewers | Usage $/month (video + rec) | Plan that fits | **Billed $/month** | **₹/month** | **Billed $/year** | **₹/year** |
|---|---|---|---|---|---|---|
| 100 | 91.84 + 2.60 = 94.44 | Entry | **100** | **8,800** | **1,200** | **105,600** |
| 300 | 273.70 + 2.60 = 276.30 | none exact; Pro | **450** (≈ 300 if Zoom sells 3 Entry blocks / top-ups: unknown) | **39,600** (≈ 26,400) | **5,400** | **475,200** |
| 500 | 455.56 + 2.60 = 458.16 | Pro | **450** | **39,600** | **5,400** | **475,200** |
| 1,000 | 910.21 + 2.60 = 912.81 | Enterprise (custom) | ≈ **822–900** (Pro rate ×913 credits, or 2× Pro) | ≈ **72,300–79,200** | ≈ **9,860–10,800** | ≈ **867,700–950,400** |
Plus $0.25/GB recording storage in Zoom cloud. Under the old PAYG page (10,000 free minutes/month), video-only cost would have been $56.84 / $238.70 / $420.56 / $875.21 per month. That plan appears closed to new sign-ups.

**D. Twilio Video ($0.004/participant-minute) + recording of host tracks ($0.004/min) + composition ($0.01/min) = $3.64/month, $43.68/year. ONLY THEORETICAL: one room holds at most 50 participants (section 10).**
| Viewers | Video $/mo | **Total $/month** | **₹/month** | **Total $/year** | **₹/year** |
|---|---|---|---|---|---|
| 100 | 104.96 | **108.60** | **9,557** | **1,304.16** | **114,766** |
| 300 | 312.80 | **316.44** | **27,847** | **3,800.16** | **334,414** |
| 500 | 520.64 | **524.28** | **46,137** | **6,296.16** | **554,062** |
| 1,000 | 1,040.24 | **1,043.88** | **91,861** | **12,536.16** | **1,103,182** |

**E. Vonage Video API (WebRTC, $0.0041/participant-minute) + HD composed archive ($0.0363/min) = $9.43/month, $113.26/year**
| Viewers | Video $/mo | **Total $/month** | **₹/month** | **Total $/year** | **₹/year** |
|---|---|---|---|---|---|
| 100 | 107.58 | **117.01** | **10,297** | **1,405.25** | **123,662** |
| 300 | 320.62 | **330.05** | **29,044** | **3,963.65** | **348,801** |
| 500 | 533.66 | **543.09** | **47,792** | **6,522.05** | **573,940** |
| 1,000 | 1,066.25 | **1,075.68** | **94,660** | **12,918.05** | **1,136,788** |
Year-1 offset: 75,000 free video minutes ≈ $307.50 one-time. Vonage **HLS broadcast alternative** at 1,000 viewers: 259,800 viewer-min × $0.00155 = $402.69, + HD composition 259.8 × $0.1035 = $26.89, + host WebRTC $1.07 = **≈ $430.65/month (₹37,897)**. At 100 viewers on HLS: ≈ $68.23/month.

### Inferences
- The 300 GB/month data figure does not change any of these bills. None of the five pricing pages lists a per-GB delivery charge for real-time video. Delivery is included in the per-minute or per-hour price.
- IVS's India rate ($0.092/h = $0.00153/participant-minute) is about 10% cheaper per minute than Chime ($0.0017) and about 2.6× cheaper than Twilio/Vonage ($0.004–0.0041). The gap grows linearly with viewers.
- Screen share may add a participant. In IVS, screen share in a composition is set up as a separate publisher (the docs have a dedicated "Enabling Screen Share" guide), which would add about 4.33 participant-hours ≈ $0.40/month. In Chime, a content share may also be billed as an extra attendee (about $0.44/month). Both are tiny.
- Zoom's $100/month floor makes it about 2.4× IVS at 100 viewers. Its jump from Entry to Pro (or custom) between 100 and 300 viewers makes cost grow in steps, not smoothly.
- Vonage only becomes cost-competitive at 1,000 viewers if we switch viewers to HLS. That gives up real-time interaction (viewers can't be promoted to talk without moving them back into the WebRTC session).

### Gaps
- Zoom: the exact current Build Platform price list (credit price per plan, top-up/overage rules, rollover) could not be read on a Zoom page (zoom.us/pricing/developer shows no rates; the zoom.com Video SDK pricing URL returned 404). Ask Zoom: "Price per credit on Entry/Pro, can we buy extra credits at $1 each, do unused credits expire, is a monthly plan required, INR billing?"
- Vonage US pricing page (vonage.com) returned 403. Figures are from the Vonage UK site, which shows USD prices. Ask Vonage to confirm the USD rate for India billing and whether the 5% discount above 100k minutes still exists.
- Twilio trial credit amount not found.
- S3 storage cost for the recordings not computed (no Mumbai S3 rate fetched).

## 3. Recording (built in? composite? straight to our own S3? extra cost?)

### Takeaway
Amazon IVS and Chime SDK both write a composite recording **straight to our own S3 bucket in Mumbai** at low cost (IVS HD $0.30/h; Chime about $0.97/h including concatenation). Vonage can upload a composed MP4 to our S3 bucket ($0.0363/min HD, ≈ $2.18/h). Twilio can put compositions in our S3, but recordings must first stay in Twilio's cloud to be composed. Zoom records to Zoom's cloud ($0.01/min + $0.25/GB storage). We would need to download recordings to S3 ourselves.

### Cited Findings
- IVS server-side composition mixes all stage participants' audio and video and sends it "to an IVS channel … or an S3 bucket". It is configured with a StorageConfiguration (S3 bucket) and an EncoderConfiguration (resolution, bitrate). Layouts are grid or picture-in-picture, with a "featured participant" slot. It stops automatically if no one publishes for 60 s — [IVS server-side composition](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/server-side-composition.html); [SSC overview](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/ssc-overview.html)
- IVS composition quotas: max 2 destinations per composition, max 24 h duration, 12 publishers' video included, 5 compositions per stage, 20 per account (adjustable) — [IVS service quotas](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/service-quotas.html)
- IVS also has individual participant recording to S3, with EventBridge "Recording Start/End/Failure" events. The S3 key format is `<stage_id>/<session_id>/<participant_id>/<timestamp>`. There is an option to merge fragmented recordings after reconnects — [IVS EventBridge docs](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html)
- Chime SDK media capture: 1080p composited at $0.0125/min, plus concatenation $0.002/min. "S3 storage and transfer fees are extra" — [Chime SDK pricing](https://aws.amazon.com/chime/chime-sdk/pricing/). Media pipelines can run in ap-south-1: it is listed in both "MediaPipelineControlRegions" and "MediaPipelineDataRegions" — [Chime SDK meeting regions](https://docs.aws.amazon.com/chime-sdk/latest/dg/chime-sdk-meetings-regions.html)
- Vonage archives can be uploaded to your own S3 bucket (set in the Dashboard or by REST API; needs `s3:PutObject`). A composed archive lands as `<AppID>/<archiveID>/archive.mp4`, a single MP4. If upload fails and fallback is off, the archive status becomes "failed". SSE-S3 encryption is an option — [Vonage: Archiving using AWS S3](https://developer.vonage.com/video/guides/archiving/using-s3); [Vonage archiving overview](https://developer.vonage.com/en/video/guides/archiving/overview)
- Twilio supports external S3 storage for both Recordings and Compositions (all Video customers since Jan 2022, no extra charge). But "recordings held in an external bucket can't be composed". The workaround is to keep recordings in Twilio's cloud long enough to compose them, then delete them — [Twilio: Storing in AWS S3](https://www.twilio.com/docs/video/tutorials/storing-aws-s3); [Twilio changelog Jan 2022](https://www.twilio.com/en-us/changelog/external-storage-for-video-recordings-is-available-to-all)
- Zoom: cloud recording $0.01/min plus $0.25/GB storage on Build Platform (third-party) — [Tencent RTC blog](https://trtc.io/blog/details/zoom-video-sdk-pricing-2026). A custom recording bot counts as a normal participant — [Zoom devforum, Oct 2026](https://devforum.zoom.us/t/video-sdk-web-2-4-7-limits-known-issues-for-high-concurrency-8-hour-sessions-mobile-browsers/147457.md). The Zoom Video SDK product page does not mention cloud recording — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/)

### Inferences
- For "composite recording straight to our S3 in ap-south-1", IVS and Chime fit best: both are AWS services in the same account and region. Vonage is a close second (single MP4 directly into our bucket; bucket region not restricted except China).
- Zoom recording would need an extra job to copy files from Zoom's cloud to our S3, and they would sit in Zoom storage for a while (storage fees, data in a third party).

### Gaps
- The IVS composite recording file format in S3 (HLS segments + playlist vs a single MP4) was not confirmed in the pages fetched. Check "IVS composite recording" docs before choosing. If it is HLS, it plays directly with our signed-URL video player, but it is not a single MP4.
- Whether the Vonage archiver or IVS composition adds billable participant-minutes was not stated (Chime's capture does, per its pricing example).
- Zoom cloud recording upload to a customer S3 bucket: not found.

## 4. Phone browsers (Android Chrome, iOS Safari), no app install; adaptive quality / simulcast

### Takeaway
All five offer a web SDK that runs in Chrome on Android and Safari on iOS with no app install. Chime documents phone browser support most clearly ("audio and video only, no content sharing" from phones, which is fine for viewers) and documents simulcast. Zoom's web SDK has a long history of iOS Safari complaints.

### Cited Findings
- Chime SDK JS supported browsers: iOS Safari, Chrome, Firefox (latest three versions), WKWebView 14.3+; Android Chrome (latest three), Samsung Internet 12+, Chromium WebView. On phones: "Audio and video only, no content sharing". Simulcast sends two resolutions and "clients with bandwidth constraints automatically subscribe to the lower bitrate stream". JS supports up to 1280×720 at 30 fps without simulcast, 15 fps with simulcast. Max 25 simultaneous videos per meeting — [Chime SDK developer guide: Using the Amazon Chime SDK](https://docs.aws.amazon.com/chime-sdk/latest/dg/meetings-sdk.html)
- IVS real-time: max publish resolution 720p. Max participant download bitrate 8.5 Mbps — [IVS service quotas](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/service-quotas.html). IVS recommends publishing from a non-browser source (e.g. OBS) when stability is a priority, because browser publishing is "subject to the constraints and variability of browser environments" — [IVS Web Broadcast SDK guide](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/broadcast-web.html)
- Zoom staff (Oct 2026): "Mainstream browsers like Chrome and Safari support WebRTC on iOS and Android", except some niche browsers bundled by phone makers. No known issues listed for long sessions — [Zoom devforum, Oct 2026](https://devforum.zoom.us/t/video-sdk-web-2-4-7-limits-known-issues-for-high-concurrency-8-hour-sessions-mobile-browsers/147457.md). Zoom recommends calling `checkSystemRequirements()` before init and preloading WebAssembly assets — [Zoom Video SDK web sessions](https://developers.zoom.us/docs/video-sdk/web/sessions/)
- Zoom iOS Safari history: staff once called iOS/Safari problems "a limitation of the Web SDK" pending Apple APIs. Threads note Safari 15.4+ is required, and a Mar 2026 thread reports "iOS 26.1 issue connecting and joining call on Safari" — [Zoom devforum search results](https://devforum.zoom.us/t/video-not-working-on-ios-safari-with-web-sdk/89222.md); [Zoom browser support](https://developers.zoom.us/docs/video-sdk/web/browser-support/). Competitor Daily.co argues the Zoom web SDK's canvas-based rendering "creates performance and responsiveness issues" — [Daily blog](https://www.daily.co/blog/zoom-web-sdk-technical-notes/) (competitor)
- Zoom Web Video SDK features need cross-origin isolation headers (SharedArrayBuffer/COEP). Developers report conflicts with third-party iframes — [Zoom devforum: COEP conflicts](https://devforum.zoom.us/t/zoom-web-video-sdk-virtual-background-coep-requirement-conflicts-with-third-party-iframe/144671)
- Twilio added GA support for Samsung Internet (Apr 2026) — [Twilio changelog](https://www.twilio.com/en-us/changelog?products=video)

### Inferences
- Viewers mostly receive video, so the "no content sharing from phones" limits (Chime) do not matter. Only the host needs a desktop browser for slides.
- Zoom's COEP/SharedArrayBuffer requirement may clash with other embeds on our Next.js pages (payment widgets, analytics iframes). That is extra integration risk.

### Gaps
- Simulcast / adaptive-bitrate details for IVS real-time viewers, Vonage (scalable video) and Twilio were not confirmed in fetched pages.
- No measured 4G/patchy Wi-Fi quality data for India found for any vendor.

## 5. Access control (server-signed short-lived per-user token with role; one account on two devices)

### Takeaway
All five use server-issued tokens with roles. IVS (publish/subscribe capabilities, 12 h default TTL, our own ES384-signed JWT possible), Vonage (subscriber/publisher/moderator, max 24 h TTL), Zoom (JWT with host/participant role and session password). None was found to block one account joining from two devices automatically. We must enforce that ourselves (one token per join, and kick the older connection).

### Cited Findings
- IVS: tokens come from the `CreateParticipantToken` API or are self-signed JWTs (ES384 key pair whose public key is imported into IVS). Capabilities are `allow_publish` / `allow_subscribe` (subscribe-only tokens possible). Default TTL is 12 h, maximum 14 days. `jti` is a unique participant ID per token. `user_id` (≤128 chars) and `attributes` (≤1 KB) are "exposed to all stage participants and should not be used for personally identifying … information" — [IVS: Distribute tokens](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/getting-started-distribute-tokens.html). Token exchange can upgrade a viewer to publisher without rejoining (EventBridge "Token Exchanged" event) — [IVS EventBridge](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html). A `DisconnectParticipant` API exists — [IVS quotas (API list)](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/service-quotas.html)
- Vonage: roles subscriber, publisher, publisher-only, moderator (moderator can force-disconnect, force-unpublish, mute). Default and **maximum** token expiry is 24 h, checked only at connect time. Connection data is ≤1,000 chars, and the docs warn against personal info because it "may be visible to other participants and in Vonage's internal logs". "Do not store tokens or [try] to reuse them." — [Vonage: Create token](https://developer.vonage.com/en/video/guides/create-token)
- Zoom: JWT `role_type` 1 = host, 0 = participant. Session name must match `tpc`. Optional session password (≤10 chars). Optional waiting room ("OnHold"). JWT validity must cover the whole session, or reconnects after network jitter fail — [Zoom Video SDK web sessions](https://developers.zoom.us/docs/video-sdk/web/sessions/); [Zoom devforum, Oct 2026](https://devforum.zoom.us/t/video-sdk-web-2-4-7-limits-known-issues-for-high-concurrency-8-hour-sessions-mobile-browsers/147457.md)
- Chime: each attendee gets a unique join token, "an opaque secret key that your server application must securely transfer to the client" — [Chime SDK developer guide](https://docs.aws.amazon.com/chime-sdk/latest/dg/meetings-sdk.html)

### Inferences
- For our "no PII in third parties/logs" rule, use an opaque internal ID (not name/phone) as user_id/connection data in IVS and Vonage. Both docs warn that these fields are visible to everyone.
- To stop one account on two devices: on each join, create a new participant/attendee for that user and disconnect the previous one (IVS `DisconnectParticipant`, Vonage forceDisconnect, Chime DeleteAttendee, Zoom host remove). This is our own logic. No vendor provides it as a setting.

### Gaps
- Chime join-token expiry and attendee "capabilities" (send/receive restrictions) not fetched. Twilio access-token TTL and grants not fetched.

## 6. Attendance (join/leave events into our database)

### Takeaway
Vonage (connectionCreated/Destroyed webhooks with our token data) and Chime (AttendeeJoined/Left via EventBridge/SQS/SNS) fit attendance tracking well. IVS EventBridge only reports *publishers* (Published/Unpublished), not viewers. Viewer attendance needs the `ListParticipants`/`ListParticipantEvents` APIs or client-side pings. IVS events are best-effort and can be hours late or out of order.

### Cited Findings
- Vonage session-monitoring webhooks (HTTP POST JSON): sessionCreated/Destroyed, **connectionCreated / connectionDestroyed** (with connection `data` from the token, ms timestamps, and reasons such as clientDisconnected, networkDisconnected, forceDisconnected), streamCreated/Destroyed (videoType camera/screen). Signed callbacks are supported — [Vonage: Session monitoring](https://developer.vonage.com/en/video/guides/session-monitoring)
- Chime: meeting events "such as `AttendeeJoined`" go to EventBridge, SQS or SNS in the meeting's control region — [Chime SDK meeting regions](https://docs.aws.amazon.com/chime-sdk/latest/dg/chime-sdk-meetings-regions.html)
- IVS EventBridge stage events: Participant Published, Participant Unpublished, Participant Publish Error, Replication Start/End, Token Exchanged. Plus composition and recording state events. Delivery is "best-effort": events may be missing, "up to a few hours old", or out of order — [IVS EventBridge docs](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html). APIs `ListParticipants`, `ListParticipantEvents`, `ListStageSessions` exist (5 TPS) — [IVS quotas](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/service-quotas.html)
- Zoom Video SDK offers "server-side APIs and webhooks" — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/)

### Inferences
- For IVS, the simplest reliable attendance is our own server recording "joined" when it issues a token, plus a client heartbeat and leave event. Optionally reconcile after the class with `ListParticipants`/`ListParticipantEvents`.

### Gaps
- Exact Zoom Video SDK webhook names for user join/leave and Twilio participant status-callback events were not fetched.
- Whether IVS `ListParticipants` returns subscriber-only participants with join/leave times was not confirmed on a fetched page.

## 7. India: media regions and latency

### Takeaway
Chime SDK (ap-south-1 media + media-pipeline region) and Twilio (`in1` India media region) have documented India media regions. IVS bills Indian participants at India rates and has a Mumbai control region and India edge locations. Vonage's paid regional media zones do not include India. Zoom India media for the Video SDK was not documented.

### Cited Findings
- Chime SDK: ap-south-1 is listed as "recommended" in MeetingsControlRegions, MeetingsMediaRegions, MediaPipelineControlRegions and MediaPipelineDataRegions. You can hard-code the media region or call `nearest-media-region.l.chime.aws` — [Chime SDK meeting regions](https://docs.aws.amazon.com/chime-sdk/latest/dg/chime-sdk-meetings-regions.html)
- IVS: India is its own billing region ("Participants in Mumbai are billed at the India rates") — [IVS pricing](https://aws.amazon.com/ivs/pricing/). IVS console and APIs available in Asia Pacific (Mumbai) since Apr 2022 — [AWS What's New, Apr 2022](https://aws.amazon.com/about-aws/whats-new/2022/04/amazon-interactive-video-service-console-apis-additional-regions). IVS launched edge locations in India (Apr 2021) — [AWS What's New, Apr 2021](https://aws.amazon.com/about-aws/whats-new/2021/04/amazon-interactive-video-service-launches-edge-locations-in-india) (title only; page not opened). Real-time is available "in all AWS Regions where Amazon IVS is available" — [AWS News Blog](https://aws.amazon.com/blogs/aws/new-deliver-interactive-real-time-live-streams-with-amazon-ivs) (search summary)
- Twilio: media region `in1` = India (`in1.vss.twilio.com`). The media region is set per room (all participants share it) — [Twilio: Video regions and global low latency](https://www.twilio.com/docs/video/tutorials/video-regions-and-global-low-latency). A status incident ("issues connecting to video rooms in the in1 region") was reported in Aug 2026 and resolved — [isdown.app](https://isdown.app/status/ciptex/incidents/633955-twilio-issues-connecting-to-video-rooms-in-the-in1-region) (third-party status mirror)
- Vonage regional media zones (paid add-on): EU+US $550/month; Germany, Canada, Australia, Japan, Singapore, South Korea, Brazil $1,100/month. **India not listed** — [Vonage UK pricing](https://www.vonage.co.uk/communications-apis/video/pricing)

### Inferences
- With Chime (ap-south-1) or Twilio (in1), the media server sits in India, which should give the lowest round-trip time for Indian 4G users. IVS real-time routes through its global edge, and India has edge locations, so latency should also be low. Not measured.
- Vonage's lack of an India media zone does not mean no Indian media servers (the zones are for data-residency isolation), but it could not be confirmed.

### Gaps
- No published latency numbers for India for any vendor. Not confirmed whether Vonage routes Indian clients via Singapore or via India.
- Zoom Video SDK media location for Indian users not documented on pages fetched.
- Exact IVS real-time media points in India (vs Singapore) not confirmed.

## 8. Web SDK: React / Next.js, prebuilt UI vs build-your-own, own watermark overlay

### Takeaway
All five are "build your own UI" SDKs with plain JavaScript client libraries that work inside a React client component. Zoom says "Design your own UI" (with a UI Toolkit that was in beta). IVS has a React sample app. Chime has a JS library (and a React component library, not verified here). None of the pages mention a server-burned watermark. A per-user watermark would be our own HTML overlay on top of the video element.

### Cited Findings
- IVS provides a "Comprehensive React Real-Time Collaboration Demo" sample and CodePen samples. The Web Broadcast SDK handles join, publish, subscribe and WebRTC stats — [IVS Web Broadcast SDK guide](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/broadcast-web.html)
- Zoom Video SDK: "Design your own UI", customizable video composition and layouts, screen share, in-session chat, data streams, server APIs and webhooks, "3rd-party live streaming", 8+ platforms — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/). A Zoom blog announced a Video SDK "UI Toolkit (beta)" — [Zoom blog](https://careers.zoom.us/blogs/zoomblog/scale-your-innovation-with-zoom-s-video-sdk-universal-credit-plan-and-ui-toolkit-beta) (title only; not opened). Angular needs the SDK run outside the Angular zone — [Zoom web sessions](https://developers.zoom.us/docs/video-sdk/web/sessions/)
- Chime SDK: JS, iOS, Android, Windows client libraries. Data messages up to 2 KB for chat, reactions and "floor control" — [Chime SDK developer guide](https://docs.aws.amazon.com/chime-sdk/latest/dg/meetings-sdk.html)
- Vonage deprecated "Video Express" (its higher-level prebuilt layer) and recommends the "Video API Reference App" — [Vonage release notes](https://developer.vonage.com/en/video/product/release-notes)

### Inferences
- In Next.js, each SDK must load only in a `"use client"` island (all need browser WebRTC APIs). Zoom also needs COEP/COOP headers on that page.
- A moving per-user watermark (opaque ID) is easy as a CSS overlay in every SDK. It would not appear in the server composite recording. The recording would need its own watermark (e.g. at playback).

### Gaps
- React component library for Chime (amazon-chime-sdk-component-library-react) and Twilio React samples not verified on fetched pages.

## 9. Host tools

### Cited Findings
- Zoom: host (role 1) and managers. Managers can remove participants, rename, mute/unmute, lock screen sharing and admit people from hold. Only the host can end the session, transfer host or start a live stream. Idle host-only sessions end after 40 min by default (`sessionIdleTimeoutMins`) — [Zoom Video SDK web sessions](https://developers.zoom.us/docs/video-sdk/web/sessions/)
- Vonage: moderator token can force-disconnect, force-unpublish and mute streams — [Vonage: Create token](https://developer.vonage.com/en/video/guides/create-token)
- IVS: `DisconnectParticipant` API. Token exchange promotes or demotes a viewer (SUBSCRIBE → SUBSCRIBE+PUBLISH) live, and the composition layout updates automatically — [IVS EventBridge](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html); [SSC overview](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/ssc-overview.html)
- Chime: replica attendees can be promoted to the primary meeting (`promoteToPrimaryMeeting`/`demoteFromPrimaryMeeting`) — [Chime SDK media replication](https://docs.aws.amazon.com/chime/latest/dg/media-replication.html); data messages for "floor control" — [Chime SDK developer guide](https://docs.aws.amazon.com/chime-sdk/latest/dg/meetings-sdk.html)

### Inferences
- Zoom has the most built-in host features (waiting room, roles, mute, lock share). With IVS, Chime and Vonage, host controls are server API calls plus our own UI.

### Gaps
- Twilio host controls (remove participant via REST, mute) not fetched.

## 10. Participant limits per session

### Takeaway
**Twilio: 50 per room. It cannot host our 100-viewer class in one room.** Chime: 250 per session, up to 10,000 with paid replicas (default quota 4 replicas = 1,250). IVS: 12 publishers + 10,000 subscribers per stage (adjustable). Vonage: 15,000 connections per session (falls as publishers rise). Zoom: 1,000 on the product page vs 5,000 in the developer docs (conflict).

### Cited Findings
- Twilio: "Video Rooms can only accommodate up to 50 Participants" — [Twilio support: Can more than 50 participants join a video room](https://support.twilio.com/hc/en-us/articles/53168563654555-Can-More-Than-50-Participants-Join-a-Video-Room); [Twilio: Programmable Video quotas and limits](https://www.twilio.com/docs/video/programmable-video-limits)
- Chime: each WebRTC session supports 250 connections and "can be replicated up to 40 times for an additional 10,000 participants". Replica attendees see only primary-session presenters — [AWS What's New, Mar 2022](https://aws.amazon.com/about-aws/whats-new/2022/03/amazon-chime-10000-live-participants). The default quota is **4 replicas per primary meeting**, increase on request — [Chime SDK media replication docs](https://docs.aws.amazon.com/chime/latest/dg/media-replication.html); [Chime SDK FAQ](https://docs.aws.amazon.com/chime-sdk/latest/dg/chime-sdk-faq.html)
- IVS: stage publishers 12 (adjustable), stage subscribers **10,000** (adjustable). Concurrent publishers per region 1,000. Concurrent subscriptions per region 20,000. Max 24 h per participant. Composition includes video of up to 12 publishers — [IVS service quotas](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/service-quotas.html)
- Vonage: connection limit and stream limit are each 15,000 per session. Interactive broadcast capacity "depending on the number of active publishers". Only for routed sessions. HLS supports unlimited viewers beyond that — [Vonage: Live interactive video broadcasts](https://developer.vonage.com/en/video/guides/broadcast/interactive); [Vonage blog](https://developer.vonage.com/blog/21/05/11/video-api-better-interactive-broadcasts-and-recordings). An older repost cites a 3,000-client hard limit (likely outdated) — [DEV Community](https://dev.to/vonagedev/best-practices-for-multi-party-video-conferencing-with-the-vonage-video-api-i7a)
- Zoom: "Up to 1,000 co-hosts/participants per session" — [zoom.com Video SDK](https://www.zoom.com/en/video-sdk/). **Conflict:** "Up to 5,000 users can join a session" — [Zoom developer docs: web sessions](https://developers.zoom.us/docs/video-sdk/web/sessions/). A Feb 2026 forum thread asks which is correct — [Zoom devforum](https://devforum.zoom.us/t/what-is-the-session-participant-limit-max-capacity/141934.md). Zoom staff (Oct 2026): "no concurrency or duration limits" for hundreds of concurrent 8-hour sessions — [Zoom devforum](https://devforum.zoom.us/t/video-sdk-web-2-4-7-limits-known-issues-for-high-concurrency-8-hour-sessions-mobile-browsers/147457.md)

### Inferences
- At 1,000 viewers, Chime needs exactly 4 replicas (primary 250 + 4 × 250 = 1,250). That is at the default quota, with no headroom. Request an increase before growing.
- IVS, Vonage and Zoom all handle 1,000 viewers in one session at default limits (Zoom: if the 1,000 figure is right, it is exactly at the cap).
- Twilio would need several rooms plus a server-side relay of the host (e.g. its new Node.js Media SDK in beta). That is extra engineering and cost, so it is effectively ruled out for this use case.

### Gaps
- Whether the Zoom 5,000 limit applies to web-only sessions is unresolved. Ask Zoom.

## 11. Developer sentiment and notable complaints (2025–2026)

### Takeaway
Little first-hand 2025–2026 developer chatter was found (no useful Reddit/HN threads surfaced). What exists points to: Twilio trust damage from the EOL flip-flop; Chime SDK "slow decline" worries as AWS trims its features; long-running Zoom web SDK pain on iOS Safari and with COEP headers; Vonage seen as stable but pricey with paid add-ons.

### Cited Findings
- Twilio: the 2024 EOL announcement made customers start migrating. The reversal "gave two more years", but some had already left — [BlogGeek.me](https://bloggeek.me/twilio-programmable-video-back/). Competitors (Vonage, Agora, Dolby) published "migrate from Twilio" guides — [Vonage blog](https://developer.vonage.com/en/blog/vonage-welcomes-twilio-programmable-video-customers); [Agora blog](https://www.agora.io/en/blog/choosing-the-right-path-in-the-wake-of-twilio-video-exit) (vendor-biased)
- Chime SDK: legacy Chime-namespace APIs closed to new customers, replaced with new per-service namespaces (GitHub issue #2697) — [amazon-chime-sdk-js issue](https://github-redirect.dependabot.com/aws/amazon-chime-sdk-js/issues/2697). 2026 maintenance moves for SIP media apps and Proxy Sessions (see section 1)
- Zoom web SDK: iOS Safari problems described by Zoom staff as a Web SDK limitation; an iOS 26.1 Safari join issue thread (Mar 2026); COEP/iframe conflicts; competitor critique of canvas rendering performance — [Zoom devforum](https://devforum.zoom.us/t/video-not-working-on-ios-safari-with-web-sdk/89222.md); [Zoom devforum COEP](https://devforum.zoom.us/t/zoom-web-video-sdk-virtual-background-coep-requirement-conflicts-with-third-party-iframe/144671); [Daily blog](https://www.daily.co/blog/zoom-web-sdk-technical-notes/) (competitor)
- Zoom pricing confusion: developers asking in Sep 2026 whether "10,000 mins free" still exists, with links leading to "contact sales" — [Zoom devforum](https://devforum.zoom.us/t/zoom-video-sdk-pricing/146241.md). A competitor calls the model lacking "a true pay-as-you-go mode" — [Tencent RTC blog](https://trtc.io/blog/details/zoom-video-sdk-pricing-2026)
- IVS docs warn that EventBridge events are best-effort (late or out of order) and that browser publishing is less stable than OBS — [IVS EventBridge](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/eventbridge.html); [IVS Web SDK](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/broadcast-web.html)

### Inferences
- For a one-person team, IVS has the lowest bill and the fewest moving parts if we are already on AWS (S3 Mumbai, IAM, EventBridge). The main trade-off is the weaker viewer-attendance events.
- Chime gives the best attendance events and India media region at near-IVS cost, but carries a "will AWS keep investing?" risk.
- Vonage is the strongest "established video API" with good webhooks and MP4-to-S3, but costs about 2.8× IVS at every audience size (WebRTC mode).

### Gaps
- No systematic 2025–2026 Reddit/HN sentiment found for any of the five. Only vendor forums, analyst blogs and competitor blogs.
