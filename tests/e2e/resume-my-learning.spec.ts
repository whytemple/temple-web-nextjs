// Resume, the lesson in the address, and My Learning on real data (docs/specs/video-payment-closeout.md, T4).
// Runs in the learner projects (after the other specs) on its own published course, because a published course changes
// the catalog the other specs count. Fake providers, test database only. Needs network access (Turnstile) for the login.
import path from "node:path";
import { expect, revealStreamedBoundariesAtOnce, test, type BrowserContext, type Page } from "../support/fixtures";
import { enterCode, requestCode } from "../support/chat-e2e";
import {
  grantAccessByPhone,
  newLearnerPhone,
  removeRealCourse,
  seededLessonId,
  seedLearnerLessons,
  seedRealCourse,
  setRealCourseState,
  touchLessonByPhone,
} from "../support/e2e";

const TITLE = "E2E Resume Course";

const row = (page: Page, suffix: string) =>
  page
    .getByTestId("lesson-row")
    .filter({ hasText: `E2E learner ${suffix}` })
    .first();
const lessonParam = (page: Page) => new URL(page.url()).searchParams.get("lesson");

test.describe("resume, the lesson in the address and My Learning", () => {
  test.describe.configure({ timeout: 120_000, mode: "serial" });
  test.use({ actionTimeout: 15_000 });

  let slug = "";
  let phone = "";
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }, testInfo) => {
    slug = `e2e-resume-${testInfo.project.name}`;
    await seedRealCourse(slug, TITLE, "published");
    await seedLearnerLessons(slug); // free, free two, paid, last (in that order)
    phone = newLearnerPhone();
    // One login for the whole file (a second code request for the same number is held back by the resend wait).
    context = await browser.newContext(testInfo.project.use);
    await context.addInitScript(revealStreamedBoundariesAtOnce);
    // The test browser cannot decode H.264: serve a tiny WebM so the real player works.
    await context.route("**/sample/lecture.mp4*", (route) =>
      route.fulfill({ path: path.join(__dirname, "../fixtures/tiny.webm"), contentType: "video/webm" }),
    );
    page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto("/login?next=%2Fmy-self");
    await enterCode(page, await requestCode(page, phone));
    await expect(page).toHaveURL(/\/my-self/, { timeout: 15_000 });
    await grantAccessByPhone(phone, slug);
  });
  test.afterAll(async () => {
    await context?.close();
    if (slug) await removeRealCourse(slug);
  });

  test("the lesson stays in the address without piling up history; a reload keeps it; a bad id falls back", async () => {
    await page.goto(`/learn/${slug}`);
    await expect(row(page, "free").first()).toHaveAttribute("aria-current", "true"); // no progress yet: the first lesson
    expect(lessonParam(page)).toBeNull();

    const historyBefore = await page.evaluate(() => history.length);
    await expect(async () => {
      await row(page, "paid").click();
      await expect(row(page, "paid")).toHaveAttribute("aria-current", "true", { timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    await row(page, "last").click();
    await expect(row(page, "last")).toHaveAttribute("aria-current", "true");
    expect(lessonParam(page)).toBe(await seededLessonId(slug, "last"));
    expect(await page.evaluate(() => history.length)).toBe(historyBefore); // replaced, not pushed

    await page.reload();
    await expect(row(page, "last")).toHaveAttribute("aria-current", "true");

    // An id that is not one of the lessons: no error, the resume lesson opens.
    await page.goto(`/learn/${slug}?lesson=00000000-0000-4000-8000-000000000000`);
    await expect(row(page, "free").first()).toHaveAttribute("aria-current", "true");
    await page.goto(`/learn/${slug}?lesson=not-an-id`);
    await expect(row(page, "free").first()).toHaveAttribute("aria-current", "true");
  });

  test("opens at the lesson touched last, or the next unfinished one after a finished lesson", async () => {
    await touchLessonByPhone(phone, slug, "free", { msAgo: 3000, completed: true });
    await touchLessonByPhone(phone, slug, "free two", { msAgo: 2000, completed: true });
    await page.goto(`/learn/${slug}`);
    await expect(row(page, "paid")).toHaveAttribute("aria-current", "true"); // free two is done, so the next one

    await touchLessonByPhone(phone, slug, "last", { msAgo: 1000 }); // started, not finished: reopen right there
    await page.goto(`/learn/${slug}`);
    await expect(row(page, "last")).toHaveAttribute("aria-current", "true");
  });

  test("My Learning shows progress and Continue opens the right lesson; an unpublished course is dimmed", async () => {
    await page.goto("/my-self");
    const card = page.locator("article").filter({ hasText: TITLE });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("2 of 4 lessons");
    await expect(card).toContainText("Continue learning");
    const lastId = await seededLessonId(slug, "last");
    await expect(card.getByRole("link", { name: TITLE })).toHaveAttribute("href", `/learn/${slug}?lesson=${lastId}`);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);

    await card.getByRole("link", { name: TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`/learn/${slug}\\?lesson=${lastId}`));
    await expect(row(page, "last")).toHaveAttribute("aria-current", "true");

    // Unpublished: still listed (the learner paid), dimmed, "not available right now", no way to a lesson.
    await setRealCourseState(slug, "draft");
    try {
      await page.goto("/my-self");
      const dim = page.locator("article").filter({ hasText: TITLE });
      await expect(dim).toContainText("Not available right now");
      await expect(dim).not.toContainText("Continue learning");
      await expect(dim.getByRole("link", { name: TITLE })).toHaveAttribute("href", `/learn/${slug}`);
    } finally {
      await setRealCourseState(slug, "published");
    }
  });
});
