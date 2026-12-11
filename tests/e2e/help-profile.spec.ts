// E11-S3 (profile) and E11-S4 (Help: FAQ and contact), in a real browser against the TEST database. Needs network
// access (the Turnstile widget on the logins loads from Cloudflare).
//
// The FAQ and the contact row are ONE copy for the whole site, so the admin test runs once (in the "desktop" project)
// and checks both screen sizes itself; it clears them before and after.
import { expect, revealStreamedBoundariesAtOnce, test, type Browser, type Page } from "../support/fixtures";
import { logInAsAdmin } from "../support/admin-e2e";
import { enterCode, requestCode } from "../support/chat-e2e";
import { createEmailAdmin, newLearnerPhone, profileOf, resetHelpContent } from "../support/e2e";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };

async function openWindow(browser: Browser, viewport: { width: number; height: number }): Promise<Page> {
  const phone = viewport.width < 640;
  const context = await browser.newContext({ viewport, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  await context.addInitScript(revealStreamedBoundariesAtOnce);
  return context.newPage();
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

// Next adds its own role="alert" route announcer to every page: skip it.
const alertOf = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');

const ownsTheContent = () => test.info().project.name === "desktop";

test.describe("help content (admin) and the public Help page", () => {
  test.describe.configure({ timeout: 240_000 });
  test.beforeAll(async () => {
    if (ownsTheContent()) await resetHelpContent();
  });
  test.afterAll(async () => {
    if (ownsTheContent()) await resetHelpContent();
  });

  test("an admin adds, hides, reorders and deletes questions and sets the contact details; visitors see each change @smoke", async ({
    browser,
  }) => {
    test.skip(!ownsTheContent(), "one FAQ for the whole site: runs once in the desktop project and checks both sizes");
    const stamp = Date.now().toString(36);
    const q1 = `First question ${stamp}?`;
    const q2 = `Second question ${stamp}?`;

    const visitor = await openWindow(browser, DESKTOP);
    // Nothing yet: no FAQ list on /help, no FAQ section on the home page.
    await visitor.goto("/help");
    await expect(visitor.getByRole("heading", { name: /How can we/ })).toBeVisible({ timeout: 30_000 });
    await expect(visitor.getByTestId("faq-list")).toHaveCount(0);
    await expect(visitor.getByTestId("help-contact")).toHaveCount(0);
    await visitor.goto("/");
    await expect(visitor.locator("#faq")).toHaveCount(0);

    // The admin adds two questions.
    const admin = await openWindow(browser, DESKTOP);
    await logInAsAdmin(admin, createEmailAdmin());
    await admin.goto("/admin/help");
    await expect(admin.getByTestId("faq-add")).toBeVisible({ timeout: 30_000 });
    for (const [q, a] of [
      [q1, "The first answer."],
      [q2, "The second answer,\n\nwith a second paragraph."],
    ] as const) {
      await admin.getByTestId("faq-add").click();
      const dialog = admin.getByRole("dialog");
      await dialog.getByRole("textbox", { name: "Question" }).fill(q);
      await dialog.getByRole("textbox", { name: "Answer" }).fill(a);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(admin.getByTestId("faq-row").filter({ hasText: q })).toBeVisible({ timeout: 15_000 });
    }

    // A bad question is refused with a message, and nothing is added.
    await admin.getByTestId("faq-add").click();
    const dialog = admin.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Question" }).fill("<b>x</b>");
    await dialog.getByRole("textbox", { name: "Answer" }).fill("An answer that is long enough.");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(alertOf(admin)).toContainText("Question: 5 to 200 characters");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(admin.getByTestId("faq-row")).toHaveCount(2);

    // Visitors see both, in order, on /help and on the home page.
    await visitor.goto("/help");
    const items = visitor.getByTestId("faq-list").locator("details > summary");
    await expect(items).toHaveCount(2, { timeout: 15_000 });
    await expect(items.nth(0)).toContainText(q1);
    await expect(items.nth(1)).toContainText(q2);
    await visitor.goto("/");
    await expect(visitor.locator("#faq")).toContainText(q1);

    // Move the second one up; hide the (now) second one.
    await admin.getByRole("button", { name: `Move "${q2}" up` }).click();
    await expect(admin.getByTestId("faq-row").first()).toContainText(q2, { timeout: 15_000 });
    await admin.getByRole("button", { name: `Hide "${q1}"` }).click();
    await expect(admin.getByTestId("faq-row").filter({ hasText: q1 })).toContainText("Hidden", { timeout: 15_000 });
    await visitor.goto("/help");
    await expect(visitor.getByTestId("faq-list").locator("details > summary")).toHaveCount(1, { timeout: 15_000 });
    await expect(visitor.getByTestId("faq-list")).toContainText(q2);
    await expect(visitor.getByTestId("faq-list")).not.toContainText(q1);

    // Contact details: the block appears, with a mailto link; clearing every field hides it again.
    await admin.goto("/admin/help/contact");
    const form = admin.getByTestId("contact-form");
    await expect(form).toBeVisible({ timeout: 30_000 });
    await form.getByLabel("Support email").fill("team@example.com");
    await form.getByLabel("Support phone").fill("+91 90000 11111");
    await form.getByLabel("Working hours").fill("Mon to Fri, 10am to 5pm");
    await form.getByLabel("Short note").fill("We reply within a day.");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(admin.getByTestId("contact-saved")).toBeVisible({ timeout: 15_000 });
    await visitor.goto("/help");
    const contact = visitor.getByTestId("help-contact");
    await expect(contact).toContainText("Mon to Fri, 10am to 5pm", { timeout: 15_000 });
    await expect(contact.getByRole("link", { name: "team@example.com" })).toHaveAttribute(
      "href",
      "mailto:team@example.com",
    );
    await expect(visitor.getByTestId("help-helpline")).toBeVisible();

    // A bad email is refused and the old details stay.
    await form.getByLabel("Support email").fill("not-an-email");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(alertOf(admin)).toContainText("valid email");

    // Delete the shown question: the FAQ list goes, the section leaves the home page.
    await admin.goto("/admin/help");
    await admin.getByRole("button", { name: `Delete "${q2}"` }).click();
    await admin.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(admin.getByTestId("faq-row").filter({ hasText: q2 })).toHaveCount(0, { timeout: 15_000 });
    await admin.getByRole("button", { name: `Show "${q1}"` }).click();
    await admin.getByRole("button", { name: `Delete "${q1}"` }).click();
    await admin.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(admin.getByTestId("faq-row")).toHaveCount(0, { timeout: 15_000 });
    await visitor.goto("/");
    await expect(visitor.locator("#faq")).toHaveCount(0);

    // At 375px the Help page does not scroll sideways.
    const phone = await openWindow(browser, PHONE);
    await phone.goto("/help");
    await expect(phone.getByTestId("help-contact")).toBeVisible({ timeout: 30_000 });
    await noSideScroll(phone);
  });

  test("Request a callback on the Help page lands on the whole coach card, not scrolled inside it", async ({
    page,
  }) => {
    await page.goto("/help");
    await page.getByRole("link", { name: "Request a callback" }).click();
    await expect(page).toHaveURL(/\/#coach$/);
    // The card must sit right under the header with its avatar showing: a heading anchor inside the card's
    // overflow-hidden panel once scrolled the panel's content and cut the avatar off.
    const section = page.locator("#coach");
    await expect(section).toBeInViewport({ timeout: 15_000 });
    const avatar = section
      .locator("div.rounded-full")
      .filter({ has: page.getByRole("img", { name: "Gaurav Sharma" }) });
    await expect(avatar).toBeInViewport({ ratio: 1 });
  });

  test("a learner without a login is sent to /login from the profile page", async ({ page }) => {
    await page.goto("/my-self/profile");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("profile", () => {
  test.describe.configure({ timeout: 120_000 });

  test("a learner edits their name and email; a blocked name is refused; the phone cannot be edited", async ({
    page,
  }) => {
    const phone = newLearnerPhone();
    await page.goto("/login?next=%2Fmy-self%2Fprofile");
    await enterCode(page, await requestCode(page, phone));
    await expect(page).toHaveURL(/\/my-self\/profile/, { timeout: 15_000 });

    const form = page.getByTestId("profile-form");
    await expect(form).toBeVisible({ timeout: 30_000 });
    // The phone is shown masked and has no input.
    await expect(page.getByTestId("profile-phone")).not.toContainText(phone);
    await expect(form.locator('input[name="phone"]')).toHaveCount(0);

    await form.getByLabel("Name").fill("Meera Rao");
    await form.getByLabel(/^Email/).fill("Meera@Example.com");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByTestId("profile-saved")).toBeVisible({ timeout: 15_000 });
    expect(await profileOf(phone)).toEqual({ name: "Meera Rao", contactEmail: "meera@example.com" });

    // A reload shows what was saved.
    await page.reload();
    await expect(page.getByLabel("Name")).toHaveValue("Meera Rao", { timeout: 30_000 });
    await expect(page.getByLabel(/^Email/)).toHaveValue("meera@example.com");

    // A bad name and a bad email are refused with a message, and nothing changes.
    await page.getByLabel("Name").fill("Meera 123");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(alertOf(page)).toContainText("letters only");
    await page.getByLabel("Name").fill("Meera Rao");
    await page.getByLabel(/^Email/).fill("nope");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(alertOf(page)).toContainText("valid email");
    expect(await profileOf(phone)).toEqual({ name: "Meera Rao", contactEmail: "meera@example.com" });

    // A self-harm phrase saves nothing and shows the helpline.
    await page.getByLabel("Name").fill("kill myself");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByTestId("helpline")).toBeVisible();
    expect((await profileOf(phone)).name).toBe("Meera Rao");

    // An empty email clears it.
    await page.getByLabel("Name").fill("Meera Rao");
    await page.getByLabel(/^Email/).fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByTestId("profile-saved")).toBeVisible({ timeout: 15_000 });
    expect((await profileOf(phone)).contactEmail).toBeNull();
  });
});
