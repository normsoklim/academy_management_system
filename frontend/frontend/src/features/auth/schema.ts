import { z } from "zod";

// Error `message` values are keys under Auth.errors; the forms translate them.
const email = z.string().trim().pipe(z.email("emailInvalid"));
const newPassword = z.string().min(8, "passwordTooShort").max(128, "passwordTooLong");
// Both new-password forms ask twice; the mismatch shows on the confirm field.
const passwordsMatch = { message: "passwordMismatch", path: ["confirm"] };
const matches = (v: { password: string; confirm: string }) => v.password === v.confirm;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "passwordRequired"),
  remember: z.boolean(),
});

// What POST /auth/register receives; the form adds the confirmation field.
export const registerRequestSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "tooLong"),
  email,
  password: newPassword,
  linkGuestEnrollments: z.boolean(),
});

export const registerSchema = registerRequestSchema
  .extend({ confirm: z.string() })
  .refine(matches, passwordsMatch);

export const emailSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine(matches, passwordsMatch);

// Staff change their own password from the admin portal while signed in.
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "passwordRequired"),
    newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, passwordsMatch);

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type EmailInput = z.infer<typeof emailSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// Only same-site paths after login: blocks open redirects such as `//evil.example` or `/\evil`.
// Control characters are out too: browsers drop tabs and newlines, so `/\t/evil` becomes `//evil`.
export function safeNext(next: string | null): string | null {
  return next && /^\/(?![/\\])[^\x00-\x1f\x7f]*$/.test(next) ? next : null;
}
