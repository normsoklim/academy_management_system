import { z } from "zod";

import { isIsoDateTime } from "../courses/schema";

// Shared by the batch forms and the API mocks. Messages are keys under Admin.batches.errors.
// The forms hold local Cambodia times and convert them with localInputToIso before checking.
const iso = (key: string) => z.string().trim().refine(isIsoDateTime, key);
const meetingUrl = z
  .url({ protocol: /^https$/, error: "meetingUrlInvalid" })
  .max(500, "meetingUrlInvalid")
  .nullable();
const location = z.string().trim().max(200, "locationTooLong").nullable();
const topic = z.string().trim().max(150, "topicTooLong");
const day = z.iso.date("dateInvalid");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "timeInvalid");

type Issues = { addIssue: (issue: { code: "custom"; path: string[]; message: string }) => void };
const issue = (ctx: Issues, field: string, message: string) =>
  ctx.addIssue({ code: "custom", path: [field], message });

export const batchSchema = z
  .object({
    startsAt: iso("startsAtInvalid"),
    endsAt: iso("endsAtInvalid"),
    deadline: iso("deadlineInvalid"),
    capacity: z
      .number({ error: "capacityInvalid" })
      .int("capacityInvalid")
      .min(1, "capacityInvalid")
      .max(5000, "capacityInvalid"),
    venue: z.string().trim().min(1, "venueRequired").max(200, "venueTooLong"),
    meetingUrl,
  })
  .superRefine((b, ctx) => {
    if (Date.parse(b.endsAt) <= Date.parse(b.startsAt)) issue(ctx, "endsAt", "endsAtBeforeStart");
    if (Date.parse(b.deadline) > Date.parse(b.startsAt))
      issue(ctx, "deadline", "deadlineAfterStart");
  });
export type BatchInput = z.infer<typeof batchSchema>;

export const sessionSchema = z
  .object({
    startsAt: iso("startsAtInvalid"),
    endsAt: iso("endsAtInvalid"),
    topic,
    location,
    meetingUrl,
  })
  .superRefine((s, ctx) => {
    if (Date.parse(s.endsAt) <= Date.parse(s.startsAt)) issue(ctx, "endsAt", "endsBeforeStart");
  });
export type SessionInput = z.infer<typeof sessionSchema>;

/** Weekdays are 1 (Monday) to 7 (Sunday); times and days are in Cambodia. */
export const generateSchema = z
  .object({
    weekdays: z.array(z.number().int().min(1).max(7)).min(1, "weekdaysRequired"),
    startTime: time,
    endTime: time,
    from: day,
    to: day,
    topic,
    location,
    meetingUrl,
    replace: z.boolean(),
  })
  .superRefine((g, ctx) => {
    if (g.endTime <= g.startTime) issue(ctx, "endTime", "endsBeforeStart");
    if (g.to < g.from) issue(ctx, "to", "dateInvalid");
  });
export type GenerateInput = z.infer<typeof generateSchema>;

/** Every field-error key the batch API may return, for the forms to translate. */
export const batchErrorKeys = [
  "startsAtInvalid",
  "endsAtInvalid",
  "endsAtBeforeStart",
  "endsBeforeStart",
  "deadlineInvalid",
  "deadlineAfterStart",
  "capacityInvalid",
  "venueRequired",
  "venueTooLong",
  "meetingUrlInvalid",
  "locationTooLong",
  "topicTooLong",
  "outsideBatch",
  "weekdaysRequired",
  "timeInvalid",
  "dateInvalid",
  "reasonRequired",
  "reasonTooLong",
  "trainerInvalid",
  "batchInvalid",
] as const;
