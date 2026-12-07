import { Suspense } from "react";
import type { Metadata } from "next";
import { MyLearning } from "@/components/learn/my-learning";
import { MyReportCard } from "@/components/report/my-report-card";
import { env } from "@/lib/env";
import { requireUser } from "@/modules/auth/service";
import { getCourseSummary, type CourseSummary } from "@/modules/catalog/service";
import { ownedCourseSlugs } from "@/modules/commerce/service";

export const metadata: Metadata = {
  title: "My Learning",
};

// The bot-check site key for the checkout's OTP step (public; the test key outside production, as on /login).
const SITE_KEY = env.TURNSTILE_SITE_KEY ?? "1x00000000000000000000BB";

// Session and database reads are request-time work: their own Suspense boundaries (Cache Components).
const report = (
  <Suspense fallback={null}>
    <MyReportCard />
  </Suspense>
);

async function MyLearningWithCourses() {
  const session = await requireUser("/my-self");
  const ownedSlugs = await ownedCourseSlugs(session.userId);
  // Owned real courses (database rows) as plain summaries; a sample slug answers with kind "sample" and is left out.
  const summaries = await Promise.all(ownedSlugs.map((slug) => getCourseSummary(slug)));
  const realCourses = summaries.filter((c): c is CourseSummary => c?.kind === "real");
  return <MyLearning ownedSlugs={ownedSlugs} realCourses={realCourses} report={report} siteKey={SITE_KEY} />;
}

// The fallback has no report card: putting `report` in both the fallback and the content rendered (and queried) the
// card twice, and streamed two copies of it into the HTML.
export default function MyLearningPage() {
  return (
    <Suspense fallback={<MyLearning ownedSlugs={null} siteKey={SITE_KEY} />}>
      <MyLearningWithCourses />
    </Suspense>
  );
}
