// Admin: Add course, Edit details, Publish and Unpublish (docs/specs/add-course.md, section 2) in a real browser against
// the TEST database. Runs in the learner projects (after the other specs) because it publishes a course the catalog
// tests would otherwise count. Lessons are seeded straight into the database (the test browser cannot decode an MP4).
// Needs network access (Turnstile) for the admin login.
import path from "node:path";
import { expect, revealStreamedBoundariesAtOnce, test } from "../support/fixtures";
import { enterCode, requestCode } from "../support/chat-e2e";
import { e2eAdminPhone, removeRealCourse, seedLearnerLessons } from "../support/e2e";

test.describe("admin: add, edit, publish and unpublish a course", () => {
  test.describe.configure({ timeout: 120_000, mode: "serial" });
  test.use({ actionTimeout: 15_000 });

  test("an admin creates a course, sees why it cannot be published yet, publishes it, edits it and unpublishes it", async ({
    page,
    browser,
  }, testInfo) => {
    const slug = `e2e-admin-${testInfo.project.name}`;
    const title = "E2E Admin Course";
    await removeRealCourse(slug);
    try {
      const phone = e2eAdminPhone(testInfo.project.name, testInfo.repeatEachIndex + 3, testInfo.retry);
      await page.goto("/login?next=%2Fadmin%2Fcourses");
      await enterCode(page, await requestCode(page, phone));
      await expect(page).toHaveURL(/\/admin\/courses$/, { timeout: 15_000 });

      // --- Add course: errors first, all at once, focus on the first.
      const dialog = page.getByRole("dialog", { name: "Add course" });
      // A click before the page has finished loading its scripts does nothing: click again until the dialog is there.
      await expect(async () => {
        await page.getByRole("button", { name: "Add course" }).click();
        await expect(dialog).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 20_000 });
      await dialog.getByRole("button", { name: "Create course" }).click();
      await expect(dialog.getByText("Enter a title.")).toBeVisible();
      await expect(dialog.getByText("Enter a short description.")).toBeVisible();
      await expect(dialog.getByText("Enter the instructor's name.")).toBeVisible();
      await expect(dialog.getByLabel("Title")).toBeFocused();

      // The web address follows the title until it is typed in.
      await dialog.getByLabel("Title").fill(title);
      await expect(dialog.getByLabel("Web address")).toHaveValue("e2e-admin-course");
      await dialog.getByLabel("Web address").fill(slug);
      await dialog.getByLabel("Short description").fill("A course made by the admin browser test.");
      await dialog.getByLabel("Category").selectOption("Communication");
      await dialog.getByLabel("Level").selectOption("Beginner");
      await dialog.getByLabel("Price (₹)", { exact: true }).fill("1500");
      await expect(dialog.getByLabel("List price (₹)")).toHaveCount(0); // one price only (D100)
      await dialog.getByLabel("Instructor name").fill("Priya Sharma");

      // Priority: 1 to 50, starts at 50, and a value outside the range is refused with a plain message.
      const priority = dialog.getByLabel("Priority (1 to 50)");
      await expect(priority).toHaveValue("50");
      await priority.fill("51");
      await dialog.getByRole("button", { name: "Create course" }).click();
      await expect(dialog.getByText("Enter a whole number from 1 to 50.")).toBeVisible();
      await priority.fill("5");

      // Interest chips: strongest first, at most three.
      const interests = dialog.getByTestId("course-interests");
      for (const name of ["Enterprising", "Social", "Conventional"])
        await interests.getByRole("button", { name }).click();
      await expect(interests.getByRole("button", { name: /1\. Enterprising/ })).toHaveAttribute("aria-pressed", "true");
      await expect(dialog.getByTestId("course-interests-preview")).toContainText("top interest is Enterprising");
      await expect(dialog.getByTestId("course-interests-preview")).toContainText("Social or Conventional");
      await dialog.getByTestId("course-interests-help").getByText("How is this chosen?").click();
      await expect(dialog.getByText("3×3 + 2×2 = 13")).toBeVisible();
      await interests.getByRole("button", { name: "Artistic" }).click(); // a fourth is ignored
      await expect(interests.getByRole("button", { name: "Artistic" })).toHaveAttribute("aria-pressed", "false");

      // A web address that another course uses is refused, and nothing is created.
      await dialog.getByLabel("Web address").fill("interview-modules");
      await dialog.getByRole("button", { name: "Create course" }).click();
      await expect(dialog.getByText("That web address is already used by another course.")).toBeVisible();
      // The message belongs to the Web address field (marked invalid), not to the form as a whole.
      await expect(dialog.getByLabel("Web address")).toHaveAttribute("aria-invalid", "true");
      await dialog.getByLabel("Web address").fill("data-analytics-foundations"); // a sample course's address
      await dialog.getByRole("button", { name: "Create course" }).click();
      await expect(dialog.getByText("That web address is already used by another course.")).toBeVisible();
      await dialog.getByLabel("Web address").fill(slug);
      await dialog.getByRole("button", { name: "Create course" }).click();

      // --- It lands on the new course's page, as a draft.
      await expect(page).toHaveURL(new RegExp(`/admin/courses/${slug}$`), { timeout: 15_000 });
      await expect(page.getByTestId("admin-course-title")).toHaveText(title);
      await expect(page.getByTestId("course-state")).toHaveText("Draft");

      // --- Publish is NOT greyed out: the server refuses and the page says why.
      const publish = page.getByRole("button", { name: "Publish course" });
      await expect(publish).toBeEnabled();
      await publish.click();
      await expect(page.getByTestId("course-error")).toContainText("Publish at least one lesson first");
      await expect(page.getByTestId("course-state")).toHaveText("Draft");

      // --- The admin can open the draft as learners will see it, with a Draft strip.
      await page.goto(`/learn/${slug}`);
      await expect(page.locator('[data-testid="draft-strip"]:visible')).toContainText(
        "Draft: only admins can see this course.",
      );
      await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
      await page.goto(`/admin/courses/${slug}`);

      // --- A visitor cannot see the draft.
      const visitor = await browser.newContext();
      await visitor.addInitScript(revealStreamedBoundariesAtOnce);
      const visitorPage = await visitor.newPage();
      await visitorPage.goto(`/learn/${slug}`);
      await expect(visitorPage.getByText(title)).toHaveCount(0);
      await expect(visitorPage.getByText(/could not be found|not found/i).first()).toBeVisible();

      // --- With a published lesson it can be published, and then a visitor sees it.
      await seedLearnerLessons(slug);
      await page.reload();
      await page.getByRole("button", { name: "Publish course" }).click();
      await expect(page.getByTestId("course-state")).toHaveText("Published");
      await expect(page.getByTestId("course-error")).toHaveCount(0);
      await visitorPage.goto(`/learn/${slug}`);
      await expect(visitorPage.getByRole("heading", { level: 1 })).toContainText(title);
      // The instructor shows quietly under the title ("Taught by"), as plain text.
      await expect(visitorPage.locator('[data-testid="instructor"]:visible').first()).toHaveText(
        /Taught by\s*Priya Sharma/,
      );
      // A published course carries no Draft strip, not even for an admin.
      await page.goto(`/learn/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
      await expect(page.getByTestId("draft-strip")).toHaveCount(0);
      await page.goto(`/admin/courses/${slug}`);

      // --- Cover image: a bad file is refused with a plain message and changes nothing.
      // The cover control sits in a dialog opened from the compact settings row (docs/specs/admin-redesign.md).
      const cover = page.getByTestId("cover-control");
      await expect(async () => {
        await page.getByTestId("cover-button").click();
        await expect(cover).toBeVisible({ timeout: 1500 });
      }).toPass({ timeout: 15_000 });
      // The course page must fit the screen (a phone is 375px wide): nothing may push it wider.
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      ).toBe(true);
      await expect(cover.getByTestId("cover-hint")).toContainText("No cover yet");
      const input = cover.getByTestId("cover-input");
      // The page was just loaded: until React has attached its handlers a chosen file is ignored, so retry until it counts.
      await expect(async () => {
        await input.setInputFiles({ name: "cover.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
        await expect(cover.getByTestId("cover-error")).toHaveText("Use a PNG, JPG or WebP image.", { timeout: 1500 });
      }).toPass({ timeout: 15_000 });
      await input.setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
      await expect(cover.getByTestId("cover-error")).toContainText("over 2 MB");
      await expect(cover.getByTestId("cover-preview")).toHaveCount(0);

      // A good image becomes the cover (shown through a signed link) and appears on the card for a visitor.
      await input.setInputFiles(path.join(__dirname, "../fixtures/cover.png"));
      const preview = cover.getByTestId("cover-preview");
      await expect(preview).toBeVisible();
      await expect(preview).toHaveAttribute("src", new RegExp(`/covers/${slug}/[^/]+/cover\\.png`));
      await expect(cover.getByTestId("cover-error")).toHaveCount(0);
      // The address appears before the file has arrived: wait for the picture to load instead of asking once.
      await expect
        .poll(() => preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
        .toBe(true);
      await visitorPage.goto("/learn");
      const card = visitorPage.locator("article:visible").filter({ has: visitorPage.locator("h3"), hasText: title });
      await expect(card.getByTestId("course-cover")).toHaveAttribute("src", new RegExp(`/covers/${slug}/`));
      await expect(card.getByTestId("instructor")).toContainText("Priya Sharma"); // the name on the card, no "Taught by"

      // Replacing it swaps the image; removing it brings back the generated art.
      await input.setInputFiles({
        name: "second.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("not really a jpeg"),
      });
      await expect(preview).toHaveAttribute("src", /second\.jpg/);
      await page.getByRole("button", { name: "Remove cover" }).click();
      await page
        .getByRole("dialog", { name: "Remove the cover?" })
        .getByRole("button", { name: "Remove cover" })
        .click();
      await expect(cover.getByTestId("cover-preview")).toHaveCount(0);
      await expect(cover.getByTestId("cover-hint")).toContainText("No cover yet");
      await page.keyboard.press("Escape"); // close the cover dialog
      await expect(cover).toBeHidden();
      await visitorPage.goto("/learn");
      await expect(card.getByTestId("course-cover")).toHaveCount(0);
      await expect(card).toBeVisible(); // still listed, now with the generated art

      // --- Edit details: the web address is shown but cannot be changed; the new values stick after a reload.
      await page.getByRole("button", { name: "Edit details" }).click();
      const edit = page.getByRole("dialog", { name: "Edit course details" });
      await expect(edit.getByTestId("course-slug")).toHaveText(`/learn/${slug}`);
      await expect(edit.getByLabel("Web address")).toHaveCount(0);
      await expect(edit.getByLabel("Title")).toHaveValue(title);
      await expect(edit.getByLabel("Price (₹)", { exact: true })).toHaveValue("1500");
      await expect(
        edit.getByTestId("course-interests").getByRole("button", { name: /1\. Enterprising/ }),
      ).toBeVisible();
      await edit.getByLabel("Title").fill("E2E Admin Course Renamed");
      await edit.getByLabel("Price (₹)", { exact: true }).fill("1800");
      await edit.getByRole("button", { name: "Save changes" }).click();
      await expect(edit).toBeHidden();
      await expect(page.getByTestId("admin-course-title")).toHaveText("E2E Admin Course Renamed");
      await page.reload();
      await expect(page.getByTestId("admin-course-title")).toHaveText("E2E Admin Course Renamed");
      await visitorPage.goto(`/learn/${slug}`);
      await expect(visitorPage.getByRole("heading", { level: 1 })).toContainText("E2E Admin Course Renamed");

      // --- Unpublish asks first, then hides the course from visitors.
      await page.getByRole("button", { name: "Unpublish course" }).click();
      const confirm = page.getByRole("dialog", { name: "Unpublish this course?" });
      await expect(confirm).toContainText("people who already bought it keep their access");
      await confirm.getByRole("button", { name: "Cancel" }).click();
      await expect(confirm).toBeHidden();
      await expect(page.getByTestId("course-state")).toHaveText("Published");
      await page.getByTestId("course-controls").getByRole("button", { name: "Unpublish course" }).click();
      await page
        .getByRole("dialog", { name: "Unpublish this course?" })
        .getByRole("button", { name: "Unpublish course" })
        .click();
      await expect(page.getByTestId("course-state")).toHaveText("Draft");
      await visitorPage.goto(`/learn/${slug}`);
      await expect(visitorPage.getByText("E2E Admin Course Renamed")).toHaveCount(0);
      // The admin sees the strip again now that it is a draft.
      await page.goto(`/learn/${slug}`);
      await expect(page.locator('[data-testid="draft-strip"]:visible')).toBeVisible();

      // --- The course list shows it as a draft; no horizontal scroll on a phone.
      await page.goto("/admin/courses");
      await expect(page.getByTestId("admin-courses")).toContainText("E2E Admin Course Renamed");
      await expect(page.getByTestId("admin-courses").getByText("Draft").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await visitor.close();
    } finally {
      await removeRealCourse(slug);
    }
  });
});
