// Help content the team edits in /admin/help (docs/specs/my-dashboard.md): the FAQ and the team's contact details.
// Boundary exception, same as commerce/schema.ts: this file imports `authUser` for the foreign key ONLY.
// PII: none. The FAQ is the team's own copy; the contact row holds the team's details, never a learner's.
import { sql } from "drizzle-orm";
import { boolean, check, integer, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authUser } from "@/modules/auth/schema";

const at = (name: string) => timestamp(name, { withTimezone: true });

/** One question and its answer. `position` is 1..n over all rows (visible or not); the service keeps it gap-free. */
export const faqItems = pgTable("faq_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  question: text("question").notNull(), // plain text, 5–200 characters (rules.ts)
  answer: text("answer").notNull(), // plain text, 5–1500 characters, line breaks allowed (rules.ts)
  position: integer("position").notNull(),
  visible: boolean("visible").notNull().default(true),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

/** The team's contact details: one row only (id = 1). No row, or all fields empty = nothing shown. */
export const supportContact = pgTable(
  "support_contact",
  {
    id: smallint("id").primaryKey().default(1),
    email: text("email"),
    phone: text("phone"),
    hours: text("hours"),
    note: text("note"),
    updatedBy: text("updated_by").references(() => authUser.id, { onDelete: "set null" }),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [check("support_contact_single_row", sql`${t.id} = 1`)],
);
