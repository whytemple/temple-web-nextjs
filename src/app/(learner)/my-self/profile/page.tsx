import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AvatarUpload } from "@/components/learn/avatar-upload";
import { ProfileForm } from "@/components/learn/profile-form";
import { PassStatusCard } from "@/components/pass/pass-sections";
import { ProfileReportCard } from "@/components/report/profile-report-card";
import { Eyebrow } from "@/components/ui/misc";
import { passUiOn } from "@/config/pass-ui";
import { getProfileForEdit, requireUser } from "@/modules/auth/service";
import { getLatestReport } from "@/modules/chat/service";
import { visibleOwnedSlugs } from "@/modules/commerce/service";

export const metadata: Metadata = { title: "Profile" };

const monthYear = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-2xl bg-mist px-3.5 py-3 text-center sm:text-left" data-testid={testId}>
      <dt className="text-[11px] font-bold tracking-wider text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 font-display text-lg leading-tight font-medium text-ink sm:text-xl">{value}</dd>
    </div>
  );
}

// E11-S3. The session and the database are request-time work, so they sit inside Suspense (Cache Components).
// Everything on the page belongs to the logged-in user: it is read by their user id, never by an id from the URL.
async function Profile() {
  const session = await requireUser("/my-self/profile");
  const [profile, owned, report] = await Promise.all([
    getProfileForEdit(session.userId),
    visibleOwnedSlugs(session.userId),
    getLatestReport(session.userId),
  ]);
  const latest = report.ok ? report.latest : null;
  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <section
        className="flex flex-col items-center gap-6 rounded-[28px] border border-line bg-white p-6 shadow-soft sm:flex-row sm:items-center sm:gap-8 sm:p-8"
        data-testid="profile-header"
      >
        <AvatarUpload url={profile.avatarUrl} name={profile.name} />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <h2 className="font-display text-[28px] leading-tight font-normal tracking-[-0.8px] break-words text-ink sm:text-[34px]">
            {profile.name || "Welcome"}
          </h2>
          <p className="mt-1 text-sm text-muted">{profile.phoneMasked || "No phone number"}</p>
          <dl className="mt-5 grid grid-cols-3 gap-2.5">
            <Stat
              label="Member since"
              value={profile.joinedAt ? monthYear.format(new Date(profile.joinedAt)) : "—"}
              testId="profile-stat-joined"
            />
            <Stat label="Courses" value={String(owned.length)} testId="profile-stat-courses" />
            <Stat
              label="Career report"
              value={latest ? day.format(new Date(latest.report.completedAt)) : "Not yet"}
              testId="profile-stat-report"
            />
          </dl>
        </div>
      </section>

      {/* Phase 1B Pass screens (PASS_UI, display only): "Subscription and billing" from the P1B-Account board. Only the
          "no Pass yet" state exists until the Pass backend lands (billing history, auto-renew, cancel, invites). */}
      {passUiOn() && (
        <section aria-labelledby="sub-h" data-testid="profile-subscription">
          <h2 id="sub-h" className="mb-3 font-display text-2xl font-normal text-ink">
            Subscription and billing
          </h2>
          <PassStatusCard />
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
        <div className="lg:col-start-2 lg:row-start-1">
          <ProfileReportCard report={latest?.report ?? null} />
        </div>
        <div className="lg:col-start-1 lg:row-start-1">
          <ProfileForm initial={{ name: profile.name, email: profile.email, phoneMasked: profile.phoneMasked }} />
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    // A wider column than before: a header card (photo, name, a few numbers), then the career result and the details
    // side by side on desktop, stacked on a phone.
    <div className="mx-auto w-full max-w-5xl px-[clamp(18px,4vw,48px)] py-10 sm:py-14">
      <Link href="/my-self" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700">
        ← My Learning
      </Link>
      <Eyebrow className="mt-2 mb-3.5">Profile</Eyebrow>
      <h1 className="mb-8 font-display text-[clamp(30px,3.8vw,46px)] leading-[1.1] font-normal tracking-[-1px] text-ink">
        Your <span className="text-brand-600">profile</span>
      </h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-5" aria-busy="true">
            <div className="shimmer h-56 rounded-[28px] bg-mist sm:h-48" />
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="shimmer h-80 rounded-[20px] bg-mist" />
              <div className="shimmer h-80 rounded-[20px] bg-mist" />
            </div>
          </div>
        }
      >
        <Profile />
      </Suspense>
    </div>
  );
}
