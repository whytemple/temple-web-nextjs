// The "Course access" control on /admin/users in a real browser (375px "mobile" and "desktop" projects), against the
// TEST database. A learner logs in once (so they exist), then an admin finds them, gives access to a sample course,
// sees it listed, and revokes it after a confirm. Needs network access (Turnstile) for the logins.
import { expect, revealStreamedBoundariesAtOnce, test, type BrowserContext, type Page } from "../support/fixtures";
import { enterCode, requestCode } from "../support/chat-e2e";
import {
  activeAccessByPhone,
  e2eAdminPhone,
  grantPurchaseAccessByPhone,
  newLearnerPhone,
  removeAccessByPhone,
} from "../support/e2e";

const COURSE_SLUG = "ux-design-essentials";
const COURSE_TITLE = "UX Design Essentials"; // sample course (courses.ts); check below that the title matches

async function expectFitsScreen(page: Page) {
  const width = page.viewportSize()!.width;
  const offenders = await page.evaluate(
    (w) =>
      [...document.querySelectorAll("[data-testid='course-access-dialog'], [data-testid='course-access-dialog'] *")]
        .filter((e) => e.getBoundingClientRect().right > w + 1 && e.getBoundingClientRect().width > 0)
        .slice(0, 5)
        .map((e) => `${e.tagName}[${String(e.className).slice(0, 40)}]`),
    width,
  );
  expect(offenders).toEqual([]);
}

test.describe("admin: course access on the users page", () => {
  test.describe.configure({ timeout: 120_000, mode: "serial" });
  test.use({ actionTimeout: 15_000 });

  let learnerPhone = "";
  let adminContext: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }, testInfo) => {
    // The learner only needs to exist: log in once in a throwaway context.
    learnerPhone = newLearnerPhone();
    const learnerContext = await browser.newContext(testInfo.project.use);
    await learnerContext.addInitScript(revealStreamedBoundariesAtOnce);
    const learnerPage = await learnerContext.newPage();
    await learnerPage.goto("/login?next=%2Flearn");
    await enterCode(learnerPage, await requestCode(learnerPage, learnerPhone));
    await expect(learnerPage).not.toHaveURL(/\/login/, { timeout: 15_000 });
    await learnerContext.close();

    adminContext = await browser.newContext(testInfo.project.use);
    await adminContext.addInitScript(revealStreamedBoundariesAtOnce);
    page = await adminContext.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto("/login?next=%2Fadmin%2Fusers");
    await enterCode(
      page,
      await requestCode(page, e2eAdminPhone(testInfo.project.name, testInfo.repeatEachIndex + 5, testInfo.retry)),
    );
    await expect(page).toHaveURL(/\/admin\/users$/, { timeout: 15_000 });
  });
  test.afterAll(async () => {
    await adminContext?.close();
    if (learnerPhone) await removeAccessByPhone(learnerPhone);
  });

  test("give access, see it listed, revoke it after a confirm", async () => {
    await page.goto(`/admin/users?q=${learnerPhone}`);
    const row = page.getByRole("row").filter({ hasText: `${learnerPhone.slice(-4)}` });
    await expect(row).toHaveCount(1);
    const open = row.getByTestId("course-access-open");
    await expect(open).toContainText("Course access (0)");
    expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    // The first click can land before React attached its handlers.
    const dialog = page.getByTestId("course-access-dialog");
    await expect(async () => {
      await open.click();
      await expect(dialog).toBeVisible({ timeout: 1500 });
    }).toPass();
    await expect(dialog.getByTestId("course-access-empty")).toBeVisible();
    // "Give access" stays off until a course is chosen.
    const give = dialog.getByRole("button", { name: "Give access" });
    await expect(give).toBeDisabled();
    const select = dialog.getByLabel("Give access to a course");
    // (the dialog scales in for a moment, so the height is polled)
    await expect.poll(async () => (await select.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await select.selectOption(COURSE_SLUG);
    await expect.poll(async () => (await give.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await give.click();

    await expect(dialog.getByTestId("course-access-ok")).toContainText("was given");
    const item = dialog.getByTestId("course-access-item");
    await expect(item).toHaveCount(1);
    await expect(item).toContainText(COURSE_TITLE);
    await expect(item).toContainText("Given by an admin");
    await expect(page.getByTestId("course-access-open").first()).toContainText("Course access (1)");
    expect(await activeAccessByPhone(learnerPhone)).toEqual([COURSE_SLUG]);
    // A course already held is no longer offered.
    await expect(select.locator(`option[value="${COURSE_SLUG}"]`)).toHaveCount(0);
    await expectFitsScreen(page);

    // Revoke asks first: Cancel changes nothing.
    await item.getByRole("button", { name: `Revoke access to ${COURSE_TITLE}` }).click();
    const confirm = page.getByRole("dialog").filter({ hasText: "Revoke course access?" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(confirm).toHaveCount(0);
    expect(await activeAccessByPhone(learnerPhone)).toEqual([COURSE_SLUG]);

    await item.getByRole("button", { name: `Revoke access to ${COURSE_TITLE}` }).click();
    await expectFitsScreen(page);
    await confirm.getByRole("button", { name: "Revoke access" }).click();
    await expect(confirm).toHaveCount(0);
    await expect(dialog.getByTestId("course-access-ok")).toContainText("taken away");
    await expect(dialog.getByTestId("course-access-empty")).toBeVisible();
    expect(await activeAccessByPhone(learnerPhone)).toEqual([]);

    // The list comes from the server: it is still correct after a reload.
    await page.reload();
    await expect(page.getByTestId("course-access-open").first()).toContainText("Course access (0)");
  });

  test("revoking a PAID course warns that it does not refund; a manual grant does not", async () => {
    await grantPurchaseAccessByPhone(learnerPhone, COURSE_SLUG);
    await page.goto(`/admin/users?q=${learnerPhone}`);
    const open = page.getByTestId("course-access-open").first();
    const dialog = page.getByTestId("course-access-dialog");
    await expect(async () => {
      await open.click();
      await expect(dialog).toBeVisible({ timeout: 1500 });
    }).toPass();
    await dialog.getByRole("button", { name: `Revoke access to ${COURSE_TITLE}` }).click();
    const confirm = page.getByRole("dialog").filter({ hasText: "Revoke paid access?" });
    await expect(confirm.getByTestId("revoke-paid-warning")).toHaveText(
      "This learner paid for this course. Revoke ends their access but does not refund them. To refund, use Razorpay.",
    );
    await expectFitsScreen(page);
    await confirm.getByRole("button", { name: "Cancel" }).click();
    expect(await activeAccessByPhone(learnerPhone)).toEqual([COURSE_SLUG]); // nothing changed
    await removeAccessByPhone(learnerPhone);
  });

  test("a failed action shows a clear error and keeps the dialog", async () => {
    await page.goto(`/admin/users?q=${learnerPhone}`);
    const open = page.getByTestId("course-access-open").first();
    const dialog = page.getByTestId("course-access-dialog");
    await expect(async () => {
      await open.click();
      await expect(dialog).toBeVisible({ timeout: 1500 });
    }).toPass();
    // Make the server refuse: the page sends a course the server does not know (the option value is forged).
    await dialog.getByLabel("Give access to a course").evaluate((el) => {
      const select = el as HTMLSelectElement;
      select.add(new Option("Forged", "no-such-course"));
    });
    await dialog.getByLabel("Give access to a course").selectOption("no-such-course");
    await dialog.getByRole("button", { name: "Give access" }).click();
    await expect(dialog.getByTestId("course-access-error")).toContainText("did not work");
    expect(await activeAccessByPhone(learnerPhone)).toEqual([]);
  });
});
