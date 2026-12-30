import { z } from "zod";

// Error `message` values are keys under Enroll.errors; the form translates them.
const phone = z
  .string()
  .trim()
  .min(1, "phoneRequired")
  .regex(/^[+\d][\d\s-]{6,19}$/, "phoneInvalid");

// Guest and student enrollment form (T4.6). The API decides identity from the session cookie.
export const enrollmentSchema = z.object({
  courseCode: z.string().trim().min(1, "courseRequired"),
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  email: z.string().trim().pipe(z.email("emailInvalid")),
  phone,
  organization: z.string().trim().max(120, "organizationTooLong"),
  position: z.string().trim().max(120, "positionTooLong"),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
