# Spec: Course suggestions in the report (tags + admin priority)

- **Status:** BUILT 2026-12-09 (uncommitted, not hand-tested). Decision D114.
- **Related:** Odoo #4665 (mapping scores to courses, blocks E5-S3), [add-course.md](add-course.md), [report.md](report.md), D67, D86.
- **Replaces:** the "popularity" tie-break (`learners`) and the "optional tags" rule in add-course.md.

## Goal
The report suggests courses from the learner's interest scores. The rule must be simple enough to explain to the client in one picture, and must not depend on data we do not have (learner counts do not exist for real courses; Phase 1 shows no learner counts).

## The rule (one picture)
1. **Learner side (unchanged).** Quiz → 6 interest scores → top 3 letters (the Holland code), or **flat** (no clear lead, no code). See `scoring.ts` `scoreRiasec`.
2. **Course side.** Each course has 1 to 3 interest **tags** (required to publish) and a **priority** number (lower = shown first).
3. **Points (changed 2026-12-15).** A course scores, for each of its tags found in the learner's code: learner rank points (3 if 1st interest, 2 if 2nd, 1 if 3rd) **times** the tag's weight on the course (3 if it is the admin's 1st tag, 2 if 2nd, 1 if 3rd). Scores add up. 0 = not suggested. Reason: with rank points only, two courses that both carry the learner's top interest tied, and priority/newest decided, ignoring which course is built around that interest.
4. **Order.** Most points first. Same points: lower priority number first. Still tied: newer `published_at` first, then slug (so the order never changes between page loads).
5. **Limit.** Top 3 shown in the report.
6. **Fallback.** Flat profile, or nothing scored: the first 3 courses by priority (then newer, then slug). The report keeps its existing "broad interests" note (`coursesAreFallback`).

Priority only breaks ties. It never beats a better match.

## Changes

### Data
- `courses.priority` integer NOT NULL, default 50, range 1 to 50. New migration (`0022`); never edit a committed one. Existing real courses get 50.
- **Sample courses (code, `courses.ts`)** get no field: their priority is 1000 + their position (internal, outside the admin range) in the list, so real courses always come before samples on ties and in the fallback. Samples keep their tags. `learners` is no longer used by suggestions (it stays for the old sample cards).

### Rules (`course-rules.ts`, `suggestions.ts`)
- `MIN_PRIORITY = 1`, `MAX_PRIORITY = 50`, `DEFAULT_PRIORITY = 50`; zod/rule check: whole number in range (code `bad_priority`).
- Publish gate: besides one published lesson (`no_lessons`), the course needs at least one tag (`no_interest_tags`). Draft courses may have none.
- A course that is **already published** with no tags is not changed or hidden by the migration. The course admin page shows a "No interests set" warning on it, and saving its details does not force a tag. Unpublishing and republishing does.
- `rankCourses`: `RankableCourse.learners` becomes `priority` and `publishedAt` (a number for samples). Ties and fallback use them as above. Pure and unit-tested, as today.

### Admin screens
- **Add course dialog and Edit details dialog:** a **Priority** number field (helper: "1 is shown first. Only decides between courses that match a learner equally. Leave 50 if unsure (shown last).").
- **Interest chips**, rewritten helper text: "Pick 1 to 3 interests this course suits. A learner whose top interests match sees this course in their career report; their strongest interest counts most. A course with no interest is never suggested. Required to publish."
- Live line under the chips: "Best match for learners whose top interest is <1st tick>. Also suggested, lower down, to learners with <others> in their top three." Plus a "How is this chosen?" box (details) with the rule and one worked example (13 vs 9). The number badges mean the **order you picked**, not points: say that in the helper ("tick the best-fit interest first: it counts most for the course").
- Publish button: shows the `no_interest_tags` message in plain words (add to `course-errors.ts`).
- The course admin page shows the warning above (the list is unchanged).

## Edge cases
| Case | Behaviour |
|---|---|
| Flat profile | Fallback by priority; `coursesAreFallback = true` |
| Learner's code matches no course | Same fallback |
| Two courses, same points and priority | Newer `published_at`, then slug |
| Fewer than 3 courses exist | Show what exists |
| Admin sets priority 0, 51 or a decimal | Refused (`bad_priority`) |
| A draft course | Never suggested (unchanged) |
| Max score | 3 tags can reach 14 (3x3 + 2x2 + 1x1). Accepted: more tags = more reach. Revisit if the client objects. |

## Tests
- **Unit (`suggestions.test.ts`):** priority breaks an equal-points tie; priority never beats more points; fallback follows priority; newer-then-slug final tie; samples after real courses on ties; no use of `learners`.
- **Unit (`course-rules`):** priority range and whole-number checks; publish gate needs a tag.
- **Integration (`course-admin.int.test.ts`):** publishing a tagless course is refused; priority saved and read back; a published untagged course is still listed in admin and never suggested.
- **E2E (`admin-courses.spec.ts`):** the new field and helper text at 375px and desktop; publish blocked without a tag.

## Open for the client
Real course tags; whether 3/2/1 and "top 3 shown" are right; what the flat-profile fallback should show. Until answered, these defaults stand.
