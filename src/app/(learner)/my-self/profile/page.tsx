import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProfileForm } from "@/components/learn/profile-form";
import { Eyebrow } from "@/components/ui/misc";
import { getProfileForEdit, requireUser } from "@/modules/auth/service";

export const metadata: Metadata = { title: "Profile" };

// E11-S3. The session and the database are request-time work, so they sit inside Suspense (Cache Components).
async function Profile() {
  const session = await requireUser("/my-self/profile");
  const profile = await getProfileForEdit(session.userId);
  return <ProfileForm initial={profile} />;
}

export default function ProfilePage() {
  return (
    // One narrow column in the middle of the page: the back link, heading and card share the same left edge, so the
    // form reads as one block instead of a small card against the left with empty space beside it.
    <div className="mx-auto w-full max-w-xl px-[clamp(18px,4vw,48px)] py-10 sm:py-14">
      <Link href="/my-self" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700">
        ← My Learning
      </Link>
      <Eyebrow className="mt-2 mb-3.5">Profile</Eyebrow>
      <h1 className="mb-8 font-display text-[clamp(30px,3.8vw,46px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
        Your <span className="text-brand-600">details</span>
      </h1>
      <Suspense fallback={<div className="h-80 rounded-[20px] bg-mist" aria-busy="true" />}>
        <Profile />
      </Suspense>
    </div>
  );
}
