import type { Metadata } from "next";
import { Suspense } from "react";
import { FaqView } from "@/components/admin/faq-view";
import { HelpTabs } from "@/components/admin/help-tabs";
import { requireAdmin } from "@/modules/auth/service";
import { adminListFaq } from "@/modules/content/service";

export const metadata: Metadata = { title: "Help: FAQ" };

// The session and the database are request-time work, so they sit inside Suspense (Cache Components). The layout checks
// the role too; every action and the service check it again.
async function Faq() {
  const session = await requireAdmin("/admin/help");
  const result = await adminListFaq(session);
  if (!result.ok) {
    return (
      <div className="py-16 text-center">
        <h2 className="text-2xl font-bold text-ink">We could not open the FAQ</h2>
        <p className="mt-2 text-slate-600">Please refresh the page in a moment.</p>
      </div>
    );
  }
  return <FaqView items={result.items} />;
}

export default function HelpFaqPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <HelpTabs current="faq" />
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">FAQ</h1>
        <p className="mt-2 text-slate-600">
          The questions on the Help page and the home page. Hidden ones stay saved but learners don&apos;t see them.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-white shadow-soft" aria-busy="true" />}>
        <Faq />
      </Suspense>
    </div>
  );
}
