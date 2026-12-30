import { z } from "zod";

import { COURSE_CATEGORIES } from "../courses/code";

// T5.5: Admin trainer form validation. Error `message` values are keys under
// Admin.trainers.form.errors; the form translates them.
export const trainerFieldErrorKeys = [
  "firstNameRequired",
  "firstNameTooLong",
  "lastNameRequired",
  "lastNameTooLong",
  "categoryInvalid",
  "headlineRequired",
  "headlineTooLong",
  "roleRequired",
  "roleTooLong",
  "expertiseRequired",
  "expertiseTooLong",
  "bioRequired",
  "bioTooLong",
  "credentialsTooMany",
  "credentialTooLong",
  "photoUrlInvalid",
  "emailInvalid",
  "phoneInvalid",
  "experienceYearsInvalid",
  "invalid",
] as const;

const fields = {
  firstName: z.string().trim().min(1, "firstNameRequired").max(100, "firstNameTooLong"),
  lastName: z.string().trim().min(1, "lastNameRequired").max(100, "lastNameTooLong"),
  category: z.enum(COURSE_CATEGORIES, { error: "categoryInvalid" }),
  headline: z.string().trim().min(1, "headlineRequired").max(150, "headlineTooLong"),
  role: z.string().trim().min(1, "roleRequired").max(120, "roleTooLong"),
  expertise: z.string().trim().min(1, "expertiseRequired").max(400, "expertiseTooLong"),
  bio: z.string().trim().min(1, "bioRequired").max(2000, "bioTooLong"),
  // Uploaded photos come back from the upload endpoint as an https or root-relative URL.
  photoUrl: z
    .union([z.string().regex(/^(https:\/\/|\/)\S+$/, "photoUrlInvalid"), z.null()])
    .nullable(),
  // Optional backend fields
  gender: z.union([z.enum(["male", "female", "other"]), z.null()]).nullable(),
  dateOfBirth: z.union([z.string(), z.null()]).nullable(),
  email: z.union([z.string().email("emailInvalid"), z.null()]).nullable(),
  phone: z
    .union([
      z
        .string()
        .regex(/^[0-9+\-\s()]*$/, "phoneInvalid")
        .max(30),
      z.null(),
    ])
    .nullable(),
  address: z.union([z.string(), z.null()]).nullable(),
  qualification: z.union([z.string().max(200), z.null()]).nullable(),
  specialization: z.union([z.string().max(255), z.null()]).nullable(),
  experienceYears: z
    .union([
      z
        .number("experienceYearsInvalid")
        .int("experienceYearsInvalid")
        .min(0, "experienceYearsInvalid")
        .max(60, "experienceYearsInvalid"),
      z.null(),
    ])
    .nullable(),
  employmentType: z.union([z.enum(["FULL_TIME", "PART_TIME", "CONTRACT"]), z.null()]).nullable(),
  hireDate: z.union([z.string(), z.null()]).nullable(),
  notes: z.union([z.string(), z.null()]).nullable(),
};

/** API request shape: credentials is a list of short lines. */
export const trainerRequestSchema = z.object({
  ...fields,
  credentials: z
    .array(z.string().trim().min(1).max(200, "credentialTooLong"))
    .max(10, "credentialsTooMany"),
});
export type TrainerRequestInput = z.infer<typeof trainerRequestSchema>;

export const credentialLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Form shape: credentials are typed one per line in a textarea. */
export const trainerFormSchema = z
  .object({ ...fields, credentials: z.string() })
  .superRefine((data, ctx) => {
    const lines = credentialLines(data.credentials);
    if (lines.length > 10) {
      ctx.addIssue({ code: "custom", path: ["credentials"], message: "credentialsTooMany" });
    } else if (lines.some((line) => line.length > 200)) {
      ctx.addIssue({ code: "custom", path: ["credentials"], message: "credentialTooLong" });
    }
  });
export type TrainerFormInput = z.infer<typeof trainerFormSchema>;

// Photo rules checked in the browser before asking for an upload URL (the API checks again).
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export function photoProblem(file: { type: string; size: number }) {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "photoType" as const;
  if (file.size > PHOTO_MAX_BYTES) return "photoTooLarge" as const;
  return null;
}

/** Next unused TRN-YYYY-NNNNN for a year. IDs of deleted trainers stay reserved. */
export function nextTrainerId(existingIds: Iterable<string>, year: number) {
  let max = 0;
  for (const id of existingIds) {
    const match = /^TRN-(\d{4})-(\d{5})$/.exec(id);
    if (match && Number(match[1]) === year) max = Math.max(max, Number(match[2]));
  }
  return `TRN-${year}-${String(max + 1).padStart(5, "0")}`;
}
