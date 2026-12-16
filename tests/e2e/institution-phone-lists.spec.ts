// Institution codes from a phone list (D107), in a real browser at 375px ("mobile") and desktop, against the TEST
// database with the fake payments adapter. Needs network access (the Turnstile widget loads from Cloudflare).
// The .xlsx is built in memory per run: it holds this run's random learner number, plus a header, a duplicate, a number
// Excel shortened and a landline.
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "../support/fixtures";
import { getCourse } from "../../src/modules/catalog/courses";
import { logInAsAdmin } from "../support/admin-e2e";
import { enterCode, requestCode } from "../support/chat-e2e";
import { createEmailAdmin, latestOtp, newLearnerPhone } from "../support/e2e";
import { buildXlsx } from "../support/xlsx";

const COURSE = "sustainability-esg";

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** YYYY-MM-DD in India time, `days` from today. */
const istDay = (days: number) => new Date(Date.now() + 5.5 * 3600e3 + days * 864e5).toISOString().slice(0, 10);

const unlockButton = (page: Page) =>
  page.getByRole("button", { name: "Unlock full course" }).filter({ visible: true }).first();

async function openCheckout(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    if (!(await dialog.isVisible())) await unlockButton(page).click({ timeout: 2000 });
    await expect(dialog).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByTestId("checkout-buyer")).toBeVisible({ timeout: 15_000 });
}

/** A learner in their own browser context, logged in (OTP) and on the course page. */
async function learnerOn(page: Page, phone: string) {
  const context = await page.context().browser()!.newContext({ viewport: page.viewportSize() });
  const learner = await context.newPage();
  await learner.goto(`/login?next=${encodeURIComponent(`/learn/${COURSE}`)}`);
  await enterCode(learner, await requestCode(learner, phone));
  await expect(learner).toHaveURL(new RegExp(`/learn/${COURSE}$`), { timeout: 15_000 });
  await openCheckout(learner);
  const buyer = learner.getByTestId("checkout-buyer");
  await buyer.getByLabel("Full name").fill("Asha Verma");
  await buyer.getByLabel("Email").fill("asha@example.com");
  return { learner, context };
}

test.describe("institution codes from a phone list", () => {
  test.describe.configure({ timeout: 240_000 });

  test("an admin uploads a sheet; the listed student gets their code applied and enrols free; others are refused", async ({
    page,
  }) => {
    const institution = `E2E List ${Date.now().toString(36)}`;
    const course = getCourse(COURSE)!;
    const listed = newLearnerPhone();
    const [second, third] = [newLearnerPhone(), newLearnerPhone()];

    // An empty Free offer (0 students: the codes come from the list).
    await logInAsAdmin(page, createEmailAdmin());
    await page.goto("/admin/coupons/offers/new");
    const form = page.getByTestId("offer-form");
    await form.getByLabel("Institution name").fill(institution);
    await form.getByText("Free (100%)", { exact: true }).click();
    await form.getByText("Selected courses", { exact: true }).click();
    await form.getByRole("checkbox", { name: course.title, exact: true }).check();
    await form.locator('input[name="endsOn"]').fill(istDay(7));
    await form.locator('input[name="count"]').fill("0");
    await expect(page.getByTestId("offer-summary")).toContainText("No codes yet");
    await form.getByRole("button", { name: "Create offer and codes" }).click();
    await expect(page).toHaveURL(/\/admin\/coupons\/offers\/[0-9a-f-]{36}$/, { timeout: 20_000 });
    await expect(page.getByTestId("offer-code-row")).toHaveCount(0);

    // The sheet: a header, 3 valid numbers (one a numeric cell), a duplicate, Excel's 9.87654E+09 and a landline.
    const xlsx = buildXlsx([
      ["Name", "Class", "Mobile"],
      ["Asha", "10A", Number(listed)],
      ["Ravi", "10A", `+91 ${second.slice(0, 5)} ${second.slice(5)}`],
      ["Meena", "10B", third],
      ["Asha (sister)", "8C", `0${listed}`],
      ["Kabir", "10B", "9.87654E+09"],
      ["Office", "", "022 2345 6789"],
    ]);
    const card = page.getByTestId("phone-list");
    await card.getByTestId("phone-list-file").setInputFiles({
      name: "students.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: xlsx,
    });
    const totals = card.getByTestId("phone-list-totals");
    await expect(totals).toContainText("6 rows", { timeout: 20_000 });
    await expect(totals).toContainText("3 new");
    await expect(totals).toContainText("2 invalid");
    await expect(totals).toContainText("1 duplicate");
    await expect(card.getByTestId("phone-list-column")).toHaveValue("2"); // the "Mobile" column, picked by its header
    const problems = card.getByTestId("phone-list-problems");
    await expect(problems).toContainText("Excel shortened this number");
    await expect(problems).toContainText("Same number as row 2");
    await expect(problems).toContainText("Not an Indian mobile number");
    await noSideScroll(page);

    await card.getByTestId("phone-list-create").click();
    await expect(card.getByTestId("phone-list-done")).toContainText("Batch 1: 3 codes, each locked to its number", {
      timeout: 20_000,
    });

    // The number → code list, made in the browser, downloadable now.
    const download = page.waitForEvent("download");
    await card.getByTestId("phone-list-download").click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^e2elis-batch-1-numbers\.csv$/);
    const csv = await readFile((await file.path())!, "utf8");
    /** The code the list gave this number (the CSV is Row, Mobile as "98765 43210", Code). */
    const codeFor = (phone: string) => {
      const line = csv.split("\r\n").find((l) => l.includes(`,${phone.slice(0, 5)} ${phone.slice(5)},`));
      expect(line, `a line for ${phone.slice(-4)}`).toBeDefined();
      return line!.split(",").at(-1)!;
    };
    const code = codeFor(listed);
    const secondCode = codeFor(second);
    expect(code).toMatch(/^E2ELIS-[2-9A-HJKMNP-Z]{6}$/);

    // The page now shows the list batch, and each code with only the last 4 digits of its number.
    await expect(page.getByTestId("offer-batch-kind")).toHaveText("From a list");
    await expect(page.getByTestId("offer-code-row")).toHaveCount(3);
    await expect(page.getByTestId("code-mobile").first()).toContainText("••••••");
    await noSideScroll(page);

    // The listed student (D115): their institution offer is applied for them, no tap. Remove switches it off for this
    // checkout (the tap-to-apply card comes back); Apply puts it back, and they enrol free.
    const { learner, context } = await learnerOn(page, listed);
    const applied = learner.getByTestId("offer-auto-applied");
    await expect(applied).toContainText(`${institution} offer applied`, { timeout: 15_000 });
    await expect(learner.getByTestId("checkout-total")).toHaveText("₹0");
    await expect(learner.getByTestId("offer-suggestion")).toHaveCount(0);
    await noSideScroll(learner);
    await learner.getByRole("button", { name: "Remove", exact: true }).click();
    const suggestion = learner.getByTestId("offer-suggestion");
    await expect(suggestion).toHaveAttribute("data-source", "institution", { timeout: 15_000 });
    await expect(suggestion).toContainText(`${institution} offer: use ${code}`);
    await expect(learner.getByTestId("checkout-total")).toHaveText(`₹${course.price.toLocaleString("en-IN")}`);
    await expect(applied).toHaveCount(0); // a tapped Apply is the learner's own choice, not "applied for you"
    await suggestion.getByRole("button").click();
    await expect(learner.getByTestId("checkout-total")).toHaveText("₹0");
    await learner.getByTestId("checkout-enrol-free").click();
    await expect(learner.getByTestId("checkout-success")).toBeVisible({ timeout: 20_000 });
    await context.close();

    // A listed student who is logged out (D115): the number is proved inside the checkout popup. The offer is applied
    // and they stop on the order step to see the new total: nothing is enrolled or charged in the same step.
    const visitor = await page.context().browser()!.newContext({ viewport: page.viewportSize() });
    const visit = await visitor.newPage();
    await visit.goto(`/learn/${COURSE}`);
    await openCheckout(visit);
    const details = visit.getByTestId("checkout-buyer");
    await details.getByLabel("Full name").fill("Meena Rao");
    await details.getByLabel("Email").fill("meena@example.com");
    await details.getByLabel("Mobile number").fill(third);
    await expect(visit.getByTestId("offer-auto-applied")).toHaveCount(0); // nobody is known yet
    await visit.waitForFunction(() => "turnstile" in window);
    const codeInput = visit.getByLabel("6-digit code");
    for (let attempt = 0; attempt < 5 && !(await codeInput.isVisible()); attempt++) {
      await visit.getByTestId("checkout-continue").click();
      await codeInput.waitFor({ state: "visible", timeout: 15_000 }).catch(() => visit.waitForTimeout(800));
    }
    await codeInput.fill(await latestOtp(third));
    await expect(visit.getByTestId("checkout-notice")).toContainText(`Your ${institution} offer was applied`, {
      timeout: 20_000,
    });
    await expect(visit.getByTestId("offer-auto-applied")).toBeVisible();
    await expect(visit.getByTestId("checkout-total")).toHaveText("₹0");
    await expect(visit.getByTestId("checkout-success")).toHaveCount(0);
    await visit.getByTestId("checkout-enrol-free").click();
    await expect(visit.getByTestId("checkout-success")).toBeVisible({ timeout: 20_000 });
    await visitor.close();

    // Someone else with a listed student's (unused) code: refused, and told why. Nothing is used up.
    const other = await learnerOn(page, newLearnerPhone());
    await other.learner.getByTestId("coupon-input").fill(secondCode);
    await other.learner.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(other.learner.getByTestId("coupon-message")).toHaveText(
      "This code is linked to a different mobile number. Log in with the number you gave your institution.",
    );
    await noSideScroll(other.learner);
    await other.context.close();

    // The admin finds the student's code by their number (sent by POST, never in the URL).
    await page.goto("/admin/coupons/offers");
    await page.getByLabel("Find a student's code by mobile number").fill(listed);
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await expect(page.getByTestId("phone-match")).toContainText(code);
    await expect(page.getByTestId("phone-match")).toContainText("Used");
    expect(page.url()).not.toContain(listed);
    await noSideScroll(page);
  });
});
