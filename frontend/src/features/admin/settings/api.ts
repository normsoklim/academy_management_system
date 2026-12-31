import { apiFetch } from "@/lib/api/client";
import type { Person } from "@/lib/api/phase2";

import type { PlanPriceInput, Settings } from "./schema";

export type SettingsResponse = {
  settings: Settings;
  updatedAt: string | null;
  updatedBy: Person | null;
};
export type PlanPrice = { priceCents: number; effectiveFrom: string; createdBy: Person };
export type PlanResponse = {
  plan: { name: string; interval: "month"; prices: PlanPrice[] };
};

export const getSettings = () => apiFetch<SettingsResponse>("/settings");
export const updateSettings = (input: Partial<Settings>) =>
  apiFetch<SettingsResponse>("/settings", { method: "PATCH", body: JSON.stringify(input) });

/** What is sold by the month, with a price that applies from a date. */
export type Plan = "membership" | "learningPass";
const PLAN_PATH = { membership: "/subscription-plans", learningPass: "/learning-pass-plan" };
export const getPlan = (plan: Plan) => apiFetch<PlanResponse>(PLAN_PATH[plan]);
export const addPlanPrice = (plan: Plan, input: PlanPriceInput) =>
  apiFetch<PlanResponse>(`${PLAN_PATH[plan]}/prices`, {
    method: "POST",
    body: JSON.stringify(input),
  });
