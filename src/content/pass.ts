import { passName, passPrices, rs } from "@/config/pass";

// DRAFT COPY for the Phase 1B Pass screens (P1B boards on the V5 canvas). Not client-approved: the refund window,
// reminder timing and price-change notice are open items (docs/open-questions.md "Subscription pivot"). Kept here so
// the wording is in one place when the client answers. Plain text only, never rendered as HTML.

/** Questions on the /pass page. Fixed copy (the home and /help FAQ stay admin-edited, D113). */
export const passFaq = [
  {
    id: "trial",
    question: "Is there a free trial?",
    answer:
      "No free trial. But the first lesson of every course is free to watch, with no sign-up, so you can see the teaching before you pay.",
  },
  {
    id: "after-first-year",
    question: "What will I pay after my first year?",
    answer: `The ${rs(passPrices.yearlyNewLearner)} price is for your first year only. After that your Pass renews at the regular yearly price, which is ${rs(passPrices.yearly)} today. We remind you before every renewal, and you can turn auto-renew off anytime.`,
  },
  {
    id: "price-change",
    question: "Can the price change?",
    answer:
      "The regular price can change over time. If it does, we tell you at least 30 days before your renewal, show the new amount in your account, and you can keep renewing or turn auto-renew off in one tap. The price you already paid never changes.",
  },
  {
    id: "cancel",
    question: "If I cancel, do I lose my courses?",
    answer:
      "You keep full access until the end of the period you paid for. Your progress stays saved, so if you come back later you pick up where you left off.",
  },
  {
    id: "refund",
    question: "Can I get a refund?",
    answer: "Refund rules for the Pass are being finalised. They will be on the Refund Policy page and at checkout.",
  },
  {
    id: "enroll",
    question: "Do I have to enroll if I have the Pass?",
    answer:
      "Yes, one tap per course. Enrolling adds the course to My Learning so you see only what you are working on. Enroll in as many as you like.",
  },
  {
    id: "share",
    question: "Can I share my Pass?",
    answer: `A ${passName} is for one learner. You can use it on your phone and laptop with the same mobile number.`,
  },
  {
    id: "invoice",
    question: "Will I get a GST invoice?",
    answer: "Yes. After every payment the invoice is in your account, ready to download.",
  },
] as const;

export const passSteps = [
  { title: "Get the Pass", body: "Log in with your mobile number and pay by UPI, card or net banking." },
  {
    title: "Enroll in a course",
    body: "Tap Enroll on any course. It goes straight into My Learning. Enroll in as many as you like.",
  },
  {
    title: "Learn at your pace",
    body: "Short video lessons on your phone or laptop. We save your place, so you pick up where you stopped.",
  },
] as const;

export const passTrust = [
  { title: "Safe payments", body: "Paid on Razorpay's secure page. We never see your card or UPI PIN." },
  { title: "No hidden charges", body: "The price you see includes GST." },
  { title: "Reminder before renewal", body: "We tell you before any auto-renewal, so you're never surprised." },
  { title: "Cancel in two taps", body: "From your account. You keep access until the end of what you paid for." },
] as const;

/**
 * SAMPLE "Coming soon" courses (P1B-Courses board), shown after the real ones while the Pass screens are on, so the
 * catalogue can be reviewed with both kinds. Not real courses and not in the database: no page, no enrol, no
 * "Notify me" (that needs an SMS backend with a rate limit and a bot check). Replace with the client's list.
 */
export const comingSoonCourses = [
  {
    id: "excel-basics",
    category: "Work skills",
    title: "Excel & Sheets for Beginners",
    desc: "Tables, formulas and charts for school and work.",
  },
  {
    id: "workplace-writing",
    category: "Work skills",
    title: "Email & Workplace Writing",
    desc: "Write emails and messages that sound professional.",
  },
  {
    id: "time-management",
    category: "Life skills",
    title: "Time Management for Students",
    desc: "Plan your week, beat procrastination, meet deadlines.",
  },
  {
    id: "money-basics",
    category: "Life skills",
    title: "Money Basics for Students",
    desc: "Budgeting, saving and your first bank account.",
  },
] as const;

export type ComingSoonCourse = (typeof comingSoonCourses)[number];
