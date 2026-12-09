import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactForm } from "@/components/admin/contact-form";
import { HelpTabs } from "@/components/admin/help-tabs";
import { requireAdmin } from "@/modules/auth/service";
import { getContactSettings } from "@/modules/content/service";

export const metadata: Metadata = { title: "Help: contact details" };

async function Contact() {
  const session = await requireAdmin("/admin/help/contact");
  const result = await getContactSettings(session);
  if (!result.ok) {
    return (
      <div className="py-16 text-center">
        <h2 className="text-2xl font-bold text-ink">We could not open the contact details</h2>
        <p className="mt-2 text-slate-600">Please refresh the page in a moment.</p>
      </div>
    );
  }
  return <ContactForm contact={result.contact} />;
}

export default function HelpContactPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <HelpTabs current="contact" />
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Contact details</h1>
        <p className="mt-2 text-slate-600">
          How learners reach the team, shown on the Help page. Leave a field empty to hide it.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-white shadow-soft" aria-busy="true" />}>
        <Contact />
      </Suspense>
    </div>
  );
}
