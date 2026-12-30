import { z } from "zod";

// Error `message` values are keys under Account.errors; the forms translate them.
const phone = z
  .string()
  .trim()
  .min(1, "phoneRequired")
  .regex(/^[+\d][\d\s-]{6,19}$/, "phoneInvalid");

export const profileInputSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  phone,
  organization: z.string().trim().max(120, "organizationTooLong"),
  position: z.string().trim().max(120, "positionTooLong"),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

// 6-digit code sent to the account email (D6); server errors use the same key.
export const otpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "codeInvalid"),
});

export type OtpInput = z.infer<typeof otpSchema>;
