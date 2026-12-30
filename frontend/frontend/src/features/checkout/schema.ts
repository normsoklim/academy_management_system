import { z } from "zod";

export const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export const proofProblem = ({ type, size }: { type: string; size: number }) =>
  PROOF_TYPES.includes(type) && size > 0 && size <= MAX_PROOF_BYTES ? null : "proofInvalid";

const transferReference = z
  .string({ message: "transferReferenceRequired" })
  .trim()
  .min(1, "transferReferenceRequired")
  .max(60, "transferReferenceTooLong");

/** The body of POST /api/payments/transfer, without the pay token. */
export const transferSchema = z.object({
  transferReference,
  proofKey: z.string({ message: "proofInvalid" }).optional(),
});

export const transferFormSchema = z.object({
  transferReference,
  proof: z
    .custom<FileList>()
    .optional()
    .refine((files) => !files?.[0] || !proofProblem(files[0]), "proofInvalid"),
});
export type TransferForm = z.infer<typeof transferFormSchema>;
