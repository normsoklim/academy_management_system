import { z } from "zod";

const reason = z
  .string({ error: "reasonRequired" })
  .trim()
  .min(1, "reasonRequired")
  .max(500, "reasonTooLong");

export const cancelSchema = z.object({ reason });
export const extendSchema = z.object({ until: z.iso.date("untilInvalid"), reason });

export type CancelInput = z.infer<typeof cancelSchema>;
