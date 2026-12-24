import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PassCheckout } from "@/components/pass/pass-checkout";
import { parsePlan, passName } from "@/config/pass";
import { passUiOn } from "@/config/pass-ui";
import { getSession } from "@/modules/auth/service";
import { getCourseSummary } from "@/modules/catalog/service";

export const metadata: Metadata = { title: `Get ${passName}`, robots: { index: false } };

// Phase 1B Pass checkout (P1B-Checkout board), display only (PASS_UI): nothing can be paid yet. `?plan=` and `?course=`
// come from the URL, so both are checked: an unknown plan means yearly, and the course title is shown only for a
// published course found in the catalogue (never the raw text from the link).
const params = z.object({
  plan: z.string().max(16).optional(),
  course: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/)
    .optional()
    .catch(undefined),
});

async function Checkout({ searchParams }: { searchParams: PageProps<"/pass/checkout">["searchParams"] }) {
  const raw = await searchParams;
  const parsed = params.safeParse({
    plan: typeof raw.plan === "string" ? raw.plan : undefined,
    course: typeof raw.course === "string" ? raw.course : undefined,
  });
  const plan = parsePlan(parsed.success ? parsed.data.plan : undefined);
  const slug = parsed.success ? parsed.data.course : undefined;
  const [session, summary] = await Promise.all([getSession(), slug ? getCourseSummary(slug) : null]);
  const course = summary && summary.state === "published" ? { slug: summary.slug, title: summary.title } : null;
  return (
    <PassCheckout
      initialPlan={plan}
      course={course}
      phoneMasked={session ? session.phoneMasked || "your mobile" : null}
    />
  );
}

export default function PassCheckoutPage({ searchParams }: PageProps<"/pass/checkout">) {
  if (!passUiOn()) notFound();
  return (
    <Suspense
      fallback={<div className="mx-auto my-10 h-96 max-w-295 animate-pulse rounded-[22px] bg-mist" aria-busy="true" />}
    >
      <Checkout searchParams={searchParams} />
    </Suspense>
  );
}
