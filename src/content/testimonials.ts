import type { StaticImageData } from "next/image";
import samir from "./testimonials/samir-kapoor.jpg";
import sayema from "./testimonials/sayema-rahman.png";
import divyansh from "./testimonials/divyansh-kachaloia.png";
import umang from "./testimonials/umang-maheshwari.webp";
import pinky from "./testimonials/pinky-mittal.jpg";
import yash from "./testimonials/yash-jain.jpg";
import avani from "./testimonials/avani-chaturvedi.png";
import harshika from "./testimonials/harshika-agarwal.jpg";

// Real, written testimonials for the "Ask the leaders we've trained" section on the home page. The wording, names and photos are
// copied as published on selfbygs.com (the SELF brand site). Edit the text here; keep each quote exactly as the person
// approved it.

export type Testimonial = {
  name: string;
  /** Title and organisation, shown under the name. */
  role: string;
  quote: string;
  photo: StaticImageData;
};

export const testimonials: Testimonial[] = [
  {
    name: "Dr. Samir Kapoor",
    role: "Serial Entrepreneur, Mindset Coach & Author",
    quote:
      "In twenty years of building teams and businesses, I've rarely encountered someone who can hold a room the way Gaurav does — not through authority, but through presence. He listens before he speaks, and when he does, people act. That's the rarest kind of leadership influence.",
    photo: samir,
  },
  {
    name: "Sayema Rahman",
    role: "RJ · Radio Mirchi",
    quote:
      "What Gaurav creates in a room is what most organisations spend years trying to build — psychological safety, genuine engagement, and the kind of openness where real learning actually happens. I've seen it firsthand. It's not a method. It's a standard.",
    photo: sayema,
  },
  {
    name: "Divyansh Kachaloia",
    role: "India's Celebrated Beatboxer · Winner of India's Got Talent",
    quote:
      "Being mentored by GS taught me to face fear, embrace change, and take pride in who I am. His words stayed with me at every stage, creating a space where growth feels safe, strength builds quietly, and discovering yourself becomes part of the journey.",
    photo: divyansh,
  },
  {
    name: "Umang Maheshwari",
    role: "Head, Consulting & Research Practice · Schbang",
    quote:
      "The mark of a truly sharp mind is the ability to make complexity disappear. Gaurav Sir does exactly that — taking layered challenges and returning them as clear, actionable thinking. My approach to communication and problem-solving shifted measurably after working with him.",
    photo: umang,
  },
  {
    name: "Pinky Mittal",
    role: "Content Creator & Mom",
    quote:
      "Leadership, I assumed, lived somewhere distant — in boardrooms, in titles. Gaurav Sir brought it back to where it belongs: in small decisions, in how you carry yourself, in how you treat others. The clarity I've gained isn't just professional. It's permanent.",
    photo: pinky,
  },
  {
    name: "Yash Jain",
    role: "IIM Shillong convert",
    quote:
      "I converted IIM Shillong, and Gaurav Sir was a big part of my journey. The mock interviews, clear tips, and honest feedback made GDPI prep so much easier. By the final day, I wasn't nervous — I was ready.",
    photo: yash,
  },
  {
    name: "Avani Chaturvedi",
    role: "India's first woman fighter pilot",
    quote:
      "Gaurav Sir inspired me to stretch my limits and believe in what once felt impossible. His words, energy, and guidance helped shape my mindset early on — pushing boundaries, staying grounded in values, and unlocking what's truly possible with the right attitude.",
    photo: avani,
  },
  {
    name: "Harshika Agarwal",
    role: "Alumna · XLRI",
    quote:
      "Sometimes all it takes is a small spark to ignite something bigger. Gaurav Sir helped me see a new world of possibilities — a turning point that shaped my journey. Every challenge became a chance to grow, and that mindset made all the difference.",
    photo: harshika,
  },
];
