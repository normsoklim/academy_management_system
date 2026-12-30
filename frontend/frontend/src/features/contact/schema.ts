import { z } from "zod";

export const inquiryTopics = ["training", "events", "membership", "corporate", "other"] as const;

// Error `message` values are keys under Contact.form.errors; the form translates them.
export const inquirySchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  email: z.string().trim().pipe(z.email("emailInvalid")),
  phone: z
    .string()
    .trim()
    .regex(/^(?:[+\d][\d\s-]{6,19})?$/, "phoneInvalid"),
  topic: z.enum(inquiryTopics, "topicRequired"),
  message: z.string().trim().min(10, "messageTooShort").max(2000, "messageTooLong"),
});

export type InquiryInput = z.infer<typeof inquirySchema>;
