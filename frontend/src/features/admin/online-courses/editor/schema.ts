import { z } from "zod";

import { COURSE_CATEGORIES, COURSE_LEVELS } from "../../courses/code";
import { dollarsToCents } from "../../settings/schema";

// The same rules as the server (PUT draft). The messages are keys of Admin.courseEditor.errors.
const text = (max: number, key: "title" | "text" | "option") =>
  z.string().trim().min(1, `${key}Required`).max(max, `${key}TooLong`);

const question = z
  .object({
    kind: z.enum(["single", "multiple"]),
    text: text(500, "text"),
    options: z
      .array(z.object({ id: z.string(), text: text(200, "option") }))
      .min(2, "optionsCount")
      .max(6, "optionsCount"),
    right: z.array(z.string()),
  })
  .superRefine(({ kind, right }, ctx) => {
    const many = kind === "single" && right.length > 1;
    const message = right.length === 0 ? "rightRequired" : many ? "rightOne" : "";
    if (message) ctx.addIssue({ code: "custom", path: ["right"], message });
  });

type TextError = `${"title" | "text" | "option"}${"Required" | "TooLong"}`;
export type FieldError =
  | TextError
  | "optionsCount"
  | "rightRequired"
  | "rightOne"
  | "videoType"
  | "videoSize"
  | "fileType"
  | "fileSize"
  | "fileLimit"
  | "categoryRequired"
  | "levelRequired"
  | "languageRequired"
  | "descriptionRequired"
  | "descriptionTooLong"
  | "trainerInvalid";

export const draftSchema = z.object({
  modules: z.array(
    z.object({
      title: text(120, "title"),
      steps: z.array(z.object({ title: text(120, "title") })),
    }),
  ),
  quizzes: z.record(z.string(), z.array(question)),
});

const priceCents = z
  .number("priceInvalid")
  .int("priceInvalid")
  .min(1, "priceInvalid")
  .max(1_000_000, "priceInvalid");
const count = z.number("countInvalid").int("countInvalid").min(1, "countInvalid");
const unit = z.enum(["day", "month"]);
// Three years (proposed).
const fits = (period: { count: number; unit: "day" | "month" }) =>
  period.count <= { day: 1095, month: 36 }[period.unit];
const tooLong = { path: ["count"], error: "countInvalid" };
/** PUT sale. */
export const saleSchema = z.object({
  priceCents,
  accessPeriod: z.object({ count, unit }).refine(fits, tooLong),
  passEligible: z.boolean(),
});
/** The same, as typed in the form. */
export const saleFormSchema = z
  .object({
    price: z.string().transform(dollarsToCents).pipe(priceCents),
    count: z
      .string()
      .transform((value) => (/^\d+$/.test(value.trim()) ? Number(value) : NaN))
      .pipe(count),
    unit,
    passEligible: z.boolean(),
  })
  .refine(fits, tooLong);

const courseFields = {
  title: text(120, "title"),
  category: z.enum(COURSE_CATEGORIES, "categoryRequired"),
  level: z.enum(COURSE_LEVELS, "levelRequired"),
  language: z.enum(["km", "en"], "languageRequired"),
  description: z.string().trim().min(1, "descriptionRequired").max(500, "descriptionTooLong"),
};
/** POST /online-courses. `trainerId` null is a team of the Academy. */
export const newCourseSchema = saleSchema.extend({
  ...courseFields,
  trainerId: z.string("trainerInvalid").min(1, "trainerInvalid").nullable(),
});
export type NewCourseInput = z.output<typeof newCourseSchema>;
/** The same, as typed in the form: `trainerId` is empty for the Academy team. */
export const newCourseFormSchema = z
  .object({ ...saleFormSchema.shape, ...courseFields, trainerId: z.string() })
  .refine(fits, tooLong);

/** By file name: a browser often does not know the type of an Office file. No macro files. */
export const FILE_FORMATS = {
  pdf: "pdf",
  docx: "word",
  pptx: "powerpoint",
  xlsx: "excel",
} as const;
export const FILE_ACCEPT = Object.keys(FILE_FORMATS)
  .map((extension) => `.${extension}`)
  .join(",");
export const formatOf = (fileName: string) => {
  const extension = /\.([a-z]+)$/i.exec(fileName)?.[1]?.toLowerCase() ?? "";
  return Object.hasOwn(FILE_FORMATS, extension)
    ? FILE_FORMATS[extension as keyof typeof FILE_FORMATS]
    : null;
};
export const MAX_FILE_BYTES = 50 * 1024 ** 2;
export const MAX_FILES = 10;
export const fileSchema = z.object({
  file: z
    .custom<File>((f) => f instanceof File && formatOf(f.name) !== null, "fileType")
    .refine((f) => f.size > 0 && f.size <= MAX_FILE_BYTES, "fileSize"),
  title: text(120, "title"),
});

export const MAX_VIDEO_BYTES = 4 * 1024 ** 3;

export const videoType = (file: File) =>
  /\.mov$/i.test(file.name) || file.type === "video/quicktime" ? "video/quicktime" : "video/mp4";

export const videoSchema = z.object({
  file: z
    .custom<File>((f) => f instanceof File, "videoType")
    .refine(
      (f) => ["video/mp4", "video/quicktime"].includes(f.type) || /\.(mp4|mov)$/i.test(f.name),
      {
        message: "videoType",
        abort: true,
      },
    )
    .refine((f) => f.size > 0 && f.size <= MAX_VIDEO_BYTES, "videoSize"),
  title: text(120, "title"),
});
