import { shareCard, SHARE_CARD_SIZE, SHARE_CARD_TYPE } from "@/components/og/share-card";
import { brand } from "@/config/brand";

// The default share picture for every page that does not set its own (home, learn, discover...). E2-S6.
export const alt = `${brand.name}: career discovery and learning`;
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;

export default function Image() {
  return shareCard({
    eyebrow: `Meet ${brand.guideName}, your career guide`,
    headline: "Discover your career path. Then learn the skills to get there.",
    footer: brand.tagline,
  });
}
