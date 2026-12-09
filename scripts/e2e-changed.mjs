// Local e2e run for a push: every spec touched by your changes (all tests in it) plus the `@smoke` tests of the
// other specs. Used by the pre-push hook and `npm run test:e2e:changed`. Desktop viewport only; the full suite
// (both viewports) is `npm run test:e2e` and runs nightly in CI.
//
// "Touched" = the spec file itself changed, or a source file changed that the table below maps to that spec.
// A source file that is not in the table adds nothing: you still get the smoke tests.
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const SPEC_DIR = "tests/e2e";
// Same list as LEARNER_SPEC in playwright.config.ts: these seed shared courses, so they run after the others.
const LEARNER_SPECS = new Set([
  "learner-lesson-details.spec.ts",
  "admin-courses.spec.ts",
  "admin-workbench.spec.ts",
  "resume-my-learning.spec.ts",
]);

// First column: a changed path. Second: the specs that exercise it. Keep in step with the module layout.
const MAP = [
  [
    /^src\/(modules\/auth\/|proxy\.ts)/,
    ["auth.spec.ts", "admin-login.spec.ts", "admin-course-access.spec.ts", "help-profile.spec.ts"],
  ],
  [/^src\/(modules\/chat\/|app\/\(quiz\)\/)/, ["chat.spec.ts", "guest-flow.spec.ts", "report.spec.ts"]],
  [/^src\/modules\/commerce\//, ["checkout.spec.ts"]],
  [
    /^src\/(modules\/catalog\/|integrations\/video\/|app\/\(learner\)\/)/,
    [
      "video-admin.spec.ts",
      "learner-lesson-details.spec.ts",
      "admin-courses.spec.ts",
      "admin-workbench.spec.ts",
      "resume-my-learning.spec.ts",
    ],
  ],
  [/^src\/components\/admin\//, ["admin-courses.spec.ts", "admin-workbench.spec.ts", "admin-course-access.spec.ts"]],
  [/^src\/components\/learn\//, ["learner-lesson-details.spec.ts", "resume-my-learning.spec.ts", "checkout.spec.ts"]],
  [
    /^src\/(modules\/content\/|components\/help\/|app\/\(admin\)\/admin\/help\/|app\/\(public\)\/help\/|app\/\(learner\)\/my-self\/profile\/)/,
    ["help-profile.spec.ts", "home.spec.ts"],
  ],
  [/^src\/modules\/leads\//, ["callbacks-admin.spec.ts", "report.spec.ts"]],
  [/^src\/app\/\(public\)\//, ["home.spec.ts", "mobile-menu.spec.ts", "checkout.spec.ts"]],
];

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

function baseRef() {
  for (const ref of ["origin/dev", "dev"]) {
    try {
      git("rev-parse", "--verify", "-q", ref);
      return ref;
    } catch {}
  }
  return null;
}

const base = baseRef();
const changedFiles = base
  ? // Everything since this branch left `dev`, committed or not.
    git("diff", "--name-only", git("merge-base", "HEAD", base))
      .split("\n")
      .filter(Boolean)
  : [];

const allSpecs = readdirSync(SPEC_DIR).filter((f) => f.endsWith(".spec.ts"));
const touched = new Set();
for (const file of changedFiles) {
  if (file.startsWith(`${SPEC_DIR}/`) && file.endsWith(".spec.ts")) touched.add(file.slice(SPEC_DIR.length + 1));
  for (const [pattern, specs] of MAP) if (pattern.test(file)) specs.forEach((s) => touched.add(s));
}
// Shared test helpers or the Playwright config can break any spec: run them all (desktop, smoke tests only).
const everything = changedFiles.some((f) => f.startsWith("tests/support/") || f === "playwright.config.ts");
const touchedSpecs = allSpecs.filter((s) => touched.has(s));
const smokeSpecs = allSpecs.filter(
  (s) => !touched.has(s) && readFileSync(`${SPEC_DIR}/${s}`, "utf8").includes("@smoke"),
);

console.log(
  base ? `Changes since ${base}: ${changedFiles.length} file(s).` : "No dev branch found: running smoke tests only.",
);
if (everything) console.log("Test helpers or Playwright config changed: smoke tests of every spec.");
console.log(`Full specs: ${touchedSpecs.join(", ") || "none"}`);
console.log(`Smoke tests of: ${smokeSpecs.join(", ") || "none"}\n`);

// (project, specs, extra args). The learner project goes second so it never overlaps the admin specs.
const runs = [];
for (const [project, isLearner] of [
  ["desktop", false],
  ["learner-desktop", true],
]) {
  const pick = (list) => list.filter((s) => LEARNER_SPECS.has(s) === isLearner).map((s) => `${SPEC_DIR}/${s}`);
  const full = pick(touchedSpecs);
  const smoke = pick(smokeSpecs);
  if (full.length) runs.push([project, full, []]);
  if (smoke.length) runs.push([project, smoke, ["--grep", "@smoke"]]);
}

let failed = false;
for (const [project, files, extra] of runs) {
  const res = spawnSync("npx", ["playwright", "test", "--project", project, "--no-deps", ...extra, ...files], {
    stdio: "inherit",
  });
  if (res.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
