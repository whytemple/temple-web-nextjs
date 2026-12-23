// Helpers for the Playwright tests. They talk to the TEST database only (assertTestDbUrl refuses anything else).
import { execFileSync } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { CURRENT_QUESTION_SET } from "../../src/modules/chat/question-set";
import { toResultRow } from "../../src/modules/chat/result";
import { scoreAttempt } from "../../src/modules/chat/scoring";
import { variantFor } from "../../src/modules/chat/variants";
import { assertTestDbUrl } from "./test-db";

/**
 * Numbers that become admins on the e2e server. Each Playwright project and each `--repeat-each` round gets its own,
 * because a number can only ask for a code every 30 seconds and five times a day. Eight slots per project: 0 and 1
 * are auth and callbacks, 2 video-admin, 3 admin-courses, 4 admin-workbench, 5 admin-course-access, 6 checkout.
 * A retry of a failed test gets a second set of 16 (so it never waits out the 30 second wait of its first try):
 * numbers 0-15 are the first try, 16-31 the first retry. "mobile" and "learner-mobile" share a set (they never run at
 * the same time), and so do "desktop" and "learner-desktop".
 */
const ADMIN_SLOTS_PER_PROJECT = 8;
const ADMIN_PHONES_PER_TRY = ADMIN_SLOTS_PER_PROJECT * 2;
export const E2E_ADMIN_PHONES = Array.from({ length: ADMIN_PHONES_PER_TRY * 2 }, (_, i) => String(9000000001 + i));

export function e2eAdminPhone(projectName: string, repeatEachIndex: number, retry = 0): string {
  const projectIndex = projectName === "mobile" || projectName === "learner-mobile" ? 0 : 1;
  const phone =
    E2E_ADMIN_PHONES[
      Math.min(retry, 1) * ADMIN_PHONES_PER_TRY + projectIndex * ADMIN_SLOTS_PER_PROJECT + repeatEachIndex
    ];
  if (!phone) throw new Error("too many --repeat-each rounds or slots; add more numbers to E2E_ADMIN_PHONES");
  return phone;
}

let pool: Pool | undefined;
function db(): Pool {
  pool ??= new Pool({
    connectionString: assertTestDbUrl(process.env.TEST_DATABASE_URL),
    max: 2,
    idleTimeoutMillis: 1000,
  });
  return pool;
}

/**
 * Gives a lesson a video history without uploading (the test browser cannot decode an MP4 to read its length): one
 * expired upload (file erased), one previous (restorable) and one live. Looks the lesson up by its exact title.
 */
export async function seedVideoHistory(lessonTitle: string): Promise<void> {
  const { rows } = await db().query<{ id: string }>(`select id from lessons where title = $1 and deleted_at is null`, [
    lessonTitle,
  ]);
  const lessonId = rows[0]?.id;
  if (!lessonId) throw new Error(`no lesson titled ${lessonTitle}`);
  const day = 24 * 60 * 60 * 1000;
  const insert = async (ageDays: number, durationSec: number, replacedAgoDays: number | null, purged: boolean) => {
    const at = new Date(Date.now() - ageDays * day);
    const { rows: made } = await db().query<{ id: string }>(
      `insert into videos (lesson_id, provider, provider_ref, state, declared_size_bytes, size_bytes, duration_sec, fast_start, replaced_at, purged_at, created_at, ready_at)
       values ($1, 'fake', $2, 'ready', 5000000, 5000000, $3, true, $4, $5, $6, $6) returning id`,
      [
        lessonId,
        `e2e/${lessonId}/${ageDays}`,
        durationSec,
        replacedAgoDays === null ? null : new Date(Date.now() - replacedAgoDays * day),
        purged ? at : null,
        at,
      ],
    );
    return made[0]!.id;
  };
  await insert(3, 100, 2, true);
  await insert(2, 200, 1, false);
  const live = await insert(1, 300, null, false);
  await db().query(`update lessons set current_video_id = $1 where id = $2`, [live, lessonId]);
}

/**
 * Four published lessons for the learner-page test, each with a ready video and one ready file, in this order: free
 * preview, free preview, paid, free preview (last). Titles carry a fixed prefix so `removeLearnerSeed` can clean up exactly these rows.
 */
export const LEARNER_SEED_PREFIX = "E2E learner ";
export async function seedLearnerLessons(courseSlug: string): Promise<void> {
  await removeLearnerSeed(courseSlug);
  const lessonSpecs = [
    {
      title: `${LEARNER_SEED_PREFIX}free`,
      preview: true,
      description: "Line one of the free lesson.\nLine two of the free lesson, long enough.",
      skills: ["Active listening", "Eye contact"],
      file: "Free checklist",
    },
    {
      title: `${LEARNER_SEED_PREFIX}free two`,
      preview: true,
      description: "The second free lesson, long enough to read.",
      skills: ["Eye contact"],
      file: "Second checklist",
    },
    {
      title: `${LEARNER_SEED_PREFIX}paid`,
      preview: false,
      description: "The paid lesson text, long enough to read.",
      skills: ["Negotiation"],
      file: "Paid workbook",
    },
    {
      title: `${LEARNER_SEED_PREFIX}last`,
      preview: true,
      description: "The last lesson of the course, long enough.",
      skills: ["Follow-up"],
      file: "Last notes",
    },
  ];
  for (const [i, spec] of lessonSpecs.entries()) {
    const { rows } = await db().query<{ id: string }>(
      `insert into lessons (course_slug, title, position, is_preview, description, skills, published_at)
       values ($1, $2, $3, $4, $5, $6, now()) returning id`,
      [courseSlug, spec.title, 9000 + i, spec.preview, spec.description, spec.skills],
    );
    const lessonId = rows[0]!.id;
    const { rows: video } = await db().query<{ id: string }>(
      `insert into videos (lesson_id, provider, provider_ref, state, declared_size_bytes, size_bytes, duration_sec, fast_start, ready_at)
       values ($1, 'fake', $2, 'ready', 5000000, 5000000, 120, true, now()) returning id`,
      [lessonId, `e2e/${lessonId}/learner`],
    );
    await db().query(`update lessons set current_video_id = $1 where id = $2`, [video[0]!.id, lessonId]);
    await db().query(
      `insert into lesson_resources (lesson_id, title, file_name, content_type, declared_size_bytes, size_bytes, storage_key, state, position, ready_at)
       values ($1, $2, 'notes.pdf', 'application/pdf', 2048, 2048, $3, 'ready', 0, now())`,
      [lessonId, spec.file, `resources/e2e-${lessonId}/notes.pdf`],
    );
  }
}

/**
 * A real course (database row) for the learner-page tests, with the given state, an optional interest list and no
 * lessons. `removeRealCourse` deletes it with its lessons. Slugs start with "e2e-" so nothing else is touched.
 */
export async function seedRealCourse(slug: string, title: string, state: "draft" | "published"): Promise<void> {
  if (!slug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await removeRealCourse(slug);
  await db().query(
    `insert into courses (slug, title, tagline, category, level, price, list_price, instructor_name, state, published_at)
     values ($1, $2, 'A course made by the browser tests.', 'Communication', 'Beginner', 499, 999, 'Test Teacher', $3::course_state, case when $3::course_state = 'published' then now() else null end)`,
    [slug, title, state],
  );
}

export async function removeRealCourse(slug: string): Promise<void> {
  if (!slug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await db().query(`delete from entitlements where course_slug = $1`, [slug]);
  await db().query(`delete from lessons where course_slug = $1`, [slug]);
  await db().query(`delete from course_content where course_slug = $1`, [slug]);
  await db().query(`delete from courses where slug = $1`, [slug]);
}

/** Gives the learner with this national number (as the e2e login made them) access to an e2e course. */
export async function grantAccessByPhone(nationalNumber: string, slug: string): Promise<void> {
  if (!slug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  const { rows } = await db().query<{ id: string }>(`select id from auth_user where "phoneNumber" = $1`, [
    `+91${nationalNumber}`,
  ]);
  const userId = rows[0]?.id;
  if (!userId) throw new Error(`no user with phone ${nationalNumber}`);
  await db().query(
    `insert into entitlements (user_id, course_slug, source, granted_by) values ($1, $2, 'manual', $1) on conflict do nothing`,
    [userId, slug],
  );
}

/** The slugs this learner (by national number) can open right now, read straight from the database. */
export async function activeAccessByPhone(nationalNumber: string): Promise<string[]> {
  const { rows } = await db().query<{ course_slug: string }>(
    `select e.course_slug from entitlements e join auth_user u on u.id = e.user_id
     where u."phoneNumber" = $1 and e.revoked_at is null order by e.course_slug`,
    [`+91${nationalNumber}`],
  );
  return rows.map((r) => r.course_slug);
}

/** Removes every access row (active or revoked) of a learner an e2e test made, so nothing is left behind. */
/** The id of a seeded learner lesson ("E2E learner <suffix>") of a course. */
export async function seededLessonId(courseSlug: string, suffix: string): Promise<string> {
  const { rows } = await db().query<{ id: string }>(`select id from lessons where course_slug = $1 and title = $2`, [
    courseSlug,
    `${LEARNER_SEED_PREFIX}${suffix}`,
  ]);
  if (!rows[0]) throw new Error(`no seeded lesson "${suffix}" in ${courseSlug}`);
  return rows[0].id;
}

/**
 * Writes a learner's progress row for a seeded lesson, as the player would: `msAgo` says how long ago it was touched
 * (resume opens the lesson touched last), `completed` marks it finished.
 */
export async function touchLessonByPhone(
  nationalNumber: string,
  courseSlug: string,
  suffix: string,
  opts: { msAgo: number; completed?: boolean },
): Promise<void> {
  const lessonId = await seededLessonId(courseSlug, suffix);
  const at = new Date(Date.now() - opts.msAgo);
  await db().query(
    `insert into lesson_progress (user_id, lesson_id, position_sec, completed_at, updated_at)
     select id, $2, 30, $3, $4 from auth_user where "phoneNumber" = $1
     on conflict (user_id, lesson_id) do update set completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
    [`+91${nationalNumber}`, lessonId, opts.completed ? at : null, at],
  );
}

/** Moves a real e2e course between draft and published (an admin's Publish / Unpublish). */
export async function setRealCourseState(slug: string, state: "draft" | "published"): Promise<void> {
  if (!slug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await db().query(
    `update courses set state = $2::course_state, published_at = case when $2::course_state = 'published' then now() else null end where slug = $1`,
    [slug, state],
  );
}

/** Like `grantAccessByPhone`, but as a PURCHASE (what a paid order leaves): the admin's Revoke then warns about the refund. */
export async function grantPurchaseAccessByPhone(nationalNumber: string, slug: string): Promise<void> {
  if (!slug.startsWith("e2e-") && slug !== "ux-design-essentials") throw new Error("e2e course slugs start with e2e-");
  const { rows } = await db().query<{ id: string }>(`select id from auth_user where "phoneNumber" = $1`, [
    `+91${nationalNumber}`,
  ]);
  const userId = rows[0]?.id;
  if (!userId) throw new Error(`no user with phone ${nationalNumber}`);
  // A purchase always has its paid order (a database check says so).
  const { rows: order } = await db().query<{ id: string }>(
    `insert into orders (user_id, product_kind, product_slug, product_title, course_slugs, price_paise, amount_paise, provider, status)
     values ($1, 'course', $2, 'E2E seeded purchase', array[$2]::text[], 49900, 49900, 'fake', 'paid') returning id`,
    [userId, slug],
  );
  await db().query(
    `insert into entitlements (user_id, course_slug, source, order_id) values ($1, $2, 'purchase', $3)`,
    [userId, slug, order[0]!.id],
  );
}

export async function removeAccessByPhone(nationalNumber: string): Promise<void> {
  await db().query(`delete from entitlements where user_id in (select id from auth_user where "phoneNumber" = $1)`, [
    `+91${nationalNumber}`,
  ]); // Seeded purchases leave an order behind: orders restrict deleting their user.
  await db().query(`delete from orders where user_id in (select id from auth_user where "phoneNumber" = $1)`, [
    `+91${nationalNumber}`,
  ]);
}

/** Puts one seeded lesson in Trash (as the admin's Remove does), e.g. while a learner has the page open. */
export async function trashLearnerLesson(courseSlug: string, suffix: string): Promise<void> {
  await db().query(`update lessons set deleted_at = now() where course_slug = $1 and title = $2`, [
    courseSlug,
    `${LEARNER_SEED_PREFIX}${suffix}`,
  ]);
}

/** Removes the lessons made by `seedLearnerLessons` (videos, files and progress go with them). */
export async function removeLearnerSeed(courseSlug: string): Promise<void> {
  await db().query(`delete from lessons where course_slug = $1 and title like $2`, [
    courseSlug,
    `${LEARNER_SEED_PREFIX}%`,
  ]);
}

/** A valid, random Indian mobile number (10 digits, first digit 6-9) that no other test is using. */
export function newLearnerPhone(): string {
  return `9${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
}

/** The 6-digit code the server just "sent". The fake SMS only logs it; Better Auth keeps it in `auth_verification`. */
export async function latestOtp(nationalNumber: string): Promise<string> {
  const identifier = `phone-number-otp-+91${nationalNumber}`; // Better Auth 1.7.16+ key
  for (let attempt = 0; attempt < 25; attempt++) {
    const { rows } = await db().query<{ value: string }>(
      `select value from auth_verification where identifier = $1 order by "createdAt" desc limit 1`,
      [identifier],
    );
    const code = rows[0]?.value.split(":")[0];
    if (code && /^\d{6}$/.test(code)) return code;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`no OTP found for ${identifier}`);
}

/**
 * Start of every run: forget what earlier runs left behind so it cannot block this run. The per-IP and per-number
 * counters go, and the fixed admin numbers' unfinished quizzes are closed (learners get a fresh number each test, but
 * the admins are the same every run: a run stopped mid-quiz would otherwise greet every later run with "Welcome back"
 * instead of the first question). Closed, not deleted: the same as a learner tapping "Start again".
 */
export async function resetBetweenRuns(): Promise<void> {
  await db().query("truncate auth_rate_limit, auth_otp_throttle");
  await db().query(
    `update chat_attempts set status = 'abandoned'
     where status = 'in_progress' and user_id in (select id from auth_user where "phoneNumber" = any($1))`,
    [E2E_ADMIN_PHONES.map((phone) => `+91${phone}`)],
  );
  await pool?.end();
  pool = undefined;
}

export type LeadRow = {
  status: string;
  contact_role: string;
  preferred_time: string | null;
  consent_version: string;
  alerted_at: Date | null;
};

/** The callback requests saved for a learner's number (national format, as typed at login). */
export async function leadsFor(nationalNumber: string): Promise<LeadRow[]> {
  const { rows } = await db().query<LeadRow>(
    `select status, contact_role, preferred_time, consent_version, alerted_at from leads where phone = $1`,
    [`+91${nationalNumber}`],
  );
  return rows;
}

/**
 * Pretends the learner's last answer was `minutes` ago, so a reload looks like a return after a break (E4-S12). The
 * server measures the break from the saved time, so this is the same as really waiting.
 */
export async function awayFromChat(nationalNumber: string, minutes: number): Promise<void> {
  await db().query(
    `update chat_attempts set last_answer_at = now() - make_interval(mins => $2)
     where status = 'in_progress' and user_id = (select id from auth_user where "phoneNumber" = $1)`,
    [`+91${nationalNumber}`, minutes],
  );
}

/**
 * An institution offer (D105) with `count` fresh codes, made straight in the test database (the admin screens have their
 * own spec). Runs from yesterday to next week, India time does not matter at that range. Returns the codes as printed.
 */
export async function createOfferCodes(opts: {
  kind: "percent" | "fixed" | "free";
  value: number;
  products: string[] | null;
  count: number;
}): Promise<string[]> {
  const prefix = `E2E${randomInt(0, 1000)}`.slice(0, 6);
  const { rows } = await db().query<{ id: string }>(
    `insert into offers (institution_name, discount_kind, discount_value, product_refs, starts_at, ends_at, code_prefix)
     values ($1, $2, $3, $4, now() - interval '1 day', now() + interval '7 days', $5) returning id`,
    [`E2E Institution ${prefix}`, opts.kind, opts.value, opts.products, prefix],
  );
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const codes = Array.from(
    { length: opts.count },
    () => prefix + Array.from({ length: 6 }, () => alphabet[randomInt(0, alphabet.length)]).join(""),
  );
  for (const code of codes) {
    await db().query(`insert into offer_codes (offer_id, code) values ($1, $2)`, [rows[0]!.id, code]);
  }
  return codes.map((code) => `${prefix}-${code.slice(prefix.length)}`);
}

/**
 * Removes the offer bar (D108). It is one row for the whole site, so the spec that sets it removes it again: a failed
 * run must never leave a live bar (and its checkout suggestion) on every page of later tests.
 */
export async function resetOfferBar(): Promise<void> {
  await db().query("delete from offer_bar");
}

/**
 * Removes every FAQ item and the contact row (E11-S4). Both are shared by the whole site, so the spec that edits them
 * clears them before and after: a failed run must never leave odd questions on the home page of later tests.
 */
export async function resetHelpContent(): Promise<void> {
  await db().query("delete from faq_items");
  await db().query("delete from support_contact");
}

/** The learner's saved profile name and contact email, read straight from the database (E11-S3). */
export async function profileOf(nationalNumber: string): Promise<{ name: string; contactEmail: string | null }> {
  const { rows } = await db().query(
    `select name, "contactEmail" as "contactEmail" from auth_user where "phoneNumber" = $1`,
    [`+91${nationalNumber}`],
  );
  return rows[0];
}

/**
 * Pretends the helpline-stop cooldown has run out (this learner's stops are moved back an hour; other learners', such as
 * the same test in the other project running at the same time, are left alone), so "Start again" can be tested
 * without waiting. The server measures the cooldown from the saved time, so this is the same as really waiting.
 */
export async function endStopCooldown(nationalNumber: string): Promise<void> {
  await db().query(
    `update chat_attempts set stopped_at = now() - interval '1 hour'
     where stopped_at is not null and user_id = (select id from auth_user where "phoneNumber" = $1)`,
    [`+91${nationalNumber}`],
  );
}

/**
 * Makes an email + password admin the way the team does: by running `npm run admin:create`, against the TEST database.
 * Returns the address (random, so tests never collide) and the password the script printed.
 */
export function createEmailAdmin(): { email: string; password: string } {
  const email = `e2e-admin-${randomInt(0, 1_000_000_000)}@example.com`;
  // Node with the tsx loader rather than `npx tsx`: Windows cannot spawn `npx` without a shell.
  const args = ["--import", "tsx", "--env-file-if-exists=.env", "scripts/create-admin.ts", email];
  const output = execFileSync(process.execPath, args, {
    env: { ...process.env, DATABASE_URL: assertTestDbUrl(process.env.TEST_DATABASE_URL) },
    encoding: "utf8",
  });
  const password = /Password \(shown once\): (\S+)/.exec(output)?.[1];
  if (!password) throw new Error("create-admin printed no password");
  return { email, password };
}

/**
 * Lessons for the admin workbench test, in this order: two that still need a description and skills (made before those
 * became required: empty description, no skills, no video), then a complete one with a ready video. Also one lesson in
 * Trash that is erased in 1 day, with one ready video and no files. The course must be a seeded e2e course.
 */
export async function seedWorkbenchLessons(courseSlug: string): Promise<void> {
  if (!courseSlug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await db().query(`delete from lessons where course_slug = $1`, [courseSlug]);
  const insert = async (
    title: string,
    position: number,
    opts: { described?: boolean; deletedDaysAgo?: number } = {},
  ) => {
    const { rows } = await db().query<{ id: string }>(
      `insert into lessons (course_slug, title, position, description, skills, deleted_at)
       values ($1, $2, $3, $4, $5::text[], $6) returning id`,
      [
        courseSlug,
        title,
        position,
        opts.described ? "A complete lesson used by the workbench test." : "",
        opts.described ? ["Testing"] : [],
        opts.deletedDaysAgo === undefined ? null : new Date(Date.now() - opts.deletedDaysAgo * 86_400_000),
      ],
    );
    return rows[0]!.id;
  };
  const withVideo = async (lessonId: string) => {
    const { rows } = await db().query<{ id: string }>(
      `insert into videos (lesson_id, provider, provider_ref, state, declared_size_bytes, size_bytes, duration_sec, fast_start, ready_at)
       values ($1, 'fake', $2, 'ready', 5000000, 5000000, 300, true, now()) returning id`,
      [lessonId, `e2e/${lessonId}/live`],
    );
    await db().query(`update lessons set current_video_id = $1 where id = $2`, [rows[0]!.id, lessonId]);
  };
  await insert("WB needs one", 1);
  await insert("WB needs two", 2);
  await withVideo(await insert("WB complete", 3, { described: true }));
  await withVideo(await insert("WB trashed soon", 4, { described: true, deletedDaysAgo: 29 }));
}

/** Makes the course live with exactly ONE live lesson ("WB complete" from `seedWorkbenchLessons`). */
export async function makeCourseLiveWithOneLesson(courseSlug: string): Promise<void> {
  if (!courseSlug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await db().query(`update lessons set published_at = now() where course_slug = $1 and title = 'WB complete'`, [
    courseSlug,
  ]);
  await db().query(`update courses set state = 'published', published_at = now() where slug = $1`, [courseSlug]);
}

/** A lesson added behind the page's back, as another admin would (the test page does not know about it yet). */
export async function seedExtraLesson(courseSlug: string, title: string): Promise<void> {
  if (!courseSlug.startsWith("e2e-")) throw new Error("e2e course slugs start with e2e-");
  await db().query(
    `insert into lessons (course_slug, title, position) values ($1, $2, (select coalesce(max(position), 0) + 1 from lessons where course_slug = $1))`,
    [courseSlug, title],
  );
}

/**
 * Gives a logged-in learner a finished quiz without clicking through 26 answers (about 25 seconds): the same rows the
 * app writes when the last answer is saved. Answers are chosen like the browser helpers do (the age is the second
 * basics question, every scored answer is `varied`), the result comes from the app's own pure scoring, and an open
 * attempt (made by logging in and answering the status question) is finished instead of a second one being added.
 * Use it in tests that need "a learner who has a report"; keep the click-through in the tests about the quiz itself.
 */
export async function seedCompletedAttempt(nationalNumber: string, ageIndex = 0): Promise<void> {
  const set = CURRENT_QUESTION_SET;
  const client = await db().connect();
  try {
    await client.query("begin");
    const user = await client.query<{ id: string }>(`select id from auth_user where "phoneNumber" = $1`, [
      `+91${nationalNumber}`,
    ]);
    const userId = user.rows[0]?.id;
    if (!userId) throw new Error(`seedCompletedAttempt: +91${nationalNumber} has not logged in yet`);
    // The name the learner would have typed: the report and the callback form need a profile name.
    await client.query(`update auth_user set name = 'Asha' where id = $1 and name = ''`, [userId]);

    const open = await client.query<{ id: string }>(
      `select id from chat_attempts where user_id = $1 and status = 'in_progress'`,
      [userId],
    );
    const attemptId = open.rows[0]?.id ?? randomUUID();
    if (!open.rows[0]) {
      await client.query(
        `insert into chat_attempts (id, user_id, set_version, status) values ($1, $2, $3, 'in_progress')`,
        [attemptId, userId, set.version],
      );
    }

    const answers: Record<string, number> = {};
    set.items.forEach((item, i) => (answers[item.id] = (i % 5) + 1));
    const rows: { questionId: string; variantId: string | null; value: number }[] = [
      ...set.basics.map((basic, i) => ({ questionId: basic.id, variantId: null, value: i === 1 ? ageIndex : 0 })),
      ...set.items.map((item) => ({
        questionId: item.id,
        variantId: variantFor(attemptId, item).id,
        value: answers[item.id]!,
      })),
    ];
    for (const row of rows) {
      await client.query(
        `insert into chat_answers (attempt_id, question_id, variant_id, value) values ($1, $2, $3, $4)
         on conflict (attempt_id, question_id) do update set value = excluded.value, variant_id = excluded.variant_id`,
        [attemptId, row.questionId, row.variantId, row.value],
      );
    }

    const score = scoreAttempt(answers, set);
    if (score.status !== "ok")
      throw new Error(`seedCompletedAttempt: the chosen answers do not score (${score.status})`);
    const result = toResultRow(attemptId, set, score);
    // Finished a minute ago, not just now: a quiz scored under 5 seconds ago shows the "building your report" screen
    // and is sent on to the report (D118), so a test that opens /discover right away would never see the saved result.
    await client.query(
      `update chat_attempts set status = 'completed', last_answer_at = now(), completed_at = now() - interval '1 minute' where id = $1`,
      [attemptId],
    );
    await client.query(
      `insert into chat_results (attempt_id, set_version, report_version, scores, holland, holland_close, flat, stage_status)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        attemptId,
        result.setVersion,
        result.reportVersion,
        JSON.stringify(result.scores),
        result.holland,
        result.hollandClose,
        result.flat,
        JSON.stringify(result.stageStatus),
      ],
    );
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}
