// Legal pages (docs/specs/legal-pages.md): public, no login, linked from the footer, the login screen and checkout.
// They are static pages with no database reads, so this spec needs no test data.
import { expect, test } from "../support/fixtures";

const PAGES = [
  { path: "/terms", heading: /about us and\s*terms/i },
  { path: "/refund-policy", heading: /refund and delivery\s*policy/i },
  { path: "/privacy", heading: /privacy\s*policy/i },
] as const;

for (const { path, heading } of PAGES) {
  test(`${path} opens without login, with no side scroll @smoke`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByTestId("legal-updated")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("the footer links reach all three pages", async ({ page }) => {
  await page.goto("/help");
  const footer = page.getByRole("contentinfo");
  for (const [name, path] of [
    ["About & Terms", "/terms"],
    ["Refund Policy", "/refund-policy"],
    ["Privacy", "/privacy"],
  ] as const) {
    await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", path);
  }
});

test("the Terms have an About Us section and point to Help, not a contact page", async ({ page }) => {
  await page.goto("/terms#about");
  await expect(page.getByRole("heading", { name: /^About /, level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Help and FAQ" })).toHaveAttribute("href", "/help");
  await expect(page.getByTestId("grievance-officer")).toBeVisible();
});

test("the refund page states the 7-day, 20% rule up top", async ({ page }) => {
  await page.goto("/refund-policy");
  const summary = page.getByTestId("refund-summary");
  await expect(summary).toContainText("7 days");
  await expect(summary).toContainText("less than 20%");
  await expect(page.getByText("Nothing is shipped.")).toBeVisible();
});

test("the login screen links the Terms and the Privacy Policy", async ({ page }) => {
  await page.goto("/login");
  const line = page.getByTestId("login-legal");
  await expect(line.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  await expect(line.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
});

test("Back returns to the page the visitor came from", async ({ page }) => {
  await page.goto("/help");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.getByTestId("legal-back").click();
  await expect(page).toHaveURL(/\/help$/);
});

test("Back is a real link to Home, for a visitor with no history", async ({ page }) => {
  await page.goto("/refund-policy");
  await expect(page.getByTestId("legal-back")).toHaveAttribute("href", "/");
});

test("jumping between sections does not trap Back: one Back leaves the page", async ({ page }, testInfo) => {
  await page.goto("/help");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  if (testInfo.project.name !== "desktop") await page.getByText("On this page").first().click();
  for (const name of ["3. On what basis we use it", "5. Who we share it with", "9. Your rights"]) {
    await page.getByRole("link", { name }).filter({ visible: true }).click();
  }
  await expect(page).toHaveURL(/#rights$/);
  await page.getByTestId("legal-back").click();
  await expect(page).toHaveURL(/\/help$/);
});

test("there is no list of the other legal pages in the side column", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByRole("navigation", { name: "Legal pages" })).toHaveCount(0);
});

test("the page uses the same wide frame as Help, with the contents list beside the text on desktop", async ({
  page,
}, testInfo) => {
  await page.goto("/privacy");
  const article = page.locator("article");
  const box = await article.boundingBox();
  expect(box).not.toBeNull();
  if (testInfo.project.name === "desktop") {
    expect(box!.width).toBeGreaterThan(800);
    await expect(page.getByText("On this page").last()).toBeVisible();
    await page.getByRole("link", { name: "9. Your rights" }).last().click();
    await expect(page).toHaveURL(/#s-9$|#rights$/);
  } else {
    // Phone: the contents fold into a row that opens on tap, and the text still fits the screen.
    await page.getByText("On this page").first().click();
    await expect(page.getByRole("link", { name: "9. Your rights" }).first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
