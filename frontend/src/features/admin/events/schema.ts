import { z } from "zod";

import { COURSE_CATEGORIES } from "../courses/code";
import {
  isIsoDateTime,
  isLocalDateTime,
  isoToLocalInput,
  localInputToIso,
} from "../courses/schema";

// T5.8a: Admin event form validation. Error `message` values are keys under
// Admin.events.form.errors; the form translates them.
export const eventFieldErrorKeys = [
  "titleRequired",
  "titleTooLong",
  "categoryInvalid",
  "typeRequired",
  "typeTooLong",
  "startsAtInvalid",
  "endsAtInvalid",
  "endsBeforeStart",
  "venueRequired",
  "venueTooLong",
  "summaryRequired",
  "summaryTooLong",
  "descriptionRequired",
  "descriptionTooLong",
  "invalid",
] as const;

const fields = {
  title: z.string().trim().min(1, "titleRequired").max(120, "titleTooLong"),
  category: z.enum(COURSE_CATEGORIES, { error: "categoryInvalid" }),
  type: z.string().trim().min(1, "typeRequired").max(40, "typeTooLong"),
  venue: z.string().trim().min(1, "venueRequired").max(160, "venueTooLong"),
  summary: z.string().trim().min(1, "summaryRequired").max(300, "summaryTooLong"),
};

const MAX_PARAGRAPHS = 10;
const MAX_PARAGRAPH_LENGTH = 2000;

/** API request shape: dates are ISO 8601 with offset, description is a list of paragraphs. */
export const eventRequestSchema = z
  .object({
    ...fields,
    startsAt: z.string().trim().refine(isIsoDateTime, "startsAtInvalid"),
    endsAt: z.string().trim().refine(isIsoDateTime, "endsAtInvalid"),
    description: z
      .array(z.string().trim().min(1).max(MAX_PARAGRAPH_LENGTH, "descriptionTooLong"))
      .min(1, "descriptionRequired")
      .max(MAX_PARAGRAPHS, "descriptionTooLong"),
  })
  .superRefine((data, ctx) => {
    if (
      isIsoDateTime(data.startsAt) &&
      isIsoDateTime(data.endsAt) &&
      Date.parse(data.endsAt) <= Date.parse(data.startsAt)
    ) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "endsBeforeStart" });
    }
  });
export type EventRequestInput = z.infer<typeof eventRequestSchema>;

/** Paragraphs are separated by a blank line. */
export const descriptionParagraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** Form shape: datetime-local strings (Cambodia time) and one description textarea. */
export const eventFormSchema = z
  .object({
    ...fields,
    startsAt: z.string().trim().refine(isLocalDateTime, "startsAtInvalid"),
    endsAt: z.string().trim().refine(isLocalDateTime, "endsAtInvalid"),
    description: z.string(),
  })
  .superRefine((data, ctx) => {
    const paragraphs = descriptionParagraphs(data.description);
    if (paragraphs.length === 0) {
      ctx.addIssue({ code: "custom", path: ["description"], message: "descriptionRequired" });
    } else if (
      paragraphs.length > MAX_PARAGRAPHS ||
      paragraphs.some((p) => p.length > MAX_PARAGRAPH_LENGTH)
    ) {
      ctx.addIssue({ code: "custom", path: ["description"], message: "descriptionTooLong" });
    }
    if (
      isLocalDateTime(data.startsAt) &&
      isLocalDateTime(data.endsAt) &&
      data.endsAt.slice(0, 16) <= data.startsAt.slice(0, 16)
    ) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "endsBeforeStart" });
    }
  });
export type EventFormInput = z.infer<typeof eventFormSchema>;

export const eventToForm = (event: EventRequestInput): EventFormInput => ({
  title: event.title,
  category: event.category,
  type: event.type,
  venue: event.venue,
  summary: event.summary,
  startsAt: isoToLocalInput(event.startsAt),
  endsAt: isoToLocalInput(event.endsAt),
  description: event.description.join("\n\n"),
});

export const formToEventRequest = (form: EventFormInput): EventRequestInput => ({
  title: form.title.trim(),
  category: form.category,
  type: form.type.trim(),
  venue: form.venue.trim(),
  summary: form.summary.trim(),
  startsAt: localInputToIso(form.startsAt.trim()),
  endsAt: localInputToIso(form.endsAt.trim()),
  description: descriptionParagraphs(form.description),
});
