import { z } from "zod";

// GET/PATCH /api/admin/settings and the plan price, used by the forms and the mock.
const whole = (min: number, max: number, key = "settingInvalid") =>
  z.number({ error: key }).int(key).min(min, key).max(max, key);

export const completionRulesSchema = z
  .object(
    {
      minAttendance: whole(0, 100, "minAttendanceInvalid"),
      assessment: z.enum(["none", "pass_fail", "score"], { error: "assessmentInvalid" }),
      passMark: whole(0, 100, "passMarkInvalid").nullable(),
    },
    { error: "settingInvalid" },
  )
  .refine((r) => (r.assessment === "score") === (r.passMark !== null), {
    path: ["passMark"],
    error: "passMarkInvalid",
  });

const text = z.string({ error: "required" }).trim().min(1, "required").max(200, "tooLong");
export const academySchema = z.object(
  {
    name: text,
    email: z.email({ error: "emailInvalid" }),
    phone: text,
    timeZone: text,
    address: text,
    openingHours: text,
    languages: text,
  },
  { error: "settingInvalid" },
);

export const NOTIFICATIONS = [
  { key: "registrationReceived", to: "student" },
  { key: "seatConfirmed", to: "student" },
  { key: "proofRejected", to: "student" },
  { key: "batchReminder", to: "student" },
  { key: "newRegistration", to: "coordinator" },
  { key: "newProof", to: "finance" },
] as const;
export type NotificationKey = (typeof NOTIFICATIONS)[number]["key"];
const flag = z.boolean({ error: "settingInvalid" });
const notificationsSchema = z.object(
  Object.fromEntries(NOTIFICATIONS.map((n) => [n.key, flag])) as Record<
    NotificationKey,
    typeof flag
  >,
  { error: "settingInvalid" },
);

/** Sizes are people; a null `max` is open ended, a null `percent` is a custom quote. */
const groupTiersSchema = z.array(
  z.object({
    min: whole(2, 1000),
    max: whole(2, 1000).nullable(),
    percent: whole(0, 100).nullable(),
  }),
  { error: "settingInvalid" },
);

export const settingsSchema = z.object({
  academy: academySchema,
  memberPercent: whole(0, 100, "percentInvalid"),
  earlyBirdPercent: whole(0, 100, "percentInvalid"),
  earlyBirdDays: whole(0, 365, "daysInvalid"),
  groupTiers: groupTiersSchema,
  notifications: notificationsSchema,
  discountStacking: z.boolean({ error: "settingInvalid" }),
  khqrHoldMinutes: whole(5, 120),
  transferHoldHours: whole(1, 168),
  membershipGraceDays: whole(0, 30),
  defaultCompletionRules: completionRulesSchema,
});
export type Settings = z.infer<typeof settingsSchema>;

export const generalSchema = settingsSchema.pick({ academy: true });
export const rulesSchema = settingsSchema.pick({
  khqrHoldMinutes: true,
  transferHoldHours: true,
  membershipGraceDays: true,
  defaultCompletionRules: true,
});

/** A number typed with its unit, such as "10%"; NaN (rejected by the schema) for anything else. */
const typed = (pattern: RegExp) =>
  z.string().transform((value) => Number(pattern.exec(value.trim())?.[1] ?? NaN));
const percent = typed(/^(\d{1,3})\s*%?$/).pipe(settingsSchema.shape.memberPercent);
export const pricingSchema = z.object({
  discountStacking: settingsSchema.shape.discountStacking,
  memberPercent: percent,
  earlyBirdPercent: percent,
  earlyBirdDays: typed(/^(\d{1,3})(?:\s*days? before the batch starts)?$/i).pipe(
    settingsSchema.shape.earlyBirdDays,
  ),
});

/** The calendar day in Asia/Phnom_Penh, as YYYY-MM-DD. */
export const phnomPenhDay = (date: Date | string = new Date()) =>
  new Date(date).toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });

export const planPriceSchema = z.object({
  priceCents: z.number({ error: "priceInvalid" }).int("priceInvalid").positive("priceInvalid"),
  effectiveFrom: z
    .string({ error: "effectiveFromInvalid" })
    .refine((day) => z.iso.date().safeParse(day).success && day >= phnomPenhDay(), {
      error: "effectiveFromInvalid",
    }),
});
export type PlanPriceInput = z.infer<typeof planPriceSchema>;

/** Dollars as typed to whole cents; NaN (rejected by the schema) for anything else. */
export const dollarsToCents = (value: unknown) =>
  typeof value === "number"
    ? value
    : /^\d{1,7}(\.\d{1,2})?$/.test(String(value).trim())
      ? Math.round(Number(value) * 100)
      : NaN;

/** `prices` is newest first, so the first one that has started is the current price. */
export function priceStatuses(prices: { effectiveFrom: string }[], today: string) {
  const current = prices.findIndex((p) => p.effectiveFrom <= today);
  return prices.map((p, i) =>
    p.effectiveFrom > today ? "scheduled" : i === current ? "current" : "past",
  );
}
