import { apiFetch } from "@/lib/api/client";
import type { Quote } from "@/lib/api/phase2";
import type { z } from "zod";

import { promotionSchema, type PromotionInput, type simulateSchema } from "./schema";

export type PromotionState = "scheduled" | "running" | "ended" | "disabled";
export type Promotion = PromotionInput & {
  id: string;
  state: PromotionState;
  usedCount: number;
  createdAt: string;
  updatedAt: string;
};

const path = (id: string) => `/promotions/${encodeURIComponent(id)}`;
type One = { promotion: Promotion };

export const getPromotions = () => apiFetch<{ promotions: Promotion[] }>("/promotions");
export const getPromotion = (id: string) => apiFetch<One>(path(id));
export const createPromotion = (input: PromotionInput) =>
  apiFetch<One>("/promotions", { method: "POST", body: JSON.stringify(input) });
export const updatePromotion = (id: string, input: PromotionInput) =>
  apiFetch<One>(path(id), { method: "PATCH", body: JSON.stringify(input) });
/** PATCH replaces the whole input; parsing drops the read-only fields. */
export const setPromotionEnabled = (promotion: Promotion, enabled: boolean) =>
  updatePromotion(promotion.id, promotionSchema.parse({ ...promotion, enabled }));
export const deletePromotion = (id: string) => apiFetch<null>(path(id), { method: "DELETE" });
export const simulatePrice = (input: z.output<typeof simulateSchema>) =>
  apiFetch<{ quote: Quote }>("/promotions/simulate", {
    method: "POST",
    body: JSON.stringify(input),
  });
