import { z } from "zod";

import { enrollmentSchema } from "../enrollment/schema";

/** From this many people the price is by quote, and names are optional (proposed, D21). */
export const QUOTE_FROM = 20;

// Error `message` values are keys under Enroll.errors or GroupEnroll.errors.
const { courseCode, ...person } = enrollmentSchema.shape;
const attendeeSchema = z.object(person);

export const groupSchema = z
  .object({
    courseCode,
    organizer: attendeeSchema.omit({ position: true }),
    attendeeCount: z
      .number({ error: "attendeeCountInvalid" })
      .int("attendeeCountInvalid")
      .min(2, "attendeeCountInvalid")
      .max(999, "attendeeCountInvalid"),
    attendees: z.array(attendeeSchema),
  })
  .superRefine(({ attendeeCount, attendees }, ctx) => {
    const none = attendeeCount >= QUOTE_FROM && attendees.length === 0;
    if (!none && attendees.length !== attendeeCount)
      ctx.addIssue({ code: "custom", path: ["attendeeCount"], message: "attendeeCountInvalid" });
    const seen = new Set<string>();
    attendees.forEach(({ email }, i) => {
      const key = email.toLowerCase();
      if (key && seen.has(key))
        ctx.addIssue({
          code: "custom",
          path: ["attendees", i, "email"],
          message: "attendeeEmailDuplicate",
        });
      seen.add(key);
    });
  });

export type GroupInput = z.infer<typeof groupSchema>;
