import { describe, expect, it } from "vitest";
import { deviceContext, isBot, trafficFrom, utmTag } from "./analytics-context";

const ANDROID_PHONE =
  "Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const ANDROID_TABLET =
  "Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15";

describe("deviceContext", () => {
  it("tells phones, tablets and desktops apart, with the OS", () => {
    expect(deviceContext(ANDROID_PHONE)).toEqual({ deviceType: "mobile", os: "Android" });
    expect(deviceContext(ANDROID_TABLET)).toEqual({ deviceType: "tablet", os: "Android" });
    expect(deviceContext(IPHONE)).toEqual({ deviceType: "mobile", os: "iOS" });
    expect(deviceContext(WINDOWS)).toEqual({ deviceType: "desktop", os: "Windows" });
    expect(deviceContext(MAC)).toEqual({ deviceType: "desktop", os: "Mac OS X" });
  });

  it("says nothing without a user agent", () => {
    expect(deviceContext(null)).toEqual({});
    expect(deviceContext("")).toEqual({});
  });
});

describe("isBot", () => {
  it("drops crawlers and headless browsers, keeps people", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0 Safari/537.36")).toBe(true);
    expect(isBot(ANDROID_PHONE)).toBe(false);
    expect(isBot(null)).toBe(false);
  });
});

describe("utmTag", () => {
  it("keeps short lowercase tags", () => {
    expect(utmTag("Instagram")).toBe("instagram");
    expect(utmTag("newyear26_school-fair")).toBe("newyear26_school-fair");
  });

  it("drops anything that could be personal or free text", () => {
    expect(utmTag("9876543210")).toBeUndefined(); // a phone number
    expect(utmTag("call9876543210")).toBeUndefined();
    expect(utmTag("someone@example.com")).toBeUndefined();
    expect(utmTag("two words")).toBeUndefined();
    expect(utmTag("x".repeat(41))).toBeUndefined();
    expect(utmTag("")).toBeUndefined();
  });
});

describe("trafficFrom", () => {
  const own = "temple.example";

  it("is a campaign when the link had a utm_source, keeping only safe tags", () => {
    expect(trafficFrom({ utmSource: "instagram", utmMedium: "Paid_Social", utmCampaign: "launch_jan" }, own)).toEqual({
      trafficSource: "campaign",
      utmSource: "instagram",
      utmMedium: "paid_social",
      utmCampaign: "launch_jan",
    });
    expect(trafficFrom({ utmSource: "school_x", utmMedium: "flyer-stand-3", utmCampaign: "9876543210" }, own)).toEqual({
      trafficSource: "campaign",
      utmSource: "school_x",
      utmMedium: "other",
    });
  });

  it("classifies the referrer's site", () => {
    expect(trafficFrom({}, own)).toEqual({ trafficSource: "direct" });
    expect(trafficFrom({ referrer: "not a url" }, own)).toEqual({ trafficSource: "direct" });
    expect(trafficFrom({ referrer: "https://www.temple.example/learn" }, "temple.example:443")).toEqual({
      trafficSource: "internal",
    });
    expect(trafficFrom({ referrer: "https://www.google.co.in/" }, own)).toEqual({ trafficSource: "search" });
    expect(trafficFrom({ referrer: "https://l.instagram.com/" }, own)).toEqual({ trafficSource: "social" });
    expect(trafficFrom({ referrer: "https://www.youtube.com/watch?v=x" }, own)).toEqual({ trafficSource: "social" });
    expect(trafficFrom({ referrer: "https://some-blog.in/post" }, own)).toEqual({ trafficSource: "other_site" });
  });

  it("drops a utm_source that is not a safe tag and falls back to the referrer", () => {
    expect(trafficFrom({ utmSource: "9876543210", referrer: "https://www.bing.com/" }, own)).toEqual({
      trafficSource: "search",
    });
  });
});
