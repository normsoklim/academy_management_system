import { z } from "zod";

import { cambodiaDay } from "../registrations/rules";

/** Contract rule: trimmed, 1 to 300 characters. Used by the form and the mock. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1, "reasonRequired").max(300, "reasonTooLong"),
});
export type ReasonInput = z.infer<typeof reasonSchema>;

/** Gives a course by hand. `until` is the last day in Cambodia; null has no end. */
export const giveSchema = reasonSchema.extend({
  studentId: z.string().regex(/^STU-\d{4}-\d{5}$/, "studentRequired"),
  courseCode: z.string().min(1, "courseRequired"),
  until: z.iso
    .date("untilRequired")
    .refine((day) => day >= cambodiaDay(new Date().toISOString()), "untilPast")
    .nullable(),
});
export type GiveInput = z.infer<typeof giveSchema>;
