import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseCatalog } from "@/components/learn/course-catalog";
import { env } from "@/lib/env";
import { getSession } from "@/modules/auth/service";
import { listCourses } from "@/modules/catalog/service";
import { visibleOwnedSlugs } from "@/modules/commerce/service";

// The bot-check site key for the checkout's OTP step (public; the test key outside production, as on /login).
const SITE_KEY = env.TURNSTILE_SITE_KEY ?? "1x00000000000000000000BB";

export const metadata: Metadata = {
  title: "Level 1 · Self-paced learning",
  description: "Career-focused, self-paced video courses with free previews.",
};

// The course list comes from the database (published real courses) plus the sample courses; the session and entitlements
// are request-time data too, so all of it sits inside Suspense (Cache Components). The fallback is a plain skeleton.
async function CatalogWithOwnership() {
  const [all, session] = await Promise.all([listCourses(), getSession()]);
  const owned = session ? await visibleOwnedSlugs(session.userId) : [];
  return <CourseCatalog all={all} ownedSlugs={owned} siteKey={SITE_KEY} />;
}

export default function LearnPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-7xl animate-pulse rounded-3xl bg-mist" aria-busy="true" />}>
      <CatalogWithOwnership />
    </Suspense>
  );
}
