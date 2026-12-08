import { defineConfig, devices } from "@playwright/test";
import { E2E_ADMIN_PHONES } from "./tests/support/e2e";
import { assertTestDbUrl, loadDotEnv } from "./tests/support/test-db";

loadDotEnv();

const ci = !!process.env.CI;

// The browser tests run their own server on port 3100 against the test database `self_test`, so they never touch
// your dev data and can run next to `npm run dev` (port 3000). CI does the same with a Postgres service
// (.github/workflows/ci.yml). It is a dev server, not `next start`: production refuses the fake SMS adapter, and
// almost every test logs in with a code from it.
const port = 3100;
// Specs that seed or publish courses the other specs also look at: they run in their own projects, after the others.
const LEARNER_SPEC = [
  "**/learner-lesson-details.spec.ts",
  "**/admin-courses.spec.ts",
  "**/admin-workbench.spec.ts",
  "**/resume-my-learning.spec.ts",
];
const testDbUrl = assertTestDbUrl(process.env.TEST_DATABASE_URL);

export default defineConfig({
  testDir: "./tests/e2e",
  // Prepares the test database, then opens each page once so tests do not wait for a first compile.
  globalSetup: "./tests/support/e2e-global-setup.ts",
  fullyParallel: true,
  // One dev server compiles pages on demand; more than two browsers at once make it slow enough to time tests out.
  workers: 2,
  // A CI runner is slower than a laptop and the dev server compiles a page or server action the first time it is used,
  // so a login (or any first step) can take longer than Playwright's defaults of 30 s per test and 5 s per check.
  timeout: ci ? 90_000 : 30_000,
  expect: { timeout: ci ? 15_000 : 5_000 },
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // The JSON file feeds scripts/e2e-slowest.mjs (slowest and retried tests), so we can see where the time goes.
  reporter: [
    ...(ci ? ([["github"], ["html", { open: "never" }]] as const) : ([["list"]] as const)),
    ["json", { outputFile: "e2e-results/results.json" }] as const,
  ],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
    // The app honors "reduce motion" (no typing delay, no transitions), which makes a quiz about 15% faster. Tests that
    // care about the animated version opt back in with `test.use({ reducedMotion: "no-preference" })`.
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "mobile",
      testIgnore: LEARNER_SPEC,
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true },
    },
    { name: "desktop", testIgnore: LEARNER_SPEC, use: { ...devices["Desktop Chrome"] } },
    // The learner-page spec seeds published lessons into a real course that the admin specs also use, so it runs only
    // after both projects above have finished (never at the same time as them).
    {
      name: "learner-desktop",
      testMatch: LEARNER_SPEC,
      dependencies: ["mobile", "desktop"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "learner-mobile",
      testMatch: LEARNER_SPEC,
      dependencies: ["learner-desktop"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: `npx next dev -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !ci,
    timeout: 180_000,
    // Own build folder: Next 16 allows one dev server per folder, so this can run next to `npm run dev`.
    // The e2e admin numbers become admins at login; they exist only on this test server.
    env: {
      DATABASE_URL: testDbUrl,
      APP_URL: `http://localhost:${port}`,
      NEXT_DIST_DIR: ".next-test",
      ADMIN_PHONES: E2E_ADMIN_PHONES.join(","),
      // Never the real video storage: `next dev` also reads .env, which may name a real bucket and key.
      VIDEO_PROVIDER: "fake",
      STORAGE_PROVIDER: "fake",
      // The fake payments adapter even when .env switches the app to Razorpay: e2e never opens the real gateway.
      PAYMENTS_PROVIDER: "fake",
      // Never the real analytics project either (D111, D112): test runs would fill its funnels with fake learners.
      ANALYTICS_PROVIDER: "fake",
      // D107 locked codes need the HMAC key: a test key unless the shell sets one (a dev .env may not have it yet).
      PHONE_MATCH_KEY: process.env.PHONE_MATCH_KEY ?? "e2e-test-only-phone-match-key-0123456789",
    },
  },
});
