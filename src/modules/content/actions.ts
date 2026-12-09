"use server";

// Server actions for the admin Help screens (/admin/help: FAQ and contact details). Thin: zod-validate, requireAdmin
// first, call the service (which checks the role again), return a typed `{ ok, code }`. Expected failures never throw.
import { z } from "zod";
import { guardAction } from "@/lib/guard-action";
import { requireAdmin } from "@/modules/auth/service";
import * as content from "./service";
import type { ContentResult } from "./types";

const invalid: Extract<ContentResult, { ok: false }> = { ok: false, code: "invalid_input" };
const unknown: Extract<ContentResult, { ok: false }> = { ok: false, code: "unknown" };
const guarded = <R>(name: string, run: () => Promise<R>) =>
  guardAction<R | typeof unknown>(`content.${name}`, run, unknown);

const FAQ_PATH = "/admin/help";
const CONTACT_PATH = "/admin/help/contact";

const id = z.uuid();
// Loose bounds here (stop a huge body early); the real text rules are the service's, in rules.ts.
const faqSchema = z.object({ question: z.string().max(1000), answer: z.string().max(8000) });
const contactSchema = z.object({
  email: z.string().max(500).nullable(),
  phone: z.string().max(100).nullable(),
  hours: z.string().max(500).nullable(),
  note: z.string().max(2000).nullable(),
});

export async function createFaqAction(input: unknown) {
  const parsed = faqSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded("createFaq", async () => content.createFaq(await requireAdmin(FAQ_PATH), parsed.data));
}

const updateSchema = z.object({ id, question: faqSchema.shape.question, answer: faqSchema.shape.answer });
export async function updateFaqAction(input: unknown) {
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return invalid;
  const { id: faqId, ...faq } = parsed.data;
  return guarded("updateFaq", async () => content.updateFaq(await requireAdmin(FAQ_PATH), faqId, faq));
}

const visibleSchema = z.object({ id, visible: z.boolean() });
export async function setFaqVisibleAction(input: unknown) {
  const parsed = visibleSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded("setFaqVisible", async () =>
    content.setFaqVisible(await requireAdmin(FAQ_PATH), parsed.data.id, parsed.data.visible),
  );
}

export async function deleteFaqAction(input: unknown) {
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return invalid;
  return guarded("deleteFaq", async () => content.deleteFaq(await requireAdmin(FAQ_PATH), parsed.data.id));
}

const moveSchema = z.object({ id, direction: z.enum(["up", "down"]) });
export async function moveFaqAction(input: unknown) {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded("moveFaq", async () =>
    content.moveFaq(await requireAdmin(FAQ_PATH), parsed.data.id, parsed.data.direction),
  );
}

export async function saveContactAction(input: unknown) {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return guarded("saveContact", async () => content.saveContactInfo(await requireAdmin(CONTACT_PATH), parsed.data));
}
