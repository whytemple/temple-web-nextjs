// Pure: where a learner resumes a course (docs/specs/video-payment-closeout.md, T4b). No database, no Next.

export type ResumeProgress = { lessonId: string; completed: boolean; updatedAtMs: number };

/**
 * The lesson to open for a learner who owns the course. `lessonIds` are the lessons the learner may see, in order.
 * - Open the lesson touched LAST (newest `updatedAtMs`; on a tie, the later lesson).
 * - If that one is completed and a later lesson is not, open the next unfinished lesson after it.
 * - If everything after it is finished too, stay on it (it is the end of the course).
 * - No progress on any visible lesson: the first lesson. Rows for lessons that are not visible (trashed, unpublished)
 *   are ignored. A course with no lessons has nothing to resume (null).
 */
export function resumeLessonId(lessonIds: readonly string[], progress: readonly ResumeProgress[]): string | null {
  if (lessonIds.length === 0) return null;
  const position = new Map(lessonIds.map((id, i) => [id, i]));
  const mine = progress.filter((p) => position.has(p.lessonId));
  if (mine.length === 0) return lessonIds[0]!;
  const done = new Set(mine.filter((p) => p.completed).map((p) => p.lessonId));
  const last = mine.reduce((best, p) => {
    if (p.updatedAtMs !== best.updatedAtMs) return p.updatedAtMs > best.updatedAtMs ? p : best;
    return position.get(p.lessonId)! > position.get(best.lessonId)! ? p : best;
  });
  if (!last.completed) return last.lessonId;
  const next = lessonIds.slice(position.get(last.lessonId)! + 1).find((id) => !done.has(id));
  return next ?? last.lessonId;
}
