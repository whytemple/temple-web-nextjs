// Once-per-person coupons (D106) in a real browser at 375px ("mobile") and desktop, against the TEST database with the
// fake payments adapter. Needs network access (the Turnstile widget loads from Cloudflare).
import { expect, revealStreamedBoundariesAtOnce, test, type Browser, type Page } from "../support/fixtures";
import { getCourse } from "../../src/modules/catalog/courses";
import { logInAsAdmin } from "../support/admin-e2e";
import { enterCode, requestCode } from "../support/chat-e2e";
import { createEmailAdmin, newLearnerPhone } from "../support/e2e";

const FIRST = "sustainability-esg";
const SECOND = "python-for-beginners";

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function adminPage(browser: Browser, viewport: { width: number; height: number } | null): Promise<Page> {
  const context = await browser.newContext(viewport ? { viewport } : {});
  await context.addInitScript(revealStreamedBoundariesAtOnce);
  const page = await context.newPage();
  await logInAsAdmin(page, createEmailAdmin());
  return page;
}

async function openCheckout(page: Page, slug: string) {
  await page.goto(`/learn/${slug}`);
  const dialog = page.getByRole("dialog");
  const unlock = page.getByRole("button", { name: "Unlock full course" }).filter({ visible: true }).first();
  await expect(async () => {
    if (!(await dialog.isVisible())) await unlock.click({ timeout: 2000 });
    await expect(dialog).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByTestId("checkout-buyer")).toBeVisible({ timeout: 15_000 });
}

test.describe("once-per-person coupons", () => {
  test.describe.configure({ timeout: 180_000 });

  test("a shared code works for each learner once; a second use by the same learner is refused", async ({
    page,
    browser,
  }) => {
    const code = `ONCE${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const admin = await adminPage(browser, page.viewportSize());
    await admin.goto("/admin/coupons");
    const form = admin.getByTestId("coupon-form");
    await form.locator('input[name="code"]').fill(code);
    // The discount box shares a row with the %/₹ picker: it must keep room for the number (it was once squeezed to its
    // padding because the picker took the whole row).
    const valueBox = await form.locator('input[name="value"]').boundingBox();
    expect(valueBox?.width ?? 0).toBeGreaterThan(100);
    await form.locator('input[name="value"]').fill("20");
    await form.locator('input[name="endsOn"]').fill(new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10));
    await form.getByLabel(/Once per person/).check();
    await form.getByRole("button", { name: "Create coupon" }).click();
    await expect(admin.getByTestId("coupon-form-message")).toContainText(`Coupon ${code} created.`);
    await expect(admin.getByTestId("coupon-row").filter({ hasText: code }).getByTestId("coupon-once")).toBeVisible();
    await noSideScroll(admin);

    // The learner pays for one course with it.
    await page.goto(`/login?next=${encodeURIComponent(`/learn/${FIRST}`)}`);
    await enterCode(page, await requestCode(page, newLearnerPhone()));
    await expect(page).toHaveURL(new RegExp(`/learn/${FIRST}$`), { timeout: 15_000 });
    await openCheckout(page, FIRST);
    const buyer = page.getByTestId("checkout-buyer");
    await buyer.getByLabel("Full name").fill("Asha Verma");
    await buyer.getByLabel("Email").fill("asha@example.com");
    await page.getByTestId("coupon-input").fill(code.toLowerCase());
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.getByTestId("checkout-coupon-line")).toBeVisible();
    await page.getByTestId("checkout-pay").click();
    await expect(page.getByTestId("checkout-success")).toBeVisible({ timeout: 20_000 });

    // The same code on another course: refused, with the fixed message; the full price stays.
    const second = getCourse(SECOND)!;
    await openCheckout(page, SECOND);
    await page.getByTestId("coupon-input").fill(code);
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(page.getByTestId("coupon-message")).toHaveText("You have already used this code.");
    await expect(page.getByTestId("checkout-total")).toHaveText(`₹${second.price.toLocaleString("en-IN")}`);
    await noSideScroll(page);
  });
});
