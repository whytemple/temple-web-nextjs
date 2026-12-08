// The admin lesson workbench (docs/specs/admin-redesign.md): the "Needs content" filter and "Save and edit next",
// the Trash tab with its amber 3-day rule, dragging lessons (mouse and keyboard) including a stale list that the server
// refuses, and a video upload with its thumbnail. Runs in the learner projects (after the other specs) on its own
// course. Needs network access (Turnstile) for the admin login. The video here is a tiny WebM sent as an MP4: the test
// browser cannot decode H.264, but the upload, the length reading and the frame capture work the same way.
import path from "node:path";
import { expect, revealStreamedBoundariesAtOnce, test, type BrowserContext, type Page } from "../support/fixtures";
import { enterCode, requestCode } from "../support/chat-e2e";
import {
  e2eAdminPhone,
  makeCourseLiveWithOneLesson,
  removeRealCourse,
  seedExtraLesson,
  seedRealCourse,
  seedWorkbenchLessons,
} from "../support/e2e";

/** Nothing may be wider than the screen (a phone-emulating browser grows its layout, so scrollWidth alone can lie). */
async function expectFitsScreen(page: Page) {
  const width = page.viewportSize()!.width;
  const offenders = await page.evaluate(
    (w) =>
      [...document.querySelectorAll("body *")]
        .filter((e) => e.getBoundingClientRect().right > w + 1 && e.getBoundingClientRect().width > 0)
        .slice(0, 5)
        .map((e) => `${e.tagName}[${e.getAttribute("data-testid") ?? String(e.className).slice(0, 40)}]`),
    width,
  );
  expect(offenders).toEqual([]);
}

test.describe("admin: the lesson workbench", () => {
  test.describe.configure({ timeout: 120_000, mode: "serial" });
  test.use({ actionTimeout: 15_000 });

  // One login for the whole file (a phone number may ask for a code only every 30 seconds), one page shared by the tests.
  let slug = "";
  let context: BrowserContext;
  let page: Page;
  test.beforeAll(async ({ browser }, testInfo) => {
    slug = `e2e-wb-${testInfo.project.name}`;
    context = await browser.newContext(testInfo.project.use);
    await context.addInitScript(revealStreamedBoundariesAtOnce);
    page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto("/login?next=%2Fadmin%2Fcourses");
    await enterCode(
      page,
      await requestCode(page, e2eAdminPhone(testInfo.project.name, testInfo.repeatEachIndex + 4, testInfo.retry)),
    );
    await expect(page).toHaveURL(/\/admin\/courses$/, { timeout: 15_000 });
  });
  test.beforeEach(async () => {
    await seedRealCourse(slug, "E2E Workbench", "draft");
    await seedWorkbenchLessons(slug);
    await page.goto(`/admin/courses/${slug}`);
    await expect(page.getByTestId("admin-course-title")).toHaveText("E2E Workbench");
  });
  test.afterAll(async () => {
    await context?.close();
    if (slug) await removeRealCourse(slug);
  });

  const rows = () => page.getByTestId("admin-lesson");
  const titles = () => rows().getByTestId("admin-lesson-title").allTextContents();

  test("the header, the Needs content filter and Save and edit next", async () => {
    await expect(page.getByTestId("admin-course-counts")).toHaveText("3 lessons · 0 published · 3 drafts");
    await expect(rows()).toHaveCount(3);
    expect(await titles()).toEqual(["WB needs one", "WB needs two", "WB complete"]);
    await expectFitsScreen(page);

    // The filter shows only the lessons that need content, and turns drag off (a part of the list cannot be put in order).
    const filter = page.getByTestId("needs-content-filter");
    await expect(async () => {
      await filter.click(); // retried: the first click can land before the page is interactive
      await expect(filter).toHaveAttribute("aria-pressed", "true", { timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    await expect(filter).toContainText("2");
    await expect(rows()).toHaveCount(2);
    await expect(page.getByTestId("lesson-drag-handle")).toHaveCount(0);

    // The first one needing content is open. Fill it and Save and edit next: the next one opens.
    const detail = page.getByTestId("admin-lesson-detail");
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB needs one");
    await expect(detail.getByTestId("needs-content-note")).toBeVisible();
    await detail.getByLabel("Description").fill("A description that is long enough to be saved.");
    await detail.getByLabel("Add a skill").fill("Listening");
    await detail.getByLabel("Add a skill").press("Enter");
    await detail.getByTestId("admin-lesson-save-next").click();
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB needs two");
    await expect(filter).toContainText("1"); // the first one no longer needs content

    // The last one: there is no "next" any more. Saving clears the filter and the note.
    await expect(detail.getByTestId("admin-lesson-save-next")).toHaveCount(0);
    await detail.getByLabel("Description").fill("Another description that is long enough.");
    await detail.getByLabel("Add a skill").fill("Speaking");
    await detail.getByLabel("Add a skill").press("Enter");
    await detail.getByTestId("admin-lesson-save").click();
    await expect(filter).toHaveCount(0);
    await expect(detail.getByTestId("needs-content-note")).toHaveCount(0);
    await expect(rows()).toHaveCount(3); // the rail shows every lesson again
    await expect(page.getByTestId("lesson-drag-handle")).toHaveCount(3);
    await expectFitsScreen(page);
  });

  test("the last live lesson of a live course cannot be unpublished or removed", async () => {
    await makeCourseLiveWithOneLesson(slug);
    await page.reload();
    const message = "This is the last live lesson. Unpublish the course first.";
    const detail = page.getByTestId("admin-lesson-detail");
    await rows().filter({ hasText: "WB complete" }).first().click();
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB complete");

    // Unpublish: refused, with the plain message; the lesson stays published.
    await expect(async () => {
      await detail.getByTestId("admin-lesson-publish").click();
      await expect(detail.getByTestId("admin-lesson-error")).toHaveText(message, { timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await expect(detail.getByTestId("admin-lesson-publish")).toHaveText("Unpublish");
    await expectFitsScreen(page);

    // Remove: the confirm dialog stays open and shows the same message.
    await detail.getByRole("button", { name: /^Remove WB complete/ }).click();
    const dialog = page.getByRole("dialog", { name: "Remove this lesson?" });
    await dialog.getByRole("button", { name: "Remove lesson" }).click();
    await expect(dialog.getByText(message)).toBeVisible();
    await expectFitsScreen(page);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(rows().filter({ hasText: "WB complete" })).toHaveCount(1);
  });

  test("Trash shows its counts, the amber chip and the 3-day rule", async () => {
    const chip = page.getByTestId("trash-chip");
    await expect(chip).toHaveText("Trash: 1 lesson, 1 erased in 1 day");
    await expect(chip).toHaveAttribute("data-soon", "true");
    await expect(async () => {
      await chip.click();
      await expect(page.getByRole("tab", { name: /^Trash/ })).toHaveAttribute("aria-selected", "true", {
        timeout: 1500,
      });
    }).toPass({ timeout: 15_000 });
    const row = page.getByTestId("trash-lesson");
    await expect(row).toHaveCount(1);
    await expect(row).toHaveAttribute("data-soon", "true"); // outlined amber: it goes tomorrow
    await expect(row.getByTestId("trash-erase-pill")).toContainText("Erased in 1 day");
    await expect(row).toContainText("1 video · 0 files");
    await expect(row.getByTestId("lesson-thumb")).toBeVisible();
    await expectFitsScreen(page);

    // The course list shows the same facts, with the same amber rule.
    await page.goto("/admin/courses");
    const erase = page
      .getByTestId("admin-courses")
      .locator("li", { hasText: "E2E Workbench" })
      .getByTestId("admin-course-erase");
    await expect(erase).toHaveText("Trash: 1");
    await expect(erase).toHaveAttribute("data-soon", "true");
    await expectFitsScreen(page);
  });

  test("dragging by keyboard and by mouse is saved; a stale list is refused with a plain message", async () => {
    await expect(rows()).toHaveCount(3);
    const moved = ["WB needs one", "WB complete", "WB needs two"];
    // dnd-kit starts and moves asynchronously, so wait for each step to show (the handle's aria-pressed) instead of
    // pressing keys on a timer. An attempt that finds the order already moved does nothing, so a retry never moves a row twice.
    const key = async (handleIndex: number, arrow: "ArrowUp" | "ArrowDown") => {
      const handle = rows().nth(handleIndex).getByTestId("lesson-drag-handle");
      await handle.focus();
      await page.keyboard.press("Space");
      await expect(handle).toHaveAttribute("aria-pressed", "true", { timeout: 3000 });
      await page.keyboard.press(arrow);
      await page.waitForTimeout(400);
      await page.keyboard.press("Space");
    };

    // By keyboard: the last lesson moves up one place, and it is still there after a reload.
    await expect(async () => {
      await page.keyboard.press("Escape"); // drop any drag a failed attempt left open
      if (JSON.stringify(await titles()) !== JSON.stringify(moved)) await key(2, "ArrowUp");
      await expect.poll(() => titles(), { timeout: 4000 }).toEqual(moved);
    }).toPass({ timeout: 25_000 });
    await expect(async () => {
      await page.reload();
      expect(await titles()).toEqual(moved);
    }).toPass({ timeout: 15_000 });

    // By mouse (desktop) or by finger (phone): take the third row to the top, holding the handle.
    const handle = rows().nth(2).getByTestId("lesson-drag-handle");
    await expect(handle).toBeVisible();
    await rows().nth(0).scrollIntoViewIfNeeded(); // touch and mouse events only reach what is on screen
    await handle.scrollIntoViewIfNeeded();
    const from = (await handle.boundingBox())!;
    const to = (await rows().nth(0).boundingBox())!;
    const x = from.x + from.width / 2;
    const startY = from.y + from.height / 2;
    if (test.info().project.name.endsWith("mobile")) {
      const cdp = await context.newCDPSession(page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      await touch("touchStart", startY);
      for (let i = 1; i <= 25; i++) await touch("touchMove", startY + ((to.y + 4 - startY) * i) / 25);
      await touch("touchEnd", to.y + 4);
    } else {
      await page.mouse.move(x, startY);
      await page.mouse.down();
      await page.mouse.move(x, startY - 12, { steps: 6 });
      await page.mouse.move(x, to.y + 4, { steps: 20 });
      await page.mouse.up();
    }
    await expect.poll(() => titles(), { timeout: 10_000 }).toEqual(["WB needs two", "WB needs one", "WB complete"]);
    // The page shows the dragged order at once and saves in the background: reload until the saved order is there.
    await expect(async () => {
      await page.reload();
      expect(await titles()).toEqual(["WB needs two", "WB needs one", "WB complete"]);
    }).toPass({ timeout: 15_000 });

    // Another admin adds a lesson while this page is open: dragging now is refused and nothing moves.
    await seedExtraLesson(slug, "WB added elsewhere");
    await expect(async () => {
      await key(2, "ArrowUp");
      await expect(page.getByTestId("reorder-note")).toContainText("The lesson list changed in the meantime", {
        timeout: 3000,
      });
    }).toPass({ timeout: 20_000 });
    await expect
      .poll(() => titles(), { timeout: 10_000 })
      .toEqual(["WB needs two", "WB needs one", "WB complete", "WB added elsewhere"]); // reloaded: the new lesson shows, the order is the saved one
    await expectFitsScreen(page);
  });

  test("a lesson with no video shows Upload video in view right after it is picked, no scrolling by hand", async () => {
    const detail = page.getByTestId("admin-lesson-detail");
    await expect(detail.getByTestId("admin-lesson-video")).toHaveText("No video");
    const button = detail.getByTestId("admin-lesson-summary-actions").getByRole("button", { name: "Upload video" });
    const inView = () =>
      button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight && r.height >= 44;
      });
    if (page.viewportSize()!.width >= 1024) await expect.poll(inView).toBe(true); // desktop: the list sits beside the lesson, no scroll needed
    // Pick another lesson from the list (on a phone the page scrolls to it), then the button is in view again.
    await rows().filter({ hasText: "WB needs two" }).getByTestId("admin-lesson-title").click();
    await expect(detail.getByTestId("admin-lesson-heading")).not.toHaveText("WB needs one");
    await rows().filter({ hasText: "WB needs one" }).getByTestId("admin-lesson-title").click();
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB needs one");
    await expect.poll(inView, { timeout: 5000 }).toBe(true);
    await expectFitsScreen(page);
  });

  test("a video upload carries its thumbnail, which the admin then sees", async () => {
    const detail = page.getByTestId("admin-lesson-detail");
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB needs one");
    await expect(detail.getByTestId("admin-lesson-video")).toHaveText("No video");
    await expect(detail.getByTestId("lesson-preview").locator("img")).toHaveCount(0);
    await expect(async () => {
      await detail.getByTestId("video-file-input").setInputFiles({
        name: "clip.mp4",
        mimeType: "video/mp4",
        buffer: await import("node:fs").then((fs) => fs.readFileSync(path.join(__dirname, "../fixtures/tiny.webm"))),
      });
      await expect(detail.getByTestId("admin-lesson-video")).toHaveText("Video ready", { timeout: 4000 });
    }).toPass({ timeout: 40_000 });
    // The header button is gone once a video is ready; replacing lives in the Video card.
    await expect(
      detail.getByTestId("admin-lesson-summary-actions").getByRole("button", { name: "Upload video" }),
    ).toHaveCount(0);
    await expect(detail.getByRole("button", { name: "Replace video" })).toBeVisible();
    const picture = detail.getByTestId("lesson-preview").locator("img");
    await expect(picture).toBeVisible();
    await expect(picture).toHaveAttribute("src", /\/thumbnails\/[0-9a-f-]{36}\/thumb\.jpg/);
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true); // it loads a moment after it appears
    // The rail row shows it too.
    await expect(rows().first().getByTestId("lesson-thumb").locator("img")).toBeVisible();
    await expectFitsScreen(page);
  });

  test("the admin picks their own thumbnail, which replaces the video frame until they reset it", async () => {
    const detail = page.getByTestId("admin-lesson-detail");
    await expect(detail.getByTestId("admin-lesson-heading")).toHaveText("WB needs one");
    const control = detail.getByTestId("thumbnail-control");
    const picture = detail.getByTestId("lesson-preview").locator("img");
    await expect(picture).toHaveCount(0);
    await expect(control.getByTestId("thumbnail-reset")).toHaveCount(0);

    // Only PNG, JPG and WebP are accepted (the check happens in the browser, before anything is sent).
    await control.getByTestId("thumbnail-input").setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a picture"),
    });
    await expect(control.getByTestId("thumbnail-error")).toHaveText("Use a PNG, JPG or WebP image.");

    // A real (tiny) PNG: the browser crops it to 16:9, the server accepts it, and the lesson shows it.
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    await expect(async () => {
      await control
        .getByTestId("thumbnail-input")
        .setInputFiles({ name: "mine.png", mimeType: "image/png", buffer: png });
      await expect(picture).toHaveAttribute("src", /\/lesson-thumbnails\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg/, {
        timeout: 4000,
      });
    }).toPass({ timeout: 30_000 });
    await expect(control.getByTestId("thumbnail-error")).toHaveCount(0);
    // It survives a reload, and the rail row shows it too.
    await page.reload();
    await expect(detail.getByTestId("lesson-preview").locator("img")).toHaveAttribute("src", /\/lesson-thumbnails\//);
    await expect(rows().first().getByTestId("lesson-thumb").locator("img")).toBeVisible();

    // Back to the video's own frame (this lesson has no video, so the placeholder returns).
    await control.getByTestId("thumbnail-reset").click();
    await expect(detail.getByTestId("lesson-preview").locator("img")).toHaveCount(0);
    await expect(control.getByTestId("thumbnail-reset")).toHaveCount(0);
  });
});
