import { z } from "zod";

import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { Settings } from "@/features/admin/settings/schema";
import { apiFetch } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";

// Discount codes: types, the new-code form schema (also used by the mock) and API calls.
// Error `message` values are keys under Admin.promotions.codes.errors.
export const CODE_SCOPES = ["all", "ai", "law", "webinars", "bus_hr"] as const;
export type CodeScope = (typeof CODE_SCOPES)[number];
export const CODE_STATUSES = ["live", "scheduled", "paused", "draft", "ended"] as const;
export type CodeStatus = (typeof CODE_STATUSES)[number];
export type CodeAction = "pause" | "resume" | "stop" | "schedule";

export type PromoCode = {
  code: string;
  percentOff: number | null;
  amountOffCents: number | null;
  scope: CodeScope;
  /** Cambodia calendar days; the last day is included. */
  startsOn: string | null;
  endsOn: string | null;
  maxUses: number | null;
  usedCount: number;
  status: CodeStatus;
};
export type PromoCodeList = {
  promoCodes: PromoCode[];
  /** The always-on discounts, set in Settings. */
  standing: Pick<Settings, "memberPercent" | "earlyBirdPercent" | "earlyBirdDays" | "groupTiers">;
  summary: { since: string; uses: number; discountGivenCents: number };
};

const day = (error: string) => z.iso.date({ error });
const whole = (value: number | null, max: number) =>
  value !== null && Number.isInteger(value) && value >= 1 && value <= max;

export const promoCodeSchema = z
  .object({
    code: z
      .string({ error: "codeInvalid" })
      .trim()
      .toUpperCase()
      .min(1, "codeRequired")
      .regex(/^[A-Z0-9]{3,20}$/, "codeInvalid"),
    percentOff: z.number({ error: "amountInvalid" }).nullable(),
    amountOffCents: z.number({ error: "amountInvalid" }).nullable(),
    scope: z.enum(CODE_SCOPES, { error: "scopeInvalid" }),
    startsOn: day("datesRequired"),
    endsOn: day("datesRequired"),
    maxUses: z.number({ error: "maxUsesInvalid" }).nullable(),
  })
  .superRefine(
    (c, ctx) => {
      const fail = (field: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [field], message });
      const percent = c.percentOff !== null;
      if (percent === (c.amountOffCents !== null)) fail("percentOff", "amountInvalid");
      else if (percent && !whole(c.percentOff, 100)) fail("percentOff", "amountInvalid");
      else if (!percent && !whole(c.amountOffCents, 1_000_000))
        fail("amountOffCents", "amountInvalid");
      if (c.endsOn < c.startsOn) fail("endsOn", "endsBeforeStart");
      else if (c.endsOn < cambodiaDay(new Date().toISOString())) fail("endsOn", "endsInPast");
      if (c.maxUses !== null && !whole(c.maxUses, 1_000_000)) fail("maxUses", "maxUsesInvalid");
    },
    // Also when a field already failed, so the form can show every mistake at once.
    { when: ({ value }) => typeof value === "object" && value !== null },
  );
export type PromoCodeInput = z.output<typeof promoCodeSchema>;

/** "$5" or "$4.50". */
export const usd = (cents: number) => formatCents(cents).replace(/\.00$/, "");

const PATH = "/promo-codes";
export const getPromoCodes = () => apiFetch<PromoCodeList>(PATH);
export const createPromoCode = (input: PromoCodeInput) =>
  apiFetch<{ promoCode: PromoCode }>(PATH, { method: "POST", body: JSON.stringify(input) });
export const changePromoCode = (code: string, action: CodeAction) =>
  apiFetch<{ promoCode: PromoCode }>(`${PATH}/${encodeURIComponent(code)}/${action}`, {
    method: "POST",
  });

export type CheckInput = {
  isMember: boolean;
  earlyBird: boolean;
  attendeeCount: number;
  code: string | null;
};
export type CheckSource = "member" | "early_bird" | "group" | "code";
export type PriceCheckResult = {
  coursePriceCents: number;
  totalCents: number;
  /** Largest first. Only the first one applies. */
  lines: { source: CheckSource; amountCents: number; applied: boolean }[];
  /** The code that was entered, or null. A code that is not live gives no line. */
  code: { code: string; status: CodeStatus } | null;
};
export const checkPrice = (input: CheckInput) =>
  apiFetch<{ check: PriceCheckResult }>(`${PATH}/check`, {
    method: "POST",
    body: JSON.stringify(input),
  });
