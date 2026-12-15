import type { LucideIcon, LucideProps } from "lucide-react";
import { Brain, ChartColumn, Code, Landmark, Leaf, Megaphone, MessageCircle, PenTool } from "lucide-react";
import type { CourseCategory } from "@/modules/catalog/courses";

/** Pastel band colour per category (V5 course card, and the cover tile in the report). Tokens only. */
export const bandTone: Record<CourseCategory, string> = {
  Data: "bg-brand-100",
  Design: "bg-sun-200",
  Technology: "bg-brand-50",
  Business: "bg-sun-100",
  Marketing: "bg-sun-200",
  Finance: "bg-brand-100",
  Communication: "bg-brand-50",
  Sustainability: "bg-sun-100",
};

/** A real course has no icon of its own: it takes one from its category. A sample course keeps its own (courses.ts). */
export const categoryIcon: Record<CourseCategory, LucideIcon> = {
  Data: ChartColumn,
  Design: PenTool,
  Technology: Code,
  Business: Brain,
  Marketing: Megaphone,
  Finance: Landmark,
  Communication: MessageCircle,
  Sustainability: Leaf,
};

/** Falls back to Business for a category this build does not know (a new category added in the admin later). */
export const toneOf = (category: string | null): string => bandTone[category as CourseCategory] ?? bandTone.Business;
/** The icon of a category (a generic one for a category this build does not know). */
export function CategoryIcon({ category, ...props }: { category: string | null } & LucideProps) {
  const Icon: LucideIcon = categoryIcon[category as CourseCategory] ?? categoryIcon.Business;
  return <Icon {...props} />;
}
