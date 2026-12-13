// SAMPLE CONTENT (D92). Everything in this file is made up so the screens can match the V5 design before the real
// content exists. Each item is replaced or removed before launch (E14-S5); search for `samples` to find every use.
// Never put real personal data here. The offer bar is no longer sample content: an admin sets it (D108).

// ---- Home page (V5-Home) ----

/** Launch-offer pill in the hero. Display only: the real price is an open client input (D92). */
export const sampleLaunchOffer = { label: "Launch offer", before: "₹999", free: "FREE", after: "for a limited time" };

/** Career coach card. Invented person and claims: needs the client's real coach and call terms (D92). */
export const sampleCoach = {
  name: "Gaurav Sharma",
  initials: "GS",
  role: "Career coach",
  chips: ["Free 15-min call", "English or Hindi", "Replies within a day"],
};

/**
 * Intro line of the guide in the hero preview card. The question and quick replies after it come from the question set
 * (`getHomeQuestion`, D87); only this sentence is page copy.
 */
export const sampleChatPreview = {
  intro: "I'll ask a few questions, build your career report and suggest courses that fit you.",
};
