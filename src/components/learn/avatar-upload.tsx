"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  completeAvatarUploadAction,
  removeAvatarAction,
  startAvatarUploadAction,
} from "@/app/(learner)/my-self/profile/actions";
import { AVATAR_CONTENT_TYPES } from "@/modules/auth/avatar-rules";
import { AvatarCropper } from "./avatar-cropper";

// The profile picture control. The round picture opens a larger view (with Change and Remove); the camera button and
// "Add a photo" choose a file, which opens the adjust step (drag and zoom inside a round window). The cropped picture
// goes straight to private storage on a signed link. The picture changes only after the server has seen the file, so a
// failed upload leaves the current one alone. The server checks type and size again.

const MAX_PICKED_BYTES = 25 * 1024 * 1024; // refuse to decode something absurd

const MESSAGES = {
  type: "Please choose a PNG, JPG or WebP picture.",
  big: "That file is too large. Please choose a smaller picture.",
  fail: "Could not save your picture. Please try again.",
  limit: "Too many tries. Please wait a while and try again.",
} as const;

export function AvatarUpload({ url, name }: { url: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false);
  const [picked, setPicked] = useState<File | null>(null); // the file being adjusted
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(file: File | undefined) {
    if (input.current) input.current.value = ""; // so choosing the same file again still fires
    if (!file) return;
    setError(null);
    if (!AVATAR_CONTENT_TYPES.includes(file.type)) return setError(MESSAGES.type);
    if (file.size > MAX_PICKED_BYTES) return setError(MESSAGES.big);
    setViewing(false);
    setPicked(file);
  }

  async function upload(picture: Blob) {
    setBusy(true);
    setError(null);
    try {
      const started = await startAvatarUploadAction({ contentType: picture.type, sizeBytes: picture.size });
      if (!started.ok) {
        setPicked(null);
        return setError(started.code === "rate_limited" ? MESSAGES.limit : MESSAGES.fail);
      }
      const sent = await fetch(started.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": started.contentType }, // must match what was signed into the link
        body: picture,
      });
      if (!sent.ok) {
        setPicked(null);
        return setError(MESSAGES.fail);
      }
      const done = await completeAvatarUploadAction({ key: started.key });
      setPicked(null);
      if (!done.ok) return setError(MESSAGES.fail);
      router.refresh();
    } catch {
      setPicked(null);
      setError(MESSAGES.fail);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      const done = await removeAvatarAction();
      setViewing(false);
      if (!done.ok) return setError(MESSAGES.fail);
      router.refresh();
    } catch {
      setViewing(false);
      setError(MESSAGES.fail);
    } finally {
      setBusy(false);
    }
  }

  const pick = () => input.current?.click();

  return (
    <div className="flex flex-col items-center gap-3 sm:items-start" data-testid="avatar-upload">
      <div className="relative">
        <button
          type="button"
          onClick={() => (url ? setViewing(true) : pick())}
          aria-label={url ? "View profile photo" : "Add a profile photo"}
          className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          data-testid="avatar-open"
        >
          <Avatar
            url={url}
            name={name}
            className={`size-24 text-4xl ring-4 ring-brand-100 sm:size-28 sm:text-5xl ${url ? "cursor-zoom-in" : ""}`}
          />
        </button>
        <button
          type="button"
          onClick={pick}
          disabled={busy}
          aria-label="Change profile photo"
          className="absolute -right-1 -bottom-1 grid size-11 place-items-center rounded-full border-2 border-white bg-brand-600 text-white shadow-soft transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-45"
        >
          <Camera className="size-[18px]" aria-hidden />
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept={AVATAR_CONTENT_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => choose(e.target.files?.[0])}
        disabled={busy}
        data-testid="avatar-input"
      />
      <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-start">
        {url && (
          <Button variant="ghost" size="sm" onClick={() => setViewing(true)}>
            View photo
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={pick}>
          {url ? "Change photo" : "Add a photo"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="max-w-56 text-center text-sm text-danger sm:text-left" data-testid="avatar-error">
          {error}
        </p>
      )}

      {/* The larger view of the saved picture. */}
      <Modal open={viewing && !!url} onClose={() => setViewing(false)} label="Profile photo" size="md">
        {url && (
          <div className="flex flex-col items-center gap-5 p-6 sm:p-8" data-testid="avatar-view">
            <h2 className="w-full pr-8 font-display text-2xl font-normal text-ink">Profile photo</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed storage link */}
            <img
              src={url}
              alt={name ? `Profile photo of ${name}` : "Your profile photo"}
              className="aspect-square w-full max-w-sm rounded-3xl object-cover"
            />
            <div className="flex w-full flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => void remove()} disabled={busy}>
                {busy ? "Removing…" : "Remove photo"}
              </Button>
              <Button onClick={pick} disabled={busy} data-autofocus>
                Change photo
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Adjust the chosen picture. */}
      <Modal open={picked !== null} onClose={() => !busy && setPicked(null)} label="Adjust your photo" size="sm">
        {picked && <AvatarCropper file={picked} saving={busy} onCancel={() => setPicked(null)} onSave={upload} />}
      </Modal>
    </div>
  );
}
