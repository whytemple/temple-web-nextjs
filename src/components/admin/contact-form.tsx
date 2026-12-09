"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { saveContactAction } from "@/modules/content/actions";
import { CONTACT_HOURS_MAX, CONTACT_NOTE_MAX, CONTACT_PHONE_MAX, type ContactInfo } from "@/modules/content/types";
import { textFor } from "./help-errors";

// Admin "Contact details" (E11-S4): the team's email, phone, hours and a short note, shown on /help. Every field is
// optional; empty fields are hidden on the site. The server checks everything again.

const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus";
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase";

export function ContactForm({ contact }: { contact: ContactInfo }) {
  const router = useRouter();
  const ids = useId();
  const [email, setEmail] = useState(contact.email ?? "");
  const [phone, setPhone] = useState(contact.phone ?? "");
  const [hours, setHours] = useState(contact.hours ?? "");
  const [note, setNote] = useState(contact.note ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveContactAction({ email, phone, hours, note });
      if (result.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(textFor(result));
      }
    } catch {
      setError(textFor({ code: "unknown" }));
    } finally {
      setPending(false);
    }
  }

  const edit = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setSaved(false);
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-5 rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-200/80 sm:p-6"
      data-testid="contact-form"
    >
      <div>
        <label htmlFor={`${ids}-email`} className={labelText}>
          Support email
        </label>
        <input id={`${ids}-email`} type="email" className={field} value={email} onChange={edit(setEmail)} />
      </div>
      <div>
        <label htmlFor={`${ids}-phone`} className={labelText}>
          Support phone
        </label>
        <input
          id={`${ids}-phone`}
          type="tel"
          className={field}
          value={phone}
          maxLength={CONTACT_PHONE_MAX + 10}
          onChange={edit(setPhone)}
        />
      </div>
      <div>
        <label htmlFor={`${ids}-hours`} className={labelText}>
          Working hours
        </label>
        <input
          id={`${ids}-hours`}
          className={field}
          value={hours}
          maxLength={CONTACT_HOURS_MAX + 20}
          onChange={edit(setHours)}
        />
      </div>
      <div>
        <label htmlFor={`${ids}-note`} className={labelText}>
          Short note
        </label>
        <textarea id={`${ids}-note`} className={`${field} min-h-24`} rows={3} value={note} onChange={edit(setNote)} />
        <p className="mt-1 text-xs text-slate-500">Up to {CONTACT_NOTE_MAX} characters, plain text.</p>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-semibold text-success" data-testid="contact-saved">
          Saved. The Help page is updated.
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
