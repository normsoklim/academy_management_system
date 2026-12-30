import { z } from "zod";

import { STAFF_ROLES } from "@/lib/auth/permissions";

// T5.2, P2.0-08: the Administrator assigns a staff email and role. The staff member sets their
// password from the email we send and signs in with that email (not Google). The API decides
// who may assign which. Error `message` values are keys under Admin.users.errors.
export const createStaffSchema = z.object({
  email: z.string().trim().pipe(z.email("emailInvalid")),
  role: z.enum(STAFF_ROLES, { error: "roleInvalid" }),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
