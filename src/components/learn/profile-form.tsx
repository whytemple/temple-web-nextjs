"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { HelplineLink } from "@/components/discover/helpline-link";
import { Button } from "@/components/ui/button";
import { saveProfileAction, type SaveProfileResult } from "@/app/(learner)/my-self/profile/actions";

// E11-S3: the learner edits their name and contact email. The phone is the login and is shown, masked, read-only. The
// server checks everything again (the same name check as the chat and the checkout); this form only helps get it right.

type Code = Extract<SaveProfileResult, { ok: false }>["code"];
const MESSAGES: Record<Code, { field: "name" | "email" | "form"; message: string }> = {
  invalid_input: { field: "form", message: "Please check your details and try again." },
  name_invalid: { field: "name", message: "Please enter your name using letters only (up to 30)." },
  name_abusive: { field: "name", message: "That name is not allowed. Please enter your real name." },
  name_blocked: { field: "name", message: "Please enter your name." },
  email_invalid: { field: "email", message: "Please enter a valid email address." },
  rate_limited: { field: "form", message: "Too many tries. Please wait a while and try again." },
  unknown: { field: "form", message: "Could not save your details. Try again." },
};

const field =
  "min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand-600 focus:shadow-focus aria-invalid:border-danger";
const labelText = "mb-1.5 block text-xs font-bold tracking-wider text-muted uppercase";

export function ProfileForm({ initial }: { initial: { name: string; email: string | null; phoneMasked: string } }) {
  const router = useRouter();
  const ids = useId();
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email ?? "");
  // What is saved on the server right now. Save is on only when the form differs from it (the server trims, and keeps
  // the email in lower case, so the comparison does the same).
  const [base, setBase] = useState({ name: initial.name.trim(), email: (initial.email ?? "").trim().toLowerCase() });
  const changed = name.trim() !== base.name || email.trim().toLowerCase() !== base.email;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ field: "name" | "email" | "form"; message: string; blocked: boolean } | null>(
    null,
  );
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveProfileAction({ name, email });
      if (result.ok) {
        setName(result.name);
        setEmail(result.email ?? "");
        setBase({ name: result.name, email: result.email ?? "" });
        setSaved(true);
        router.refresh(); // the menu in the header shows the new name
      } else {
        setError({ ...MESSAGES[result.code], blocked: result.code === "name_blocked" });
      }
    } catch {
      setError({ ...MESSAGES.unknown, blocked: false });
    } finally {
      setPending(false);
    }
  }

  const invalid = (f: "name" | "email") => (error?.field === f ? true : undefined);
  const describe = (f: "name" | "email") => (error?.field === f ? `${ids}-${f}-error` : undefined);

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex w-full flex-col gap-5 rounded-[20px] border border-line bg-white p-5.5 shadow-soft sm:p-7"
      data-testid="profile-form"
    >
      <div>
        <h2 className="font-display text-2xl font-normal text-ink">Your details</h2>
        <p className="mt-1 text-sm text-muted">Used on your receipts and when we greet you.</p>
      </div>
      <div>
        <label htmlFor={`${ids}-name`} className={labelText}>
          Name
        </label>
        <input
          id={`${ids}-name`}
          name="name"
          autoComplete="name"
          maxLength={30}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          aria-invalid={invalid("name")}
          aria-describedby={describe("name")}
          className={field}
        />
        {error?.field === "name" && (
          <div id={`${ids}-name-error`} role="alert" className="mt-1.5 text-sm text-danger">
            {error.message}
            {error.blocked && <HelplineLink className="mt-2" large />}
          </div>
        )}
      </div>

      <div>
        <label htmlFor={`${ids}-email`} className={labelText}>
          Email (for receipts)
        </label>
        <input
          id={`${ids}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setSaved(false);
          }}
          aria-invalid={invalid("email")}
          aria-describedby={describe("email")}
          className={field}
        />
        {error?.field === "email" && (
          <p id={`${ids}-email-error`} role="alert" className="mt-1.5 text-sm text-danger">
            {error.message}
          </p>
        )}
        <p className="mt-1.5 text-sm text-muted">Optional. We only use it to send your purchase receipts.</p>
      </div>

      <div>
        <p className={labelText}>Mobile number</p>
        <p
          className="flex min-h-11 items-center rounded-xl bg-mist px-3.5 text-[15px] text-ink"
          data-testid="profile-phone"
        >
          {initial.phoneMasked || "Not set"}
        </p>
        <p className="mt-1.5 text-sm text-muted">This is your login number, so it can&apos;t be changed here.</p>
      </div>

      {error?.field === "form" && (
        <p role="alert" className="text-sm text-danger">
          {error.message}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm font-semibold text-success" data-testid="profile-saved">
          Saved.
        </p>
      )}
      <Button type="submit" disabled={pending || !changed} className="self-start" data-testid="profile-save">
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
