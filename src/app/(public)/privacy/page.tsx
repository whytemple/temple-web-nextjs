import type { Metadata } from "next";
import { Bullets, InlineLink, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { brand } from "@/config/brand";
import { legal } from "@/config/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `What personal data ${brand.name} collects, why, who sees it, and your rights.`,
};

// /privacy: written for the DPDP Act 2023 and Rules 2025. Static page. Only claims the code backs up: no free-typed chat
// text is stored (CLAUDE.md invariants), no personal data in analytics or logs, card data never reaches us.
// Retention periods and named vendors are deliberately generic until the client confirms them (spec, open items).
export default function PrivacyPage() {
  const n = brand.name;
  return (
    <LegalPage eyebrow="Privacy" title="Privacy" accent="Policy">
      <LegalSection number={1} title="Who we are">
        <p>
          {legal.entityName}, {legal.registeredAddress} runs {n} and decides how your personal data is used (in the
          words of the law, the “Data Fiduciary”). For questions or requests, use{" "}
          <InlineLink href="/help">Help</InlineLink> or write to the Grievance Officer in section 12.
        </p>
      </LegalSection>

      <LegalSection id="collect" number={2} title="What we collect and why">
        <Bullets>
          <li>
            <strong className="text-ink">Mobile number</strong> (at login): to create and secure your account and send
            you one-time passwords (OTPs).
          </li>
          <li>
            <strong className="text-ink">Name</strong> (chat and profile): to address you and show it on your account.
          </li>
          <li>
            <strong className="text-ink">Email</strong> (profile or checkout): to send receipts and important notices.
          </li>
          <li>
            <strong className="text-ink">Chat answers and your report:</strong> your tap answers (personality, interests
            and basic details such as age and what you study or do) and the report built from them. The only thing you
            type in the chat is your name. We do not store free-typed chat text.
          </li>
          <li>
            <strong className="text-ink">Course progress and quiz results:</strong> to show your progress, let you
            resume where you stopped and apply the refund rule.
          </li>
          <li>
            <strong className="text-ink">Order details</strong> (course, amount, coupon, payment reference, status): to
            give you access, handle refunds and keep the accounting and tax records the law requires. We never see or
            store your card number, UPI ID or bank details: Razorpay handles them.
          </li>
          <li>
            <strong className="text-ink">Callback request and your consent</strong>: so the team can call you back.
          </li>
          <li>
            <strong className="text-ink">Technical data</strong> (IP address, browser, pages visited, errors): to keep
            the site secure, stop abuse, fix faults and see where people drop off.
          </li>
        </Bullets>
      </LegalSection>

      <LegalSection number={3} title="On what basis we use it">
        <p>
          Mostly your consent, which you give when you log in, take the chat, ask for a call or pay. For some uses the
          law lets us act without consent, such as keeping tax and accounting records or preventing fraud. You can
          withdraw your consent at any time (see section 9).
        </p>
      </LegalSection>

      <LegalSection number={4} title="What we do not do">
        <Bullets>
          <li>We do not sell your personal data.</li>
          <li>
            We do not put your name, phone number, email or any free text in analytics events or logs, and we use no
            advertising trackers.
          </li>
          <li>Your report is shown to you only. We do not share it with a school or parent unless you do.</li>
        </Bullets>
      </LegalSection>

      <LegalSection number={5} title="Who we share it with">
        <p>Only what is needed, and only with companies working for us under contract:</p>
        <Bullets>
          <li>
            <strong className="text-ink">Razorpay:</strong> takes your payment.
          </li>
          <li>
            <strong className="text-ink">Our SMS provider:</strong> delivers your OTPs.
          </li>
          <li>
            <strong className="text-ink">Our cloud and hosting providers:</strong> store your data, serve the videos and
            send receipts by email.
          </li>
          <li>
            <strong className="text-ink">Analytics and error-tracking tools:</strong> show how the site is used and what
            breaks, without your personal details.
          </li>
          <li>
            <strong className="text-ink">A bot-check service:</strong> stops automated abuse at login.
          </li>
          <li>Government or courts, when the law requires it.</li>
        </Bullets>
      </LegalSection>

      <LegalSection number={6} title="Offers from schools and institutions">
        <p>
          If your school or institution gives us a list of students&apos; mobile numbers so we can offer you a discount,
          we keep only a one-way scrambled (hashed) copy and the last 4 digits, never the full number. We use it only to
          match you when you log in. The institution is responsible for having the consent of the people on its list.
        </p>
      </LegalSection>

      <LegalSection number={7} title="Cookies">
        <p>
          We use only essential cookies and similar storage: to keep you logged in and to run the bot check. If we add
          analytics cookies later, we will ask you first.
        </p>
      </LegalSection>

      <LegalSection number={8} title="How long we keep it">
        <p>
          Your account and learning data stay while your account is active. Order and payment records stay as long as
          tax and accounting law require. Technical logs are kept for a short time. After that we delete or anonymise
          the data.
        </p>
      </LegalSection>

      <LegalSection id="rights" number={9} title="Your rights">
        <p>Under the Digital Personal Data Protection Act, 2023 you can:</p>
        <Bullets>
          <li>ask what personal data of yours we hold and how we use it;</li>
          <li>ask us to correct or complete it, or to erase it;</li>
          <li>withdraw your consent;</li>
          <li>name someone to exercise these rights for you if you die or cannot act;</li>
          <li>complain to us first, and then to the Data Protection Board of India.</li>
        </Bullets>
        <p>
          Ask through <InlineLink href="/help">Help</InlineLink>. Please note: order and payment records are financial
          records. If you ask us to delete your account, our team will handle it for you. We anonymise these records
          (remove who you are) instead of deleting them, and we end your course access.
        </p>
      </LegalSection>

      <LegalSection number={10} title="Security">
        <p>
          Data travels over HTTPS and is kept in access-controlled cloud systems. Video links are signed and expire
          quickly, and staff access is limited. No system is perfectly safe. If a breach affects you, we will tell you
          and the Data Protection Board as the law requires.
        </p>
      </LegalSection>

      <LegalSection number={11} title="Other websites">
        <p>Links to other sites, for example a helpline, are not covered by this policy. Please read their policies.</p>
      </LegalSection>

      <LegalSection id="grievance" number={12} title="Grievance Officer">
        <p data-testid="grievance-officer">
          {legal.grievanceOfficerName}
          <br />
          {legal.grievanceOfficerEmail}
          <br />
          {legal.registeredAddress}
        </p>
        <p>We acknowledge a complaint within 48 hours and aim to resolve it within one month.</p>
      </LegalSection>

      <LegalSection number={13} title="Changes to this policy">
        <p>
          When our practices change we update this page and its date, and show a notice on the site if the change is
          material. See also our <InlineLink href="/terms">Terms</InlineLink> and{" "}
          <InlineLink href="/refund-policy">Refund and Delivery Policy</InlineLink>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
