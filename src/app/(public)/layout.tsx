import { OfferCodeCatcher } from "@/components/learn/offer-code-catcher";
import { SalesProvider } from "@/components/learn/sales-context";
import { SiteShell } from "@/components/site/site-shell";
import { samplesForSale } from "@/modules/commerce/service";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      <SalesProvider samplesForSale={samplesForSale()}>
        {/* A slip's QR link lands here with ?code= (D105): keep it for the checkout. */}
        <OfferCodeCatcher />
        {children}
      </SalesProvider>
    </SiteShell>
  );
}
