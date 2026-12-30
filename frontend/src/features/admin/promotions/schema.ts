import { z } from "zod";

import { CATEGORY_CODES, type CategoryCode } from "@/components/ui/category-badge";

// P2.4: PromotionInput and the price check request, shared by the forms and the mock API.
// Error `message` values are keys under Admin.promotions.errors.
export const PROMOTION_TYPES = ["early_bird", "fifty_off", "buy_one_get_one", "group"] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

/** The types that can cover an online course (D17, P3.2-06). */
export const coversOnline = (type: PromotionType) => type === "early_bird" || type === "fifty_off";

export const DEFAULT_TIERS = [
  { minAttendees: 2, maxAttendees: 4, percentOff: 5 },
  { minAttendees: 5, maxAttendees: 9, percentOff: 10 },
  { minAttendees: 10, maxAttendees: 19, percentOff: 15 },
];

/** A datetime-local value (read as Cambodia time) or an ISO timestamp with an offset. */
const dateTime = (error: string) =>
  z
    .string({ error })
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/, error)
    .transform((value) => (/(Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}:00+07:00`))
    .refine((value) => !Number.isNaN(Date.parse(value)), error);

const whole = (value: number | null, min: number, max: number) =>
  value !== null && Number.isInteger(value) && value >= min && value <= max;

export const promotionSchema = z
  .object({
    type: z.enum(PROMOTION_TYPES, { error: "typeInvalid" }),
    name: z.string({ error: "nameRequired" }).trim().min(1, "nameRequired").max(100, "nameTooLong"),
    percentOff: z.number({ error: "percentInvalid" }).nullable(),
    tiers: z
      .array(
        z.object({
          minAttendees: z.number().nullable(),
          maxAttendees: z.number().nullable(),
          percentOff: z.number().nullable(),
        }),
        { error: "tiersInvalid" },
      )
      .nullable(),
    startsAt: dateTime("startsAtInvalid"),
    endsAt: dateTime("endsAtInvalid"),
    courseCodes: z.array(z.string(), { error: "coursesInvalid" }),
    categories: z.array(z.enum(CATEGORY_CODES as [CategoryCode, ...CategoryCode[]]), {
      error: "coursesInvalid",
    }),
    freeCourseCodes: z.array(z.string(), { error: "coursesInvalid" }),
    maxUses: z.number({ error: "maxUsesInvalid" }).nullable(),
    enabled: z.boolean(),
  })
  .superRefine((p, ctx) => {
    const fail = (field: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [field], message });
    if (Date.parse(p.endsAt) <= Date.parse(p.startsAt)) fail("endsAt", "endsBeforeStart");
    if (p.courseCodes.length + p.categories.length === 0) fail("courseCodes", "coursesRequired");
    if (p.maxUses !== null && !whole(p.maxUses, 1, 1_000_000)) fail("maxUses", "maxUsesInvalid");
    if (p.type === "early_bird" && !whole(p.percentOff, 1, 99))
      fail("percentOff", "percentInvalid");
    if (p.type === "buy_one_get_one" && p.freeCourseCodes.length === 0)
      fail("freeCourseCodes", "freeCoursesRequired");
    if (p.type === "group") {
      // Ascending, not overlapping, 2 to 19 attendees (20 or more is a quote request).
      let previous = 1;
      const ok = (p.tiers ?? []).every((tier) => {
        const fine =
          whole(tier.minAttendees, previous + 1, 19) &&
          whole(tier.maxAttendees, tier.minAttendees!, 19) &&
          whole(tier.percentOff, 1, 99);
        previous = tier.maxAttendees ?? 19;
        return fine;
      });
      if (!p.tiers?.length || !ok) fail("tiers", "tiersInvalid");
    }
  })
  // Fields that do not belong to the type are dropped, so hidden form values never get saved.
  .transform((p) => ({
    ...p,
    percentOff: p.type === "fifty_off" ? 50 : p.type === "early_bird" ? p.percentOff : null,
    tiers:
      p.type === "group"
        ? (p.tiers as { minAttendees: number; maxAttendees: number; percentOff: number }[])
        : null,
    freeCourseCodes: p.type === "buy_one_get_one" ? p.freeCourseCodes : [],
  }));

export type PromotionFormValues = z.input<typeof promotionSchema>;
export type PromotionInput = z.output<typeof promotionSchema>;

export const simulateSchema = z.object({
  courseCode: z.string({ error: "courseRequired" }).min(1, "courseRequired"),
  attendeeCount: z
    .number({ error: "attendeeCountInvalid" })
    .int("attendeeCountInvalid")
    .min(1, "attendeeCountInvalid"),
  freeCourseCode: z.string().optional(),
  asMember: z.boolean(),
  at: dateTime("atInvalid"),
});
export type SimulateInput = z.input<typeof simulateSchema>;

/** The price check request, or "" while the form is incomplete. Parsed, so `at` carries +07:00. */
export function simulateBody(values: SimulateInput) {
  const { success, data } = simulateSchema.safeParse(values);
  return success
    ? JSON.stringify({ ...data, freeCourseCode: data.freeCourseCode || undefined })
    : "";
}

/** Published courses, plus saved codes: an unlisted checkbox would silently drop its code. */
export function courseChoices<C extends { code: string; status: string }>(
  courses: C[],
  saved: string[],
) {
  const listed = courses.filter((c) => c.status === "published" || saved.includes(c.code));
  const gone = [...new Set(saved)].filter((code) => !courses.some((c) => c.code === code));
  return [
    ...listed.map((course) => ({ code: course.code, course })),
    ...gone.map((code) => ({ code, course: undefined })),
  ];
}
