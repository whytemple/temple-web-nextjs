// DUMMY help content for local/dev data (scripts/seed.ts). The client's real wording is entered in /admin/help.
import { brand } from "@/config/brand";
import type { ContactInfo, FaqInput } from "./types";

export const DEFAULT_FAQ: FaqInput[] = [
  {
    question: `What is ${brand.guideName}?`,
    answer: `${brand.guideName} is our career guide. You answer a short set of questions, and ${brand.guideName} turns your answers into a career report. The questions are fixed and reviewed by people, so nothing is made up on the way.`,
  },
  {
    question: "Is career discovery really free?",
    answer: "Yes. The conversation and your report are free during launch. You only pay if you choose to buy a course.",
  },
  {
    question: "How long does it take?",
    answer: "About 12 minutes. You can stop and come back later, and your answers are saved.",
  },
  {
    question: "Can I try a course before I buy?",
    answer: "Yes. The first lesson of every course is free to watch, so you can see if the teaching style suits you.",
  },
  {
    question: "Is my information private?",
    answer:
      "We keep only what we need: your answers and your phone number. We do not sell your data and we do not use advertising trackers.",
  },
];

// Placeholder values (example domain, reserved number range): replaced by the client's details in /admin/help.
export const DEFAULT_CONTACT: ContactInfo = {
  email: "help@example.com",
  phone: "+91 90000 00000",
  hours: "Mon to Sat, 10am to 6pm IST",
  note: "We usually reply within one working day.",
};
