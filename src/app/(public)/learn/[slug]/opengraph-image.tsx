import { shareCard, SHARE_CARD_SIZE, SHARE_CARD_TYPE } from "@/components/og/share-card";
import { brand } from "@/config/brand";
import { getCourseSummary } from "@/modules/catalog/service";

// The share picture of one course (E2-S6): its title on the brand card. It is drawn, not the uploaded cover, because a cover
// link is signed and expires within the hour, and a chat app keeps a preview for much longer than that.
export const alt = `${brand.name} course`;
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseSummary(slug);
  // A draft's name must not leak through its picture, so anything not published gets the plain brand card.
  if (!course || course.state !== "published") {
    return shareCard({ eyebrow: "Self-paced course", headline: `Learn with ${brand.name}`, footer: brand.tagline });
  }
  return shareCard({
    eyebrow: `${course.category} · ${course.level}`,
    headline: course.title,
    footer: `${course.lessonCount} lessons · ${course.hours} hours · ${brand.name}`,
  });
}
