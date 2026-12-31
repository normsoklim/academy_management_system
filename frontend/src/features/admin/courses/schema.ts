import { z } from "zod";

import { COURSE_CATEGORIES, COURSE_LEVELS } from "./code";

// T5.4: Admin course and webinar form validation.
// Error `message` values are keys under Admin.courses.form.errors; the form translates them.

export const COURSE_MODES = ["in_person", "hybrid", "online_live"] as const;
export const COURSE_DURATION_KINDS = ["short", "long"] as const;
export const COURSE_LANGUAGES = ["km", "en", "km_en"] as const;
export const COURSE_AUDIENCES = ["sme", "startup", "owner"] as const;

/** Field-error keys the UI translates. */
export const courseFieldErrorKeys = [
  "titleRequired",
  "titleTooLong",
  "categoryInvalid",
  "levelInvalid",
  "partInvalid",
  "modeInvalid",
  "durationKindInvalid",
  "durationLabelRequired",
  "durationLabelTooLong",
  "languageInvalid",
  "audienceRequired",
  "certificateInvalid",
  "feeInvalid",
  "summaryRequired",
  "summaryTooLong",
  "startsAtRequired",
  "startsAtInvalid",
  "endsAtRequired",
  "endsAtInvalid",
  "endsAtBeforeStart",
  "deadlineRequired",
  "deadlineInvalid",
  "deadlineAfterStart",
  "capacityInvalid",
  "trainerInvalid",
  "venueRequired",
  "venueTooLong",
  "contentRequired",
  "contentTitleRequired",
  "contentTitleTooLong",
  "contentTextRequired",
  "contentTextTooLong",
  "agendaTimeInvalid",
  "linesTooLong",
  "tooManyItems",
  "invalid",
] as const;

const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;
const isoDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;

export const isLocalDateTime = (value: string) => localDateTimePattern.test(value);
export const isIsoDateTime = (value: string) => isoDateTimePattern.test(value);

// The text of the course page (D62). Every list may be empty.
export const CONTENT_LIMITS = { objectives: 8, skills: 12, outline: 20, topics: 12, agenda: 20 };
const contentTitle = z
  .string()
  .trim()
  .min(1, "contentTitleRequired")
  .max(120, "contentTitleTooLong");
const contentText = z.string().trim().min(1, "contentTextRequired").max(500, "contentTextTooLong");
const contentLine = z.string().trim().min(1, "invalid").max(120, "linesTooLong");
/** A list that was not sent is an error, never an empty list: that would wipe saved text. */
const listMissing = { error: "contentRequired" };
const contentFields = {
  objectives: z
    .array(z.object({ title: contentTitle, text: contentText }), listMissing)
    .max(CONTENT_LIMITS.objectives, "tooManyItems"),
  agenda: z
    .array(
      z.object({
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "agendaTimeInvalid"),
        title: contentTitle,
        text: contentText,
      }),
      listMissing,
    )
    .max(CONTENT_LIMITS.agenda, "tooManyItems"),
};

/** "One per line" text of the form <-> the list the API takes. */
export const linesOf = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
const linesField = (max: number) =>
  z.string().superRefine((text, ctx) => {
    const lines = linesOf(text);
    if (lines.length > max) ctx.addIssue({ code: "custom", message: "tooManyItems" });
    else if (lines.some((line) => line.length > 120))
      ctx.addIssue({ code: "custom", message: "linesTooLong" });
  });

const sharedFields = {
  title: z.string().trim().min(1, "titleRequired").max(150, "titleTooLong"),
  category: z.enum(COURSE_CATEGORIES, { error: "categoryInvalid" }),
  level: z.enum(COURSE_LEVELS, { error: "levelInvalid" }),
  mode: z.enum(COURSE_MODES, { error: "modeInvalid" }),
  durationKind: z.enum(COURSE_DURATION_KINDS, { error: "durationKindInvalid" }),
  durationLabel: z.string().trim().min(1, "durationLabelRequired").max(60, "durationLabelTooLong"),
  language: z.enum(COURSE_LANGUAGES, { error: "languageInvalid" }),
  audience: z.array(z.enum(COURSE_AUDIENCES)).min(1, "audienceRequired"),
  certificate: z.boolean({ error: "certificateInvalid" }),
  fee: z.number({ error: "feeInvalid" }).min(0, "feeInvalid").max(10000, "feeInvalid"),
  summary: z.string().trim().min(1, "summaryRequired").max(600, "summaryTooLong"),
  capacity: z
    .number({ error: "capacityInvalid" })
    .int("capacityInvalid")
    .min(1, "capacityInvalid")
    .max(5000, "capacityInvalid"),
  venue: z.string().trim().min(1, "venueRequired").max(200, "venueTooLong"),
};

/**
 * Form shape: dates are local `datetime-local` strings (Cambodia time), part is the select
 * value and trainerId uses "" for "to be confirmed".
 */
export const courseFormSchema = z
  .object({
    ...sharedFields,
    ...contentFields,
    /** One per line. */
    skills: linesField(CONTENT_LIMITS.skills),
    outline: z
      .array(
        z.object({
          title: contentTitle,
          text: contentText,
          /** One per line. */
          topics: linesField(CONTENT_LIMITS.topics),
        }),
      )
      .max(CONTENT_LIMITS.outline, "tooManyItems"),
    part: z.string(),
    trainerId: z.string(),
    startsAt: z
      .string()
      .trim()
      .min(1, "startsAtRequired")
      .refine(isLocalDateTime, "startsAtInvalid"),
    endsAt: z.string().trim().min(1, "endsAtRequired").refine(isLocalDateTime, "endsAtInvalid"),
    deadline: z
      .string()
      .trim()
      .min(1, "deadlineRequired")
      .refine(isLocalDateTime, "deadlineInvalid"),
  })
  .superRefine((data, ctx) => {
    if (
      data.level === "preliminary" &&
      data.part !== "1" &&
      data.part !== "2" &&
      data.part !== "3"
    ) {
      ctx.addIssue({ code: "custom", path: ["part"], message: "partInvalid" });
    }
    if (isLocalDateTime(data.startsAt) && isLocalDateTime(data.endsAt)) {
      if (data.endsAt.slice(0, 16) <= data.startsAt.slice(0, 16)) {
        ctx.addIssue({ code: "custom", path: ["endsAt"], message: "endsAtBeforeStart" });
      }
    }
    if (isLocalDateTime(data.startsAt) && isLocalDateTime(data.deadline)) {
      if (data.deadline.slice(0, 16) > data.startsAt.slice(0, 16)) {
        ctx.addIssue({ code: "custom", path: ["deadline"], message: "deadlineAfterStart" });
      }
    }
  });

/** "Open a new batch": `course` is the catalog row key, startDate a `YYYY-MM-DD` day. */
export const batchFormSchema = z.object({
  course: z.string().min(1),
  startDate: z
    .string()
    .min(1, "startsAtRequired")
    .refine((day) => isLocalDateTime(`${day}T00:00`), "startsAtInvalid"),
  capacity: sharedFields.capacity,
  trainerId: z.string(),
});
export type BatchFormInput = z.infer<typeof batchFormSchema>;

export type CourseFormInput = z.infer<typeof courseFormSchema>;

/** API request shape: ISO 8601 timestamps with offset, numeric part or null, trainerId or null. */
export const courseRequestSchema = z
  .object({
    ...sharedFields,
    ...contentFields,
    skills: z.array(contentLine, listMissing).max(CONTENT_LIMITS.skills, "tooManyItems"),
    outline: z
      .array(
        z.object({
          title: contentTitle,
          text: contentText,
          topics: z.array(contentLine).max(CONTENT_LIMITS.topics, "tooManyItems"),
        }),
        listMissing,
      )
      .max(CONTENT_LIMITS.outline, "tooManyItems"),
    part: z
      .number({ error: "partInvalid" })
      .int("partInvalid")
      .min(1, "partInvalid")
      .max(3, "partInvalid")
      .nullable(),
    trainerId: z
      .string({ error: "trainerInvalid" })
      .regex(/^TRN-\d{4}-\d{5}$/, "trainerInvalid")
      .nullable(),
    startsAt: z.string().trim().min(1, "startsAtRequired").refine(isIsoDateTime, "startsAtInvalid"),
    endsAt: z.string().trim().min(1, "endsAtRequired").refine(isIsoDateTime, "endsAtInvalid"),
    deadline: z.string().trim().min(1, "deadlineRequired").refine(isIsoDateTime, "deadlineInvalid"),
  })
  .superRefine((data, ctx) => {
    if (data.level === "preliminary" && data.part === null) {
      ctx.addIssue({ code: "custom", path: ["part"], message: "partInvalid" });
    }
    if (data.level !== "preliminary" && data.part !== null) {
      ctx.addIssue({ code: "custom", path: ["part"], message: "partInvalid" });
    }
    const starts = Date.parse(data.startsAt);
    const ends = Date.parse(data.endsAt);
    const deadline = Date.parse(data.deadline);
    if (!Number.isNaN(starts) && !Number.isNaN(ends) && ends <= starts) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "endsAtBeforeStart" });
    }
    if (!Number.isNaN(starts) && !Number.isNaN(deadline) && deadline > starts) {
      ctx.addIssue({ code: "custom", path: ["deadline"], message: "deadlineAfterStart" });
    }
  });

export type CourseRequestInput = z.infer<typeof courseRequestSchema>;

/** ISO timestamp -> `YYYY-MM-DDTHH:mm` in Cambodia time for `<input type="datetime-local">`. */
export function isoToLocalInput(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

/** `YYYY-MM-DDTHH:mm` interpreted as Cambodia time (UTC+7) -> ISO timestamp with +07:00. */
export function localInputToIso(local: string) {
  if (!localDateTimePattern.test(local)) return local;
  return `${local.slice(0, 16)}:00+07:00`;
}

/** Four-digit start year used for the course code preview (falls back to the current year). */
export function startYearOf(local: string, fallback = new Date().getFullYear()) {
  const match = /^(\d{4})-/.exec(local.trim());
  return match ? Number(match[1]) : fallback;
}
