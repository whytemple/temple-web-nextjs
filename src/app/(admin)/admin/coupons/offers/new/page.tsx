import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { CouponsTabs } from "@/components/admin/coupons-tabs";
import { OfferForm } from "@/components/admin/offer-form";
import { requireAdmin } from "@/modules/auth/service";
import { listProductOptions } from "@/modules/catalog/service";

export const metadata: Metadata = { title: "New institution offer" };

// The session is request-time work, so the guard sits inside Suspense (Cache Components). The layout checks too.
async function NewOffer() {
  await requireAdmin("/admin/coupons/offers/new");
  return <OfferForm products={await listProductOptions()} />;
}

export default function NewOfferPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <CouponsTabs current="offers" />
      <div>
        <Link
          href="/admin/coupons/offers"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden /> All offers
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">New institution offer</h1>
        <p className="mt-2 text-slate-600">
          A discount only for one school, college or university. Each student gets their own code, which works once.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-white shadow-soft" aria-busy="true" />}>
        <NewOffer />
      </Suspense>
    </div>
  );
}
