import { z } from "zod";

const text = (field: "reason") =>
  z
    .string({ message: `${field}Required` })
    .trim()
    .min(1, `${field}Required`)
    .max(500, `${field}TooLong`);

/** Dollars typed by staff to integer cents, without float math. Null unless it is above zero. */
export function parseCents(input: string) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export const verifySchema = z.discriminatedUnion(
  "decision",
  [
    z.object({ decision: z.literal("approve") }),
    z.object({
      decision: z.literal("reject"),
      reason: text("reason"),
      returnReference: z.string().trim().optional(),
    }),
  ],
  { message: "decisionInvalid" },
);
export type VerifyRequest = z.infer<typeof verifySchema>;

export const rejectFormSchema = (requireReturn: boolean) =>
  z.object({
    reason: text("reason"),
    returnReference: z
      .string()
      .trim()
      .refine((value) => !requireReturn || value, "returnReferenceRequired"),
  });
export type RejectForm = z.infer<ReturnType<typeof rejectFormSchema>>;

const method = z.enum(["provider", "manual"], { message: "methodInvalid" });
const needsReference = (v: { method: string; manualReference?: string }) =>
  v.method !== "manual" || Boolean(v.manualReference);
const referenceIssue = { path: ["manualReference"], message: "manualReferenceRequired" };

export const refundSchema = z
  .object({
    amountCents: z
      .number({ message: "amountInvalid" })
      .int("amountInvalid")
      .positive("amountInvalid"),
    reason: text("reason"),
    method,
    manualReference: z.string().trim().optional(),
    cancelReferences: z.array(z.string(), { message: "cancelReferencesInvalid" }).optional(),
  })
  .refine(needsReference, referenceIssue);
export type RefundRequest = z.infer<typeof refundSchema>;

export const refundFormSchema = z
  .object({
    amount: z.string().refine((value) => parseCents(value) !== null, "amountInvalid"),
    reason: text("reason"),
    method,
    manualReference: z.string().trim(),
    cancelReferences: z.array(z.string()),
  })
  .refine(needsReference, referenceIssue);
export type RefundForm = z.infer<typeof refundFormSchema>;
