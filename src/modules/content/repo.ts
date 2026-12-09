// Database access for the help content. Only service.ts imports this file.
import { asc, eq, max } from "drizzle-orm";
import { db } from "@/lib/db";
import { faqItems, supportContact } from "./schema";

export type FaqRow = typeof faqItems.$inferSelect;
export type ContactRow = typeof supportContact.$inferSelect;

export async function listFaqRows(opts: { visibleOnly: boolean }): Promise<FaqRow[]> {
  const query = db.select().from(faqItems);
  const rows = opts.visibleOnly ? query.where(eq(faqItems.visible, true)) : query;
  return rows.orderBy(asc(faqItems.position), asc(faqItems.createdAt));
}

/** New items go to the end. Two admins adding at once may share a position; the next move or delete renumbers. */
export async function insertFaq(row: { question: string; answer: string }): Promise<FaqRow> {
  const [top] = await db.select({ value: max(faqItems.position) }).from(faqItems);
  const [created] = await db
    .insert(faqItems)
    .values({ ...row, position: (top?.value ?? 0) + 1 })
    .returning();
  return created!;
}

export async function updateFaqRow(id: string, row: { question: string; answer: string }): Promise<FaqRow | undefined> {
  const [updated] = await db
    .update(faqItems)
    .set({ ...row, updatedAt: new Date() })
    .where(eq(faqItems.id, id))
    .returning();
  return updated;
}

export async function setFaqVisibleRow(id: string, visible: boolean): Promise<FaqRow | undefined> {
  const [updated] = await db
    .update(faqItems)
    .set({ visible, updatedAt: new Date() })
    .where(eq(faqItems.id, id))
    .returning();
  return updated;
}

/** Deletes one item and closes the gap, in one transaction. Returns false when there was no such item. */
export async function deleteFaqRow(id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const deleted = await tx.delete(faqItems).where(eq(faqItems.id, id)).returning({ id: faqItems.id });
    if (deleted.length === 0) return false;
    const rest = await tx
      .select({ id: faqItems.id })
      .from(faqItems)
      .orderBy(asc(faqItems.position), asc(faqItems.createdAt));
    for (const [i, row] of rest.entries()) {
      await tx
        .update(faqItems)
        .set({ position: i + 1 })
        .where(eq(faqItems.id, row.id));
    }
    return true;
  });
}

/**
 * Applies a new order to ALL items in one transaction. `reorder` gets the current ids in order and returns the new
 * order, so the move is computed on rows that are locked against a second admin moving at the same moment.
 * Returns false when `id` is not an item.
 */
export async function reorderFaq(id: string, reorder: (ids: string[]) => string[]): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: faqItems.id })
      .from(faqItems)
      .orderBy(asc(faqItems.position), asc(faqItems.createdAt))
      .for("update");
    const ids = rows.map((r) => r.id);
    if (!ids.includes(id)) return false;
    for (const [i, rowId] of reorder(ids).entries()) {
      await tx
        .update(faqItems)
        .set({ position: i + 1 })
        .where(eq(faqItems.id, rowId));
    }
    return true;
  });
}

export async function countFaq(): Promise<number> {
  return (await db.select({ id: faqItems.id }).from(faqItems).limit(1)).length;
}

export async function getContactRow(): Promise<ContactRow | undefined> {
  const [row] = await db.select().from(supportContact).where(eq(supportContact.id, 1));
  return row;
}

/** Writes row 1. Two admins saving at once: the last save wins. */
export async function upsertContactRow(
  row: Pick<ContactRow, "email" | "phone" | "hours" | "note"> & { updatedBy: string },
): Promise<ContactRow> {
  const values = { ...row, updatedAt: new Date() };
  const [saved] = await db
    .insert(supportContact)
    .values({ ...values, id: 1 })
    .onConflictDoUpdate({ target: supportContact.id, set: values })
    .returning();
  return saved!;
}
