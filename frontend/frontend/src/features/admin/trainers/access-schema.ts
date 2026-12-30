import { z } from "zod";

import { emailSchema } from "@/features/auth/schema";
import { routing } from "@/i18n/routing";

// POST /admin/trainers/:id/invitation. Error messages are keys under Admin.trainers.access.errors.
export const inviteSchema = emailSchema.extend({ locale: z.enum(routing.locales) });

export type InviteInput = z.infer<typeof inviteSchema>;
