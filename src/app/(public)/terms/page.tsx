import type { Metadata } from "next";
import { Bullets, InlineLink, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { brand } from "@/config/brand";
import { legal } from "@/config/legal";

export const metadata: Metadata = {
  title: "Terms and About Us",
  description: `About ${brand.name} and the terms for using the site and buying courses.`,
};

// /terms: About Us first (Razorpay's About link points at #about), then the Terms. Static page, no live data.
// Copy and decisions: docs/specs/legal-pages.md. Business details come from src/config/legal.ts.
export default function TermsPage() {
  const n = brand.name;
  return (
    <LegalPage eyebrow="About and Terms" title="About us and" accent="Terms">
      <LegalSection id="about" title={`About ${n}`}>
        <p>
          {n} ({brand.tagline}) helps students discover their strengths and build career skills.
        </p>
        <Bullets>
          <li>
            A free career chat with {brand.guideName}, our guide, takes about 5 to 7 minutes and ends in a personal
            report on your strengths and interests.
          </li>
          <li>
            Self-paced video courses help you grow leadership, communication and career skills. The first lesson of each
            course is free to try.
          </li>
          <li>You can learn on your phone or computer, at your own speed, and pick up where you left off.</li>
        </Bullets>
        <p>
          <strong className="text-ink">Who runs {n}.</strong> {n} is operated by {legal.entityName},{" "}
          {legal.registeredAddress}.
        </p>
        <p>
          <strong className="text-ink">Contact us.</strong> For help, questions or complaints, visit our{" "}
          <InlineLink href="/help">Help and FAQ</InlineLink> page. Complaints can also go to our Grievance Officer (see
          section 14 below).
        </p>
      </LegalSection>

      <LegalSection id="terms" title="Terms and Conditions">
        <p>
          These Terms govern your use of the {n} website and services run by {legal.entityName} (“we”, “us”).
        </p>
      </LegalSection>

      <LegalSection number={1} title="Agreement">
        <p>
          By logging in or buying a course you agree to these Terms, our{" "}
          <InlineLink href="/privacy">Privacy Policy</InlineLink> and our{" "}
          <InlineLink href="/refund-policy">Refund and Delivery Policy</InlineLink>. If you do not agree, please do not
          use {n}.
        </p>
      </LegalSection>

      <LegalSection number={2} title="Your account">
        <p>
          You log in with your mobile number and a one-time password (OTP). Please give a number that you own. You are
          responsible for what happens under your account and for keeping your phone and OTPs private. If you think
          someone else is using your account, tell us through <InlineLink href="/help">Help</InlineLink>. We may limit
          or suspend accounts for abuse, such as repeated OTP requests.
        </p>
      </LegalSection>

      <LegalSection number={3} title={`What ${n} offers`}>
        <Bullets>
          <li>
            <strong className="text-ink">Career chat and report:</strong> free. The report is a guide built from your
            answers to well-known personality and interest questions. It is not a test result, a diagnosis or
            professional counselling, and it does not promise any career, admission or job outcome.
          </li>
          <li>
            <strong className="text-ink">Courses:</strong> paid, self-paced video lessons, with files and quizzes where
            offered. The first lesson of a course is free.
          </li>
          <li>
            <strong className="text-ink">Free career call:</strong> a short call with our team for guidance only.
          </li>
        </Bullets>
      </LegalSection>

      <LegalSection number={4} title="Prices and payment">
        <p>
          Prices are in Indian Rupees (INR). {legal.gstNote}. The total shown at checkout, after any coupon, is the
          final price. Payments are processed by Razorpay, using the payment methods it offers (UPI, cards, net banking
          and wallets). We do not see or store your card or bank details.
        </p>
        <p>
          Coupons: one code per order, and codes do not stack. A code may have an end date, a use limit, be limited to
          certain courses or to one use per person. We may switch off a code at any time.
        </p>
      </LegalSection>

      <LegalSection number={5} title="Access to courses">
        <p>
          After a successful payment you get access to the course, including lessons we add to it later, for your own
          learning on your account. Access has no end date for as long as {n} offers the course and your account is
          active. A full refund ends your access to that course. Delivery details are in the{" "}
          <InlineLink href="/refund-policy">Refund and Delivery Policy</InlineLink>.
        </p>
      </LegalSection>

      <LegalSection number={6} title="Your licence and what you must not do">
        <p>
          We give you a personal, non-exclusive, non-transferable licence to watch the courses you have bought. You must
          not:
        </p>
        <Bullets>
          <li>share your login or let others use your access;</li>
          <li>download, copy, record, screen-capture, re-upload, sell or share videos, files or quizzes;</li>
          <li>use bots or scrapers, or try to get around payment or access checks;</li>
          <li>use {n} for anything unlawful.</li>
        </Bullets>
        <p>
          Lessons are watermarked with your learner ID, so that leaks can be traced. For a serious or repeated breach we
          may suspend your access without a refund.
        </p>
      </LegalSection>

      <LegalSection number={7} title="Intellectual property">
        <p>
          All course videos, text, report content, designs, logos and the {n} name belong to {legal.entityName} or its
          licensors. Nothing in these Terms transfers any ownership to you.
        </p>
      </LegalSection>

      <LegalSection number={8} title="What you give us">
        <p>
          Anything you send us (for example your name, or a message to support) may be used only to run and improve the
          service, as the <InlineLink href="/privacy">Privacy Policy</InlineLink> explains. Please do not send anything
          unlawful or abusive.
        </p>
      </LegalSection>

      <LegalSection number={9} title="Sensitive messages">
        <p>
          {n} is not an emergency or mental-health service. If something you tell {brand.guideName} suggests you may
          harm yourself, {brand.guideName} shows a helpline link and stops the chat. If you are in danger, please call
          local emergency services.
        </p>
      </LegalSection>

      <LegalSection number={10} title="Availability of the service">
        <p>
          We try to keep {n} running, but it may be unavailable for maintenance, upgrades or reasons outside our
          control, including internet, payment or hosting providers. We may update, add or retire features and courses.
        </p>
      </LegalSection>

      <LegalSection number={11} title="Disclaimers">
        <p>
          {n} is provided “as is”. Courses and reports are for learning and guidance. We do not promise marks, ranks,
          admissions, jobs, income or any other result.
        </p>
      </LegalSection>

      <LegalSection number={12} title="Limit of liability">
        <p>
          As far as the law allows, our total liability to you for any claim about {n} is limited to the amount you paid
          us for the course the claim is about. We are not liable for indirect or consequential loss. Nothing in these
          Terms limits a right you have under the Consumer Protection Act, 2019 that cannot be limited.
        </p>
      </LegalSection>

      <LegalSection number={13} title="Changes to these Terms">
        <p>
          We may update these Terms. The “Last updated” date above shows the latest version. If a change is material we
          will show a notice on the site. Using {n} after a change means you accept it.
        </p>
      </LegalSection>

      <LegalSection id="grievance" number={14} title="Complaints and Grievance Officer">
        <p>
          Please first write to us through <InlineLink href="/help">Help</InlineLink>. If it is not solved, contact our
          Grievance Officer:
        </p>
        <p data-testid="grievance-officer">
          {legal.grievanceOfficerName}
          <br />
          {legal.grievanceOfficerEmail}
          <br />
          {legal.registeredAddress}
        </p>
        <p>We acknowledge a complaint within 48 hours and aim to resolve it within one month.</p>
      </LegalSection>

      <LegalSection number={15} title="Governing law and disputes">
        <p>
          Indian law governs these Terms. The courts at {legal.jurisdictionCity}, India have jurisdiction, without
          taking away any right you have to approach a consumer commission.
        </p>
      </LegalSection>

      <LegalSection number={16} title="General">
        <p>
          If part of these Terms is found unenforceable, the rest stays in force. These Terms and the two linked
          policies are the whole agreement between you and us about {n}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
