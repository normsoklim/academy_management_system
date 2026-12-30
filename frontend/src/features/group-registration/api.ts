import { apiFetch } from "@/lib/api/client";
import type { Quote } from "@/lib/api/phase2";

import type { GroupInput } from "./schema";

export type GroupResult = {
  id: string;
  status: "awaiting_payment" | "paid" | "quote_requested";
  quote: Quote | null;
  holdUntil: string | null;
  /** For the organizer only. Null when nothing is due or a quote was asked for. */
  payToken: string | null;
};

export const registerGroup = (input: GroupInput & { locale: string }) =>
  apiFetch<GroupResult>("/group-registrations", { method: "POST", body: JSON.stringify(input) });

export const groupHref = (code?: string) =>
  code ? `/enroll/group?course=${encodeURIComponent(code)}` : "/enroll/group";
