import type { Metadata } from "next";
import { Bullets, Callout, InlineLink, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { brand } from "@/config/brand";
import { legal } from "@/config/legal";

export const metadata: Metadata = {
  title: "Refund and Delivery Policy",
  description: `How refunds, cancellation and delivery work for ${brand.name} courses.`,
};

// /refund-policy: refund, cancellation and delivery in one page (Razorpay lists all three). Static page.
// The 7-day / 20% rule lives in src/config/legal.ts. Copy and decisions: docs/specs/legal-pages.md.
export default function RefundPolicyPage() {
  const n = brand.name;
  const days = legal.refundDays;
  const pct = legal.refundMaxWatchedPercent;
  return (
    <LegalPage
      eyebrow="Refunds and delivery"
      title="Refund and delivery"
      accent="policy"
      intro={
        <Callout testId="refund-summary">
          <strong>In short:</strong> if you change your mind within <strong>{days} days</strong> of buying a course and
          you have watched <strong>less than {pct}%</strong> of it, you get a <strong>full refund</strong> to the same
          payment method.
        </Callout>
      }
    >
      <LegalSection number={1} title="What this covers">
        <p>
          This policy covers paid courses and course bundles bought on {n}. The career chat, report, first lesson and
          career call are free, so there is nothing to refund for them.
        </p>
      </LegalSection>

      <LegalSection number={2} title="Try before you buy">
        <p>The first lesson of every course is free. Please watch it and read the course page before you pay.</p>
      </LegalSection>

      <LegalSection id="refunds" number={3} title="When you get a refund">
        <Bullets>
          <li>
            <strong className="text-ink">Change of mind:</strong> you ask within {days} days of the payment date and you
            have watched under {pct}% of the course&apos;s video lessons, as shown by the progress recorded on your
            account. You get the full amount you paid, after any coupon.
          </li>
          <li>
            <strong className="text-ink">Paid twice or charged by mistake:</strong> the extra payment is refunded in
            full, whenever you tell us.
          </li>
          <li>
            <strong className="text-ink">Paid but no access:</strong> if you were charged and the course did not unlock,
            we first fix your access. If we cannot, you get a full refund.
          </li>
          <li>
            <strong className="text-ink">Course not as described or cannot be played</strong> because of a fault on our
            side that we cannot fix: full refund if you ask within {days} days, whatever you have watched.
          </li>
        </Bullets>
      </LegalSection>

      <LegalSection number={4} title="When we do not refund">
        <Bullets>
          <li>The request is made after {days} days.</li>
          <li>You have watched {pct}% or more of the course (except in the cases listed in section 3).</li>
          <li>
            We find that content was shared, downloaded or copied (see section 6 of the{" "}
            <InlineLink href="/terms">Terms</InlineLink>).
          </li>
        </Bullets>
        <p>
          Coupon discounts are not paid back as cash: you get back only what you paid. For a bundle, the {pct}% limit is
          counted over the whole bundle.
        </p>
      </LegalSection>

      <LegalSection number={5} title="How to ask for a refund">
        <p>
          Open <InlineLink href="/help">Help</InlineLink> and use the contact details there. Please send the mobile
          number on your account, the course name and the payment reference from your receipt.
        </p>
      </LegalSection>

      <LegalSection number={6} title="How the refund is paid">
        <p>
          We approve and start the refund within{" "}
          <strong className="text-ink">{legal.refundStartWorkingDays} working days</strong> of your request. It goes
          back to the <strong className="text-ink">original payment method</strong> (card, UPI, net banking or wallet)
          and reaches you in <strong className="text-ink">{legal.bankCreditWorkingDays} working days</strong> after
          that, depending on your bank. We cannot refund to a different account or method.
        </p>
      </LegalSection>

      <LegalSection number={7} title="What happens to your access">
        <p>
          On a full refund your access to that course ends. A lesson video you already opened may keep playing for a
          short while (up to 2 hours) before it stops. Free content stays available.
        </p>
      </LegalSection>

      <LegalSection number={8} title="Cancellation">
        <p>
          {n} sells one-time purchases, not subscriptions. Nothing renews, so there is nothing to cancel. You are
          charged only when you complete a payment.
        </p>
      </LegalSection>

      <LegalSection number={9} title="Failed payments">
        <p>
          If money left your account but the payment failed, your bank or Razorpay normally reverses it on its own in 5
          to 7 working days. If that does not happen, contact us through <InlineLink href="/help">Help</InlineLink> with
          the transaction reference.
        </p>
      </LegalSection>

      <LegalSection id="delivery" number={10} title="Delivery of courses">
        <p>
          {n} sells digital content only. <strong className="text-ink">Nothing is shipped.</strong> After a successful
          payment, access is instant: the course unlocks on your account in My Learning within minutes, and a receipt is
          sent to your email.
        </p>
        <p>
          If a course has not unlocked after 30 minutes, log out and log in once, then write to us through{" "}
          <InlineLink href="/help">Help</InlineLink>.
        </p>
      </LegalSection>

      <LegalSection number={11} title="Delivery time, place and charges">
        <p>
          Delivery is online, wherever your payment method works, with no delivery charge. You need a stable internet
          connection to watch.
        </p>
      </LegalSection>

      <LegalSection number={12} title="Contact">
        <p>
          For anything in this policy, use <InlineLink href="/help">Help</InlineLink>. To escalate, write to the
          Grievance Officer named in section 14 of the <InlineLink href="/terms#grievance">Terms</InlineLink>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
