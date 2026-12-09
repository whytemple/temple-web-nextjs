import type { Metadata } from "next";
import { Suspense } from "react";
import { Mail, Phone, Clock } from "lucide-react";
import { FaqList } from "@/components/help/faq-list";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/misc";
import { helpline } from "@/config/helpline";
import { getContactInfo, listFaq, type ContactInfo } from "@/modules/content/service";

export const metadata: Metadata = { title: "Help" };

// Public help page (E11-S4): the FAQ and the team's contact details, both edited at /admin/help. A visitor with no
// login can open it. The database reads sit inside Suspense (Cache Components).

function ContactCard({ contact }: { contact: ContactInfo }) {
  const row = "flex min-h-11 items-center gap-3 text-[15px] text-ink";
  const icon = "size-5 flex-none text-brand-600";
  return (
    <section
      aria-labelledby="help-contact-h"
      className="rounded-[20px] border border-line bg-white px-5.5 py-5"
      data-testid="help-contact"
    >
      <h2 id="help-contact-h" className="font-display text-2xl font-normal text-ink">
        Talk to the team
      </h2>
      <ul className="mt-3 flex flex-col">
        {contact.email && (
          <li className={row}>
            <Mail className={icon} aria-hidden />
            <a href={`mailto:${contact.email}`} className="font-semibold break-all underline-offset-2 hover:underline">
              {contact.email}
            </a>
          </li>
        )}
        {contact.phone && (
          <li className={row}>
            <Phone className={icon} aria-hidden />
            <a
              href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
              className="font-semibold underline-offset-2 hover:underline"
            >
              {contact.phone}
            </a>
          </li>
        )}
        {contact.hours && (
          <li className={row}>
            <Clock className={icon} aria-hidden />
            <span>{contact.hours}</span>
          </li>
        )}
      </ul>
      {contact.note && <p className="mt-2 text-sm whitespace-pre-line text-muted">{contact.note}</p>}
    </section>
  );
}

async function HelpBody() {
  const [items, contact] = await Promise.all([listFaq(), getContactInfo()]);
  return (
    <div className="mt-10 flex flex-wrap gap-[clamp(28px,5vw,64px)]">
      {items.length > 0 && <FaqList items={items} group="help-faq" />}
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 self-start">
        {contact && <ContactCard contact={contact} />}
        <section className="rounded-[20px] border border-line bg-white px-5.5 py-5" data-testid="help-callback">
          <h2 className="font-display text-2xl font-normal text-ink">Want a call back?</h2>
          <p className="mt-1 text-sm text-muted">Ask for a call from the team once you have your career report.</p>
          <ButtonLink href="/#h-coach" variant="secondary" size="sm" className="mt-3">
            Request a callback
          </ButtonLink>
        </section>
        <p className="text-sm text-muted" data-testid="help-helpline">
          {helpline.prompt}{" "}
          <a href={`tel:${helpline.phone}`} className="font-semibold text-ink">
            {helpline.name} {helpline.phoneDisplay}
          </a>
        </p>
      </div>
    </div>
  );
}

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,48px)] py-14">
      <Eyebrow className="mb-3.5">Help</Eyebrow>
      <h1 className="font-display text-[clamp(32px,4.2vw,52px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
        How can we <span className="text-brand-600">help?</span>
      </h1>
      <p className="mt-4 max-w-[560px] text-[clamp(16px,1.5vw,18px)] leading-relaxed text-body">
        Answers to what students and parents ask most, and a way to reach the team.
      </p>
      <Suspense fallback={<div className="mt-10 h-72 rounded-[20px] bg-mist" aria-busy="true" />}>
        <HelpBody />
      </Suspense>
    </div>
  );
}
