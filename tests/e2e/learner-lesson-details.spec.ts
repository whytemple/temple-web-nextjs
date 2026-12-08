// Learner page, step 5 (docs/specs/course-content.md section 7): lesson description, skills and files under the player;
// Overview and Resources tabs; previous/next bar; "Up next" card; removed-lesson panel. Files are locked on a paid
// lesson and need a login on a free one.
// This file runs in its own Playwright projects AFTER the admin specs (see playwright.config.ts) because it seeds
// published lessons into a real course that those specs also use. Fake providers, test database only.
import { randomInt } from "node:crypto";
import path from "node:path";
import { expect, test } from "../support/fixtures";
import { enterCode, requestCode } from "../support/chat-e2e";
import {
  grantAccessByPhone,
  newLearnerPhone,
  removeLearnerSeed,
  removeRealCourse,
  seedLearnerLessons,
  seedRealCourse,
  trashLearnerLesson,
} from "../support/e2e";

const COURSE = "interview-modules";

test.describe("learner page: lesson description, skills and files", () => {
  test.use({ actionTimeout: 15_000 });
  test.describe.configure({ mode: "serial" });

  // Anonymous plays are limited per IP (30 an hour, counted in the server's memory). Each test pretends to be a new
  // visitor, the way a real proxy would, so repeated runs never use the limit up.
  test.beforeEach(async ({ page }) => {
    const ip = `10.${randomInt(1, 255)}.${randomInt(1, 255)}.${randomInt(1, 255)}`;
    await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
    // The test browser cannot decode the sample MP4 (no H.264), so the player would show "unavailable". Serve a tiny
    // WebM it can play instead, so the real player, its "ended" event and the Up next card are exercised.
    await page.route("**/sample/lecture.mp4*", (route) =>
      route.fulfill({ path: path.join(__dirname, "../fixtures/tiny.webm"), contentType: "video/webm" }),
    );
  });
  test.beforeAll(() => seedLearnerLessons(COURSE));
  test.afterAll(() => removeLearnerSeed(COURSE));

  test("a free lesson shows text, skills and files; a visitor must log in to download @smoke", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    const details = page.getByTestId("lesson-details");
    await expect(details.getByTestId("lesson-description")).toContainText("Line two of the free lesson");
    await expect(details.getByTestId("lesson-skills")).toContainText("Active listening");
    await expect(details.getByTestId("lesson-skills")).toContainText("Eye contact");
    const file = details.getByTestId("lesson-resource");
    await expect(file).toContainText("Free checklist");
    await expect(file).toContainText("notes.pdf");
    await expect(file.getByRole("link", { name: "Log in to download" })).toHaveAttribute("href", /\/login\?next=/);
    await expect(details.getByTestId("files-locked")).toHaveCount(0);
  });

  test("a paid lesson shows its text but locks the file", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    await page.getByTestId("lesson-row").filter({ hasText: "E2E learner paid" }).click();
    const details = page.getByTestId("lesson-details");
    await expect(details.getByTestId("lesson-description")).toContainText("The paid lesson text");
    await expect(details.getByTestId("lesson-skills")).toContainText("Negotiation");
    await expect(details.getByTestId("files-locked")).toContainText("Unlocks with the full course");
    await expect(details.getByTestId("lesson-resource")).toContainText("Paid workbook");
    await expect(details.getByRole("button", { name: /Download/ })).toHaveCount(0);
    await expect(details.getByRole("link", { name: /Log in/ })).toHaveCount(0);
    // No horizontal scroll on a phone.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test("a visitor on a paid lesson sees a login panel that returns to that lesson; a logged-in learner sees Buy @smoke", async ({
    page,
  }) => {
    await page.goto(`/learn/${COURSE}`);
    await row(page, "E2E learner paid").click();
    const panel = page.getByTestId("player-login");
    await expect(panel).toContainText("Log in to watch this lesson");
    await expect(page.getByTestId("player-locked")).toHaveCount(0);
    await expect(panel.getByText(/Buy to unlock/)).toHaveCount(0);
    const login = panel.getByRole("link", { name: "Log in" });
    const box = await login.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await expect(login).toHaveAttribute("href", /^\/login\?next=%2Flearn%2F.+%3Flesson%3D/);
    // The free preview stays one tap away.
    await panel.getByRole("button", { name: "Watch a free preview" }).click();
    await expect(page.getByTestId("real-player")).toBeVisible();
    await row(page, "E2E learner paid").click();

    await login.click();
    await enterCode(page, await requestCode(page, newLearnerPhone()));
    // Back on the same lesson, now logged in without the course: the Buy panel (unchanged), not the login panel.
    await expect(page).toHaveURL(new RegExp(`/learn/${COURSE}\\?lesson=`));
    await expect(row(page, "E2E learner paid")).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("player-locked").getByTestId("player-buy")).toBeEnabled();
    await expect(page.getByTestId("player-locked")).toContainText("Buy to unlock");
    await expect(page.getByTestId("player-login")).toHaveCount(0);
  });

  // docs/specs/payments.md, "Real courses": the same checkout as a sample course, with the fake gateway.
  test("a logged-in learner buys the course from a paid lesson; the lesson then plays and the course is in My Learning", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.goto(`/learn/${COURSE}`);
    await row(page, "E2E learner paid").click();
    await page.getByTestId("player-login").getByRole("link", { name: "Log in" }).click();
    await enterCode(page, await requestCode(page, newLearnerPhone()));
    await expect(page).toHaveURL(new RegExp(`/learn/${COURSE}\\?lesson=`));

    // A click before hydration does nothing, and the checkout's code loads on demand: click only while it is not open,
    // so a second click never lands on its backdrop.
    const dialog = page.getByRole("dialog");
    await expect(async () => {
      if (!(await dialog.isVisible())) await page.getByTestId("player-buy").click({ timeout: 2000 });
      await expect(dialog).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId("checkout-pay")).toBeVisible({ timeout: 15_000 });
    const buyer = page.getByTestId("checkout-buyer");
    await buyer.getByLabel("Full name").fill("Asha Verma"); // a new learner: name and email first (D101)
    await buyer.getByLabel("Email").fill("asha@example.com");
    await page.getByTestId("checkout-pay").click();
    await expect(page.getByTestId("checkout-success")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Close", exact: true }).click();

    // Owned now (the checkout refreshed the page): the paid lesson plays and nothing is for sale.
    await expect(page.getByTestId("player-locked")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByTestId("real-player")).toBeVisible();
    await expect(row(page, "E2E learner paid")).toHaveAttribute("data-locked", "false");
    await expect(page.getByTestId("buy-course")).toHaveCount(0);

    await page.goto("/my-self");
    const card = page.getByRole("article").filter({ has: page.locator(`a[href^="/learn/${COURSE}"]`) });
    await expect(card).toContainText("Enrolled", { timeout: 15_000 });
    // An owned real course shows where the learner is (T4c): "Start learning" until a lesson is finished, then "Continue".
    await expect(card).toContainText(/Start learning|Continue learning/);
  });

  // The fake video provider gives a URL the test browser cannot decode, so "the video ended" is sent by hand.
  const endVideo = (page: import("@playwright/test").Page) =>
    page.locator("video").evaluate((v) => v.dispatchEvent(new Event("ended")));
  const row = (page: import("@playwright/test").Page, title: string) =>
    page.getByTestId("lesson-row").filter({ hasText: title });

  test("Overview shows the course text and computed skills; Resources groups files by lesson", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    const tabs = page.getByTestId("course-tabs");
    await expect(tabs.getByTestId("course-description")).not.toBeEmpty();
    await expect(tabs.getByTestId("course-outcomes").locator("li").first()).toBeVisible();
    await expect(tabs.getByTestId("course-skills")).toContainText("Negotiation");
    await expect(tabs.getByTestId("course-skills")).toContainText("Follow-up");

    await tabs.getByRole("tab", { name: /Resources/ }).click();
    const panel = tabs.getByTestId("course-resources");
    await expect(panel.getByRole("region", { name: "E2E learner free", exact: true })).toContainText("Free checklist");
    await expect(panel.getByRole("region", { name: "E2E learner paid" })).toContainText("Paid workbook");
    await expect(panel.getByRole("region", { name: "E2E learner paid" }).getByText("Locked")).toBeVisible();
    // Arrow keys move between tabs (focus follows).
    await tabs.getByRole("tab", { name: /Resources/ }).press("ArrowLeft");
    await expect(tabs.getByRole("tab", { name: "Overview" })).toBeFocused();
    await expect(tabs.getByTestId("course-description")).toBeVisible();
  });

  test("every lesson row shows a thumbnail, like a playlist; a locked lesson's is dimmed with a lock", async ({
    page,
  }) => {
    await page.goto(`/learn/${COURSE}`);
    const rows = page.getByTestId("lesson-row");
    await expect(rows.first()).toBeVisible();
    const count = await rows.count();
    expect(count).toBeGreaterThan(1);
    await expect(page.getByTestId("lesson-row-thumb")).toHaveCount(count);
    // The seeded lessons have no picture yet, so the tile shows its play icon; the paid lesson is locked for a visitor.
    await expect(row(page, "E2E learner paid").getByTestId("lesson-row-thumb")).toBeVisible();
    await expect(row(page, "E2E learner paid")).toHaveAttribute("data-locked", "true");
    await expect(row(page, "E2E learner free two")).toHaveAttribute("data-locked", "false");
  });

  test("the previous/next bar shows titles, dims the ends and marks a locked next lesson", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    const nav = page.getByTestId("lesson-nav");
    await expect(nav.getByTestId("nav-previous")).toBeDisabled();
    await expect(nav.getByTestId("nav-next")).toContainText("E2E learner free two");
    await nav.getByTestId("nav-next").click();
    await expect(row(page, "E2E learner free two")).toHaveAttribute("aria-current", "true");
    // Next of "free two" is the paid lesson: lock icon.
    await expect(nav.getByTestId("nav-next")).toContainText("E2E learner paid");
    await expect(nav.getByTestId("nav-next").getByLabel("Locked")).toBeVisible();
    await expect(nav.getByTestId("nav-previous")).toContainText("E2E learner free");
    const box = await nav.getByTestId("nav-next").boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test("Up next: Cancel stops the countdown; otherwise the next lesson starts by itself", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    await expect(page.getByTestId("real-player")).toBeVisible();
    await endVideo(page);
    await expect(page.getByTestId("up-next")).toContainText("E2E learner free two");
    await expect(page.getByTestId("up-next-countdown")).toBeVisible();
    await page.getByTestId("up-next").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId("up-next-countdown")).toHaveCount(0);
    await expect(page.getByTestId("up-next").getByRole("button", { name: "Next lesson" })).toBeVisible();
    await page.waitForTimeout(6500); // longer than the countdown: it must NOT have moved on
    await expect(row(page, "E2E learner free").first()).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("up-next")).toBeVisible();

    // Replay hides the card; ending again and waiting moves to the next lesson.
    await page.getByTestId("up-next").getByRole("button", { name: "Replay" }).click();
    await expect(page.getByTestId("up-next")).toHaveCount(0);
    await endVideo(page);
    await expect(row(page, "E2E learner free two")).toHaveAttribute("aria-current", "true", { timeout: 10_000 });
    // The new lesson starts by itself (the earlier click on Replay counts as the tap that allows it).
    await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
  });

  test("the player's own controls: play, speed, mute, seek, keys, full screen, idle fade, no download @smoke", async ({
    page,
  }) => {
    await page.goto(`/learn/${COURSE}`);
    const stage = page.getByTestId("real-player");
    await expect(stage).toBeVisible();
    const video = page.locator("video");
    const state = () =>
      video.evaluate((v: HTMLVideoElement) => ({
        paused: v.paused,
        muted: v.muted,
        rate: v.playbackRate,
        at: v.currentTime,
      }));
    // Our controls, not the browser's: no native control bar, and nothing that downloads.
    await expect(video).not.toHaveAttribute("controls", /.*/);
    await expect(stage.getByRole("button", { name: /download/i })).toHaveCount(0);
    for (const id of [
      "player-play",
      "player-back",
      "player-forward",
      "player-mute",
      "player-speed",
      "player-fullscreen",
    ]) {
      expect((await stage.getByTestId(id).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    // Play and pause with the button (retried: the first click can land before the page is interactive).
    const play = stage.getByTestId("player-play");
    await expect(async () => {
      await play.click();
      expect((await state()).paused).toBe(false);
    }).toPass({ timeout: 15_000 });
    await expect(play).toHaveAttribute("aria-label", /^Pause/);
    await video.evaluate((v: HTMLVideoElement) => (v.loop = true)); // the clip is 2 s: keep it playing for the next checks
    await play.click();
    await expect.poll(async () => (await state()).paused).toBe(true);
    await expect(play).toHaveAttribute("aria-label", /^Play/);

    // Speed goes 1x, 1.25x, 1.5x, 2x and round to 1x.
    const speed = stage.getByTestId("player-speed");
    await expect(speed).toHaveText("1x");
    for (const label of ["1.25x", "1.5x", "2x", "1x"]) {
      await speed.click();
      await expect(speed).toHaveText(label);
      expect((await state()).rate).toBe(parseFloat(label));
    }

    // Mute with the button and with the M key.
    await stage.getByTestId("player-mute").click();
    expect((await state()).muted).toBe(true);
    await expect(stage.getByTestId("player-mute")).toHaveAttribute("aria-label", "Unmute");
    await stage.focus();
    await page.keyboard.press("m");
    await expect.poll(async () => (await state()).muted).toBe(false);

    // Seek with the slider and the jump buttons. The tiny test clip cannot be seeked by the browser (it has no seek
    // index), so record what the controls ask the video to do instead of reading where it ended up.
    await video.evaluate((v: HTMLVideoElement) => {
      const asked: number[] = [];
      (window as unknown as { asked: number[] }).asked = asked;
      const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "currentTime")!;
      Object.defineProperty(v, "currentTime", {
        get: () => real.get!.call(v),
        set: (x: number) => (asked.push(x), real.set!.call(v, x)),
      });
    });
    const asked = () => page.evaluate(() => (window as unknown as { asked: number[] }).asked);
    await stage.getByTestId("player-seek").fill("1");
    await expect.poll(asked).toEqual([1]);
    await stage.getByTestId("player-forward").click();
    await expect.poll(async () => (await asked()).at(-1)).toBe(2); // 10 s forward is held at the end (2 s clip)
    await stage.getByTestId("player-back").click();
    await expect.poll(async () => (await asked()).at(-1)).toBe(0); // and 10 s back is held at the start
    await expect(stage.getByTestId("player-seek")).toHaveAttribute("aria-valuetext", /\d:\d\d \/ 0:0[12]/);

    // Keys on the stage: Space and K play and pause, the arrow jumps forward.
    await stage.focus();
    await page.keyboard.press("Space");
    await expect.poll(async () => (await state()).paused).toBe(false);
    await page.keyboard.press("k");
    await expect.poll(async () => (await state()).paused).toBe(true);
    const before = (await asked()).length;
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await asked()).length).toBe(before + 1);

    // The controls fade after 3 s of playing without activity, and come back on a move or a key.
    const controls = stage.getByTestId("player-controls");
    await page.keyboard.press("k");
    await expect(controls).toHaveAttribute("data-visible", "false", { timeout: 6000 });
    await page.keyboard.press("k"); // a key wakes them (and pauses)
    await expect(controls).toHaveAttribute("data-visible", "true");

    // Full screen is the whole stage (so the watermark and the Up next card stay), and the button exits it again.
    await stage.getByTestId("player-fullscreen").click();
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute("data-testid") ?? null))
      .toBe("real-player");
    await expect(stage.getByTestId("player-fullscreen")).toHaveAttribute("aria-label", "Exit full screen");
    await stage.getByTestId("player-fullscreen").click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  });

  test("Up next with a locked next lesson has no countdown and asks a visitor to log in", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    await row(page, "E2E learner free two").click();
    await expect(page.getByTestId("real-player")).toBeVisible();
    await endVideo(page);
    const card = page.getByTestId("up-next");
    await expect(card).toContainText("E2E learner paid");
    // Logged out: a login link (not a Buy button) that comes back to the next lesson.
    await expect(card.getByTestId("up-next-buy")).toHaveCount(0);
    await expect(card.getByTestId("up-next-login")).toContainText("Log in to continue");
    await expect(card.getByTestId("up-next-login")).toHaveAttribute("href", /^\/login\?next=.*lesson%3D/);
    await expect(page.getByTestId("up-next-countdown")).toHaveCount(0);
    await page.waitForTimeout(6500);
    await expect(row(page, "E2E learner free two")).toHaveAttribute("aria-current", "true");
  });

  test("Up next on the last lesson says the course is complete", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    await row(page, "E2E learner last").click();
    await expect(page.getByTestId("real-player")).toBeVisible();
    await endVideo(page);
    await expect(page.getByTestId("up-next")).toContainText("Course complete");
    await expect(page.getByTestId("up-next").getByRole("button", { name: "Replay" })).toBeVisible();
  });

  test("a lesson removed while the page is open shows a friendly panel with Next lesson", async ({ page }) => {
    await page.goto(`/learn/${COURSE}`);
    await expect(page.getByTestId("real-player")).toBeVisible();
    await trashLearnerLesson(COURSE, "free two");
    await row(page, "E2E learner free two").click();
    const panel = page.getByTestId("player-removed");
    await expect(panel).toContainText("This lesson was removed");
    await panel.getByRole("button", { name: /Next lesson/ }).click();
    await expect(row(page, "E2E learner paid")).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("player-login")).toBeVisible(); // a visitor is asked to log in, not to buy
    // After a reload the removed lesson is gone from the list.
    await page.reload();
    await expect(row(page, "E2E learner free two")).toHaveCount(0);
  });
});

// Real courses live in the database (D98): a page made on the first request, hidden while it is a draft, listed in the
// catalog and on the home page once published.
test.describe("a database course on the public pages", () => {
  test.use({ actionTimeout: 15_000 });
  test.describe.configure({ mode: "serial" });
  const LIVE = "e2e-live-course";
  const DRAFT = "e2e-draft-course";

  test.beforeAll(async () => {
    await seedRealCourse(LIVE, "E2E Live Course", "published");
    await seedRealCourse(DRAFT, "E2E Draft Course", "draft");
    await seedLearnerLessons(LIVE);
  });
  test.afterAll(async () => {
    await removeRealCourse(LIVE);
    await removeRealCourse(DRAFT);
  });

  test("a published database course opens, shows its lessons and no placeholder text @smoke", async ({ page }) => {
    await page.goto(`/learn/${LIVE}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E Live Course");
    await expect(page.getByTestId("lesson-row")).toHaveCount(4);
    // No course text was saved: nothing is invented, and the computed skills come from the lessons.
    await expect(page.getByTestId("course-description")).toHaveText("");
    await expect(page.getByTestId("course-skills")).toContainText("Negotiation");
    await expect(page.getByText(/Placeholder/)).toHaveCount(0);
  });

  test("a draft course is not found for a visitor, and its name is not in the page title", async ({ page }) => {
    const response = await page.goto(`/learn/${DRAFT}`);
    await expect(page.getByText("E2E Draft Course")).toHaveCount(0);
    await expect(page.getByTestId("lesson-row")).toHaveCount(0);
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
    expect(await page.title()).not.toContain("E2E Draft Course");
    expect(response).not.toBeNull();
  });

  test("an unknown slug is not found", async ({ page }) => {
    await page.goto("/learn/e2e-no-such-course");
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();
  });

  test("the catalog and the home page list the published course, never the draft, real ones before samples", async ({
    page,
  }) => {
    await page.goto("/learn");
    const cards = page.locator("article:visible").filter({ has: page.locator("h3") }); // a card is an article (payments merge)
    await expect(cards.filter({ hasText: "E2E Live Course" })).toHaveCount(1);
    await expect(cards.filter({ hasText: "E2E Draft Course" })).toHaveCount(0);
    const firstSample = await cards.evaluateAll((els) =>
      els.findIndex((el) => el.querySelector('[data-testid="sample-badge"]')),
    );
    const live = await cards.evaluateAll((els) => els.findIndex((el) => el.textContent?.includes("E2E Live Course")));
    expect(live).toBeGreaterThanOrEqual(0);
    expect(live).toBeLessThan(firstSample); // real before samples
    await expect(page.getByTestId("sample-badge")).toHaveCount(9);
    // Search finds a database course by its computed skill.
    await page.getByRole("searchbox", { name: "Search courses" }).fill("negotiation");
    await expect(cards.filter({ hasText: "E2E Live Course" })).toHaveCount(1);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "E2E Live Course" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "E2E Draft Course" })).toHaveCount(0);
  });

  test("a published database course's card has Buy now, which opens the checkout in place", async ({ page }) => {
    await page.goto("/learn");
    const card = page.locator("article:visible").filter({ hasText: "E2E Live Course" });
    await expect(card.getByText("View course")).toHaveCount(0);
    // A click before hydration does nothing, and the checkout's code loads on demand: click only while it is not open.
    const dialog = page.getByRole("dialog");
    await expect(async () => {
      if (!(await dialog.isVisible())) {
        await card.getByRole("button", { name: "Buy E2E Live Course" }).click({ timeout: 2000 });
      }
      await expect(dialog).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId("checkout-total")).toHaveText("₹499", { timeout: 15_000 }); // seedRealCourse's price
    await expect(dialog).toContainText("E2E Live Course");
    await expect(page).toHaveURL(/\/learn$/);
  });

  test("a learner who bought a course that is now unpublished sees 'not available right now', not a lost page", async ({
    page,
  }) => {
    const phone = newLearnerPhone();
    await page.goto("/login?next=%2Flearn");
    await enterCode(page, await requestCode(page, phone));
    await expect(page).not.toHaveURL(/\/login/);

    // Logged in but without access: still just "not found" (a draft is not a secret to leak).
    await page.goto(`/learn/${DRAFT}`);
    await expect(page.getByTestId("course-unavailable")).toHaveCount(0);
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible();

    // With access: a calm panel with the course name, no lessons, and a way on.
    await grantAccessByPhone(phone, DRAFT);
    await page.goto(`/learn/${DRAFT}`);
    const panel = page.getByTestId("course-unavailable");
    await expect(panel).toContainText("E2E Draft Course");
    await expect(panel).toContainText("not available right now");
    await expect(panel).toContainText("Your access is safe");
    await expect(page.getByTestId("lesson-row")).toHaveCount(0);
    await expect(page.getByTestId("draft-strip")).toHaveCount(0); // that strip is for admins only
    await expect(panel.getByRole("link", { name: "Browse other courses" })).toHaveAttribute("href", "/learn");
  });
});
