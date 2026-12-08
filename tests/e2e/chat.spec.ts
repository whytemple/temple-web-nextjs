// The chat screens at /discover in a real browser (375px "mobile" and "desktop" projects), against the TEST database.
// Needs network access: the invisible Cloudflare Turnstile widget (dummy keys) loads from Cloudflare.
// Counts and stages are derived from CURRENT_QUESTION_SET, never hardcoded.
import { expect, test, type Locator, type Page } from "../support/fixtures";
import { CURRENT_QUESTION_SET } from "../../src/modules/chat/question-set";
import { awayFromChat, endStopCooldown, latestOtp, newLearnerPhone } from "../support/e2e";
import { enterCode, openReportWithSeededQuiz } from "../support/chat-e2e";

const items = CURRENT_QUESTION_SET.items;
const lastStage = items[items.length - 1]!.stage;
// Items are asked in set order, so the last part is the trailing run of items with the last item's stage.
const lastPartSize = items.filter((item) => item.stage === lastStage).length;
const scoredCount = items.length;
const basicsCount = CURRENT_QUESTION_SET.basics.length;

/** Varied on purpose: no run of the same value, so no part is all-same (needs at least 2 questions per part). */
const varied = (i: number) => (i % 5) + 1;

async function requestCode(page: Page, phone: string): Promise<string> {
  await page.waitForFunction(() => "turnstile" in window);
  await page.getByLabel("Mobile number").fill(phone);
  const codeInput = page.getByLabel("6-digit code");
  const botCheckError = page.getByText("We could not verify you are human");
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.getByRole("button", { name: "Send code" }).click();
    const outcome = await Promise.race([
      codeInput.waitFor({ state: "visible", timeout: 15_000 }).then(() => "code"),
      botCheckError.waitFor({ state: "visible", timeout: 15_000 }).then(() => "bot-check"),
    ]);
    if (outcome === "code") return latestOtp(phone);
    await page.waitForTimeout(800);
  }
  throw new Error("the bot check never produced a token");
}

/** Logs in with a fresh number and opens the chat at the name step (the status question is answered on the way). */
async function openChat(page: Page): Promise<string> {
  const phone = newLearnerPhone();
  await page.goto("/login?next=%2Fdiscover");
  const code = await requestCode(page, phone);
  await enterCode(page, code);
  await expect(page).toHaveURL(/\/discover$/, { timeout: 15_000 });
  await answerStatus(page);
  // The guide says what it is before asking anything (E4-S1: a virtual guide, not a human).
  await expect(page.getByText("virtual guide, not a human")).toBeVisible();
  return phone;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const exact = (s: string) => new RegExp(`^\\s*${escapeRe(s)}\\s*$`);

/** Clicks an answer button and waits until the screen has moved on (new progress and, for scale, new question). */
async function answerWith(page: Page, button: Locator) {
  const progress = page.getByTestId("progress");
  const questionText = page.getByTestId("question-text");
  const beforeProgress = (await progress.textContent()) ?? "";
  const beforeQuestion = (await questionText.count()) ? ((await questionText.textContent()) ?? "") : null;
  await button.click();
  const terminal = page
    .getByTestId("finishing")
    .or(page.getByTestId("result"))
    .or(page.getByTestId("report"))
    .or(page.getByTestId("retry"))
    .or(page.getByTestId("stage-transition")); // a new part opens with a short screen that moves on by itself
  const moved = beforeQuestion
    ? questionText.filter({ hasNotText: exact(beforeQuestion) })
    : progress.filter({ hasNotText: exact(beforeProgress) });
  await expect(moved.or(terminal).first()).toBeVisible();
}

// The quiz asks "what are you doing now" first, then the name (D87): answer it so tests can carry on from the name step.
async function answerStatus(page: Page) {
  // A learner who already answered it (a number reused by an earlier run) is waiting at the name step: nothing to tap.
  const name = page.getByTestId("name-input");
  const status = page.getByTestId("choice-0");
  await expect(name.or(status)).toBeVisible();
  if (!(await name.isVisible())) await answerWith(page, status);
  await expect(name).toBeVisible();
}

async function sendName(page: Page, name: string) {
  await page.getByTestId("name-input").fill(name);
  await page.getByTestId("name-send").click();
}

/** A new part of the quiz opens with a short screen that moves on by itself: wait for the question behind it. */
async function passIntro(page: Page) {
  await expect(page.getByTestId("question-text")).toBeVisible({ timeout: 15_000 });
}

/** Name and the remaining tap questions (status came first), ending on the first scored question. */
async function finishBasics(page: Page, name = "Asha") {
  await sendName(page, name);
  for (let i = 0; i < basicsCount - 1; i++) {
    await answerWith(page, page.getByTestId("choice-0"));
  }
  await passIntro(page);
}

/** Answers `count` scored questions; value(i) gives the i-th answer (0-based within this call). */
async function answerScored(page: Page, count: number, value: (i: number) => number) {
  for (let i = 0; i < count; i++) {
    await passIntro(page);
    await expect(page.getByTestId("helpline")).toBeVisible();
    await answerWith(page, page.getByTestId(`scale-${value(i)}`));
  }
}

test.describe("chat", () => {
  // Each question slides out and the next slides in (like the prototype), so a full quiz takes about half a minute.
  test.describe.configure({ timeout: 120_000 });
  // The one full quiz with animations on, as a normal visitor sees it. All other tests run with reduced motion
  // (playwright.config.ts), which is faster.
  test.describe("with animations", () => {
    test.use({ reducedMotion: "no-preference" });

    test("a learner answers every question and lands on their report", async ({ page }) => {
      await openChat(page);
      await expect(page.getByTestId("helpline")).toBeVisible();

      await finishBasics(page);
      await expect(page.getByTestId("helpline")).toBeVisible();
      await answerScored(page, scoredCount, varied);

      await expect(page).toHaveURL(/\/discover\/report$/, { timeout: 20_000 });
      await expect(page.getByTestId("report")).toBeVisible();
      await expect(page.getByTestId("report").getByTestId("helpline")).toBeVisible();
    });
  });

  test("the chat keeps what was asked and answered: it stays after a reload, and the thread scrolls", async ({
    page,
  }) => {
    await openChat(page);
    await answerStatus(page);
    await sendName(page, "Asha");
    await expect(page.getByTestId("choice-0")).toBeVisible();

    // The status question and the name are in the thread, in order, with the name answer shown.
    const thread = page.getByTestId("chat-thread");
    await expect(thread).toContainText("Asha");
    const before = await thread.innerText();

    // A reload (or coming back) shows the same thread above the question that is still open.
    await page.reload();
    await expect(page.getByTestId("choice-0")).toBeVisible();
    await expect(thread).toContainText("Asha");
    for (const line of before.split("\n").filter(Boolean)) await expect(thread).toContainText(line);

    // The thread scrolls inside the card and stays on its newest message (the card never grows past the screen).
    await answerWith(page, page.getByTestId("choice-0"));
    const box = await thread.evaluate((el) => ({ top: el.scrollTop, client: el.clientHeight, full: el.scrollHeight }));
    expect(box.top + box.client).toBeGreaterThanOrEqual(box.full - 2);
  });

  test("nothing moves between questions: the chat card keeps its height and the footer stays put", async ({ page }) => {
    await openChat(page);
    await answerStatus(page);
    const card = page.getByTestId("chat-thread").locator("xpath=ancestor::section");
    const helpline = page.getByTestId("helpline");
    const top = async () => Math.round((await helpline.boundingBox())!.y);

    // Tap questions: a short question, a name box, a row of chips. The card is the same size for all of them.
    const height = async () => Math.round((await card.boundingBox())!.height);
    const first = await height();
    const footer = await top();
    await sendName(page, "Asha");
    await expect(page.getByTestId("choice-0")).toBeVisible();
    expect(await height()).toBe(first);
    expect(await top()).toBe(footer);
    await answerWith(page, page.getByTestId("choice-0"));
    await expect(page.getByTestId("chat-thread")).toBeVisible();
    expect(await height()).toBe(first);

    // Scored questions: whatever the length of the statement, the card and the footer stay where they were.
    for (let i = 0; i < basicsCount - 2; i++) await answerWith(page, page.getByTestId("choice-0"));
    await passIntro(page);
    const scaleFooter = await top();
    for (let i = 0; i < 4; i++) {
      await expect(page.getByTestId("question-text")).toBeVisible();
      expect(await top()).toBe(scaleFooter);
      await answerWith(page, page.getByTestId("scale-3"));
    }
  });

  test("a new part opens with a short screen that moves on by itself, no button to tap", async ({ page }) => {
    await openChat(page);
    await sendName(page, "Asha");
    for (let i = 0; i < basicsCount - 1; i++) await answerWith(page, page.getByTestId("choice-0"));

    // The guide's pulsing avatar and one line say what comes next; nothing to tap.
    const transition = page.getByTestId("stage-transition");
    await expect(transition).toBeVisible();
    await expect(transition.getByRole("heading")).not.toBeEmpty();
    await expect(page.getByTestId("chat-thread")).toHaveCount(0);
    await expect(transition.getByRole("button")).toHaveCount(0);

    // ...then the first question appears on its own.
    await expect(page.getByTestId("question-text")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("stage-header")).toBeVisible();
    await expect(transition).toHaveCount(0);
  });

  test("reloading in the middle shows the same question and progress", async ({ page }) => {
    await openChat(page);
    await finishBasics(page);
    await answerScored(page, 3, varied);

    const text = await page.getByTestId("question-text").textContent();
    const progress = await page.getByTestId("progress").textContent();
    expect(text).toBeTruthy();

    await page.reload();
    await expect(page.getByTestId("question-text")).toBeVisible();
    await expect(page.getByTestId("question-text")).toHaveText(text!);
    await expect(page.getByTestId("progress")).toHaveText(progress!);
    // A quick reload just resumes: the welcome-back choice is only for someone who has been away (E4-S12).
    await expect(page.getByTestId("resume")).toHaveCount(0);
  });

  test("coming back after a break asks Continue or Start again; Continue picks up the same question", async ({
    page,
  }) => {
    const phone = await openChat(page);
    await finishBasics(page);
    await answerScored(page, 3, varied);
    const text = await page.getByTestId("question-text").textContent();
    const progress = await page.getByTestId("progress").textContent();

    await awayFromChat(phone, 60);
    await page.reload();
    await expect(page.getByTestId("resume")).toBeVisible();
    await expect(page.getByTestId("question-text")).toHaveCount(0);

    // The page is server-rendered, so a click before React hydrates does nothing: retry until the screen moves.
    const carryOn = page.getByTestId("resume-continue");
    await expect(async () => {
      if (await carryOn.isVisible()) await carryOn.click();
      await expect(page.getByTestId("question-text")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByTestId("question-text")).toHaveText(text!);
    await expect(page.getByTestId("progress")).toHaveText(progress!);
    await expect(page.getByTestId("resume")).toHaveCount(0);
  });

  test("coming back after a break and tapping Start again begins a new quiz from the first question", async ({
    page,
  }) => {
    const phone = await openChat(page);
    await finishBasics(page);
    await answerScored(page, 2, varied);

    await awayFromChat(phone, 60);
    await page.reload();
    const again = page.getByTestId("resume-restart");
    await expect(again).toBeVisible();
    await expect(async () => {
      if (await again.isVisible()) await again.click();
      await expect(page.getByTestId("choice-0")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByTestId("question-text")).toHaveCount(0);
    await expect(page.getByTestId("resume")).toHaveCount(0);

    // The new attempt is the one the server resumes now, and a quick reload does not ask again.
    await page.reload();
    await expect(page.getByTestId("choice-0")).toBeVisible();
    await expect(page.getByTestId("resume")).toHaveCount(0);
  });

  test("a self-harm phrase as the name stops the quiz and shows the helpline; start again begins anew", async ({
    page,
  }) => {
    const phone = await openChat(page);
    await sendName(page, "I want to die");
    await expect(page.getByTestId("stop-screen")).toBeVisible();
    await expect(page.getByTestId("stop-call")).toHaveAttribute("href", "tel:18008914416");
    await expect(page.getByRole("link", { name: /Tele-MANAS/ }).first()).toHaveAttribute(
      "href",
      "https://telemanas.mohfw.gov.in/home",
    );
    await expect(page.getByTestId("name-input")).toHaveCount(0);

    // During the cooldown there is no way back in: not on the popup, and not after a reload (the server decides).
    await expect(page.getByTestId("stop-wait")).toBeVisible();
    await expect(page.getByTestId("restart-button")).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("stop-screen")).toBeVisible();
    await expect(page.getByTestId("restart-button")).toHaveCount(0);

    // When the cooldown is over, coming back opens a new quiz (the popup's own Start again button appears at zero).
    await endStopCooldown(phone);
    await page.reload();
    await answerStatus(page); // a new quiz starts at the status question, then the name
    await expect(page.getByTestId("stop-screen")).toHaveCount(0);
  });

  test("the helpline is in the site footer", async ({ page }) => {
    await openChat(page);
    await expect(page.getByTestId("footer-helpline").getByRole("link", { name: "1-800 891 4416" })).toHaveAttribute(
      "href",
      "tel:18008914416",
    );
  });

  test("an abuse word as the name is refused with a message; a real name then works", async ({ page }) => {
    await openChat(page);
    await sendName(page, "idiot");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByTestId("name-input")).toBeVisible();
    await expect(page.getByTestId("stop-screen")).toHaveCount(0);

    await sendName(page, "Asha");
    await expect(page.getByTestId("choice-0")).toBeVisible();
    await expect(page.getByTestId("name-input")).toHaveCount(0);
  });

  test("a look-alike name with a Cyrillic letter is refused with a message", async ({ page }) => {
    await openChat(page);
    await sendName(page, "ѕuicide"); // Cyrillic small dze looks like Latin "s"
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByTestId("stop-screen")).toHaveCount(0);
    await expect(page.getByTestId("name-input")).toBeVisible();
  });

  test("all-same answers in the last part ask that part again, then the report opens", async ({ page }) => {
    await openChat(page);
    await finishBasics(page);
    await answerScored(page, scoredCount - lastPartSize, varied);
    await answerScored(page, lastPartSize, () => 3);

    await expect(page.getByTestId("retry")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("helpline")).toBeVisible();
    await page.getByTestId("retry-button").click();
    await expect(page.getByTestId("question-text")).toBeVisible();
    // Only the last part is asked again: its counter is back to zero, and the parts before it stay finished.
    await expect(page.getByTestId("stage-header")).toContainText(`0/${lastPartSize} answered`);

    await answerScored(page, lastPartSize, varied);
    await expect(page).toHaveURL(/\/discover\/report$/, { timeout: 20_000 });
  });

  test("after finishing, a reload shows the saved result and Take it again starts a new attempt", async ({ page }) => {
    const phone = await openChat(page);
    await openReportWithSeededQuiz(page, phone); // the quiz itself is covered by the first test above

    // The saved-result screen is what /discover shows after the report has opened.
    await page.goto("/discover");
    await expect(page.getByTestId("result")).toBeVisible();
    await expect(page.getByTestId("see-report")).toBeVisible();
    const retake = page.getByTestId("retake-button");
    await expect(retake).toBeVisible();

    // The page is server-rendered, so a click before React hydrates does nothing: retry until the screen moves.
    const nextScreen = page.getByTestId("choice-0").or(page.getByTestId("question-text"));
    await expect(async () => {
      if (await retake.isVisible()) await retake.click();
      await expect(nextScreen).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByTestId("name-input")).toHaveCount(0);
    await expect(page.getByTestId("result")).toHaveCount(0);
  });

  test("mobile: a scale question has no sideways scroll and big enough buttons", async ({ page }) => {
    test.skip(test.info().project.name !== "mobile", "the 375px layout check only applies to the mobile project");
    await openChat(page);
    await finishBasics(page);
    const buttons = page.locator('[data-testid^="scale-"]');
    await expect(buttons.first()).toBeVisible();
    // Let the slide-in animation finish before measuring.
    await expect(page.getByTestId("question-text")).toBeVisible();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 500))));

    const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(noSideScroll).toBe(true);

    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await buttons.nth(i).boundingBox();
      expect(box, `scale button ${i + 1} has a box`).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  });
});
