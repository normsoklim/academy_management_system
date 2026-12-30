import { z } from "zod";

export const rejectSchema = z.object({
  reason: z.string().trim().min(1, "reasonRequired").max(500, "reasonTooLong"),
});
export type RejectInput = z.infer<typeof rejectSchema>;
