// PUBLIC interface of modules/content (the FAQ and the team's contact details, docs/specs/my-dashboard.md). Pages and
// actions import only this file (never repo.ts, schema.ts).
// Reads for learners and visitors are open. Every admin function takes the session and refuses a non-admin itself, even
// if the page guard fails. Functions never throw for expected cases: they return `{ ok: true, ... }` or `{ ok: false, code }`.
// Nothing here logs text: the FAQ and contact copy is the team's, but logs carry ids only.
import { logger } from "@/lib/logger";
import type { SessionView } from "@/modules/auth/service";
import { contactIsEmpty, moveId, validateContact, validateFaq } from "./rules";
import * as repo from "./repo";
import type { ContactInfo, ContentResult, FaqInput, FaqItem } from "./types";

export type { ContactInfo, ContentErrorCode, ContentResult, ContentRuleError, FaqInput, FaqItem } from "./types";
export {
  CONTACT_EMAIL_MAX,
  CONTACT_HOURS_MAX,
  CONTACT_NOTE_MAX,
  CONTACT_PHONE_MAX,
  CONTENT_ERROR_CODES,
  FAQ_ANSWER_MAX,
  FAQ_QUESTION_MAX,
} from "./types";
export { contactIsEmpty } from "./rules";

type AdminSession = Pick<SessionView, "role" | "userId">;
const isAdmin = (session: AdminSession) => session.role === "admin";

const toItem = (row: repo.FaqRow): FaqItem => ({
  id: row.id,
  question: row.question,
  answer: row.answer,
  position: row.position,
  visible: row.visible,
});

const toContact = (row: repo.ContactRow): ContactInfo => ({
  email: row.email,
  phone: row.phone,
  hours: row.hours,
  note: row.note,
});

// ---- Public reads ----------------------------------------------------------------------------------------------

/** The questions learners see: visible ones, in the admin's order. */
export async function listFaq(): Promise<FaqItem[]> {
  return (await repo.listFaqRows({ visibleOnly: true })).map(toItem);
}

/** The team's contact details, or null when none are set (the page then hides the block). */
export async function getContactInfo(): Promise<ContactInfo | null> {
  const row = await repo.getContactRow();
  const contact = row ? toContact(row) : null;
  return contactIsEmpty(contact) ? null : contact;
}

// ---- Admin: FAQ ------------------------------------------------------------------------------------------------

/** Every item (hidden ones too), in order, for the admin list. */
export async function adminListFaq(session: AdminSession): Promise<ContentResult<{ items: FaqItem[] }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  return { ok: true, items: (await repo.listFaqRows({ visibleOnly: false })).map(toItem) };
}

export async function createFaq(session: AdminSession, input: FaqInput): Promise<ContentResult<{ item: FaqItem }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const checked = validateFaq(input);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const row = await repo.insertFaq(checked.faq);
  logger.info("faq created", { faqId: row.id, adminId: session.userId });
  return { ok: true, item: toItem(row) };
}

export async function updateFaq(
  session: AdminSession,
  id: string,
  input: FaqInput,
): Promise<ContentResult<{ item: FaqItem }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const checked = validateFaq(input);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const row = await repo.updateFaqRow(id, checked.faq);
  if (!row) return { ok: false, code: "not_found" };
  logger.info("faq updated", { faqId: id, adminId: session.userId });
  return { ok: true, item: toItem(row) };
}

export async function setFaqVisible(
  session: AdminSession,
  id: string,
  visible: boolean,
): Promise<ContentResult<{ item: FaqItem }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const row = await repo.setFaqVisibleRow(id, visible);
  if (!row) return { ok: false, code: "not_found" };
  logger.info("faq visibility changed", { faqId: id, visible, adminId: session.userId });
  return { ok: true, item: toItem(row) };
}

export async function deleteFaq(session: AdminSession, id: string): Promise<ContentResult> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  if (!(await repo.deleteFaqRow(id))) return { ok: false, code: "not_found" };
  logger.info("faq deleted", { faqId: id, adminId: session.userId });
  return { ok: true };
}

/** One place up or down. At the top or bottom it does nothing and still answers ok. */
export async function moveFaq(session: AdminSession, id: string, direction: "up" | "down"): Promise<ContentResult> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const found = await repo.reorderFaq(id, (ids) => moveId(ids, id, direction));
  return found ? { ok: true } : { ok: false, code: "not_found" };
}

// ---- Admin: contact details ------------------------------------------------------------------------------------

/** The row as saved (all fields null before the first save), for the admin form. */
export async function getContactSettings(session: AdminSession): Promise<ContentResult<{ contact: ContactInfo }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const row = await repo.getContactRow();
  return { ok: true, contact: row ? toContact(row) : { email: null, phone: null, hours: null, note: null } };
}

/** Saves the one row (last save wins). Every field is optional; an empty one is stored as null. */
export async function saveContactInfo(
  session: AdminSession,
  input: ContactInfo,
): Promise<ContentResult<{ contact: ContactInfo }>> {
  if (!isAdmin(session)) return { ok: false, code: "forbidden" };
  const checked = validateContact(input);
  if (!checked.ok) return { ok: false, code: "invalid_input", reason: checked.reason };
  const row = await repo.upsertContactRow({ ...checked.contact, updatedBy: session.userId });
  logger.info("support contact saved", { adminId: session.userId });
  return { ok: true, contact: toContact(row) };
}
