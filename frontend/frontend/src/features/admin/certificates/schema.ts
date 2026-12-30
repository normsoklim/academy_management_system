import { z } from "zod";

/** Contract rule for `reason`: trimmed, 1 to 500 characters. Used by the form and the mock. */
export const revokeSchema = z.object({
  reason: z.string().trim().min(1, "reasonRequired").max(500, "reasonTooLong"),
});
export type RevokeInput = z.infer<typeof revokeSchema>;

export const issueSchema = z.object({
  references: z
    .array(z.string().regex(/^(ENR|CMP)-\d{4}-\d{6}$/))
    .min(1)
    .max(100),
});
