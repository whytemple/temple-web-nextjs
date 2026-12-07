import type { Metadata } from "next";
import { Suspense } from "react";
import { CouponsView } from "@/components/admin/coupons-view";
import { requireAdmin } from "@/modules/auth/service";
import { listProductOptions } from "@/modules/catalog/service";
import { listCoupons } from "@/modules/commerce/service";

export const metadata: Metadata = { title: "Coupons" };

// The session and the database are request-time work, so they sit inside Suspense (Cache Components).
async function Coupons() {
  const session = await requireAdmin("/admin/coupons");
  const [result, products] = await Promise.all([listCoupons(session), listProductOptions()]);
  if (!result.ok) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-2xl font-bold text-ink">We could not open the coupons</h1>
        <p className="mt-2 text-slate-600">Please refresh the page in a moment.</p>
      </div>
    );
  }
  return <CouponsView coupons={result.coupons} products={products} barCouponId={result.barCouponId} now={new Date()} />;
}

export default function CouponsPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-6xl rounded-3xl bg-white shadow-soft" aria-busy="true" />}>
      <Coupons />
    </Suspense>
  );
}
