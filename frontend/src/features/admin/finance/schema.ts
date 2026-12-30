import { z } from "zod";

export const MAX_CSV_BYTES = 5 * 1024 * 1024;

const day = z.iso.date("periodInvalid");

export const uploadSchema = z
  .object({
    // A file input gives a FileList; the mock API gets the File itself.
    file: z
      .custom<FileList | File | null | undefined>()
      .transform((value) => (value instanceof File ? value : value?.[0]))
      .pipe(
        z
          .custom<File>((file) => file instanceof File, "fileRequired")
          .refine((file) => file.size <= MAX_CSV_BYTES, "fileTooLarge"),
      ),
    from: day,
    to: day,
  })
  .refine((v) => v.from <= v.to, { path: ["to"], message: "periodInvalid" });

export type UploadInput = z.input<typeof uploadSchema>;
export type UploadValues = z.output<typeof uploadSchema>;

export const resolveSchema = z.object({
  note: z.string("noteRequired").trim().min(1, "noteRequired").max(500, "noteTooLong"),
});
export type ResolveValues = z.infer<typeof resolveSchema>;
