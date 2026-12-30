import { z } from "zod";

export const ATTENDANCE_STATUSES = ["present", "late", "absent", "excused"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const marksSchema = z.object({
  marks: z.array(z.object({ reference: z.string(), status: z.enum(ATTENDANCE_STATUSES) })).min(1),
});
export type MarksInput = z.infer<typeof marksSchema>;

const score = z.number().int().min(0).max(100);
export const resultsSchema = (kind: "pass_fail" | "score") =>
  z.object({
    results: z
      .array(
        kind === "score"
          ? z.object({ reference: z.string(), score })
          : z.object({ reference: z.string(), passed: z.boolean() }),
      )
      .min(1),
  });
export type ResultsInput = {
  results: ({ reference: string; score: number } | { reference: string; passed: boolean })[];
};

/** The form keeps text values: "" is not entered, "pass" or "fail", or a score. */
export const resultsFormSchema = (kind: "pass_fail" | "score") =>
  z.object({
    results: z.array(
      z
        .object({ reference: z.string(), had: z.boolean(), value: z.string() })
        .superRefine(({ had, value }, ctx) => {
          // The API has no way to clear a result, so an emptied one is an error, not a no-op.
          const error =
            value === ""
              ? had && "resultRequired"
              : kind === "score" && !/^(100|[1-9]?\d)$/.test(value) && "scoreInvalid";
          if (error) ctx.addIssue({ code: "custom", path: ["value"], message: error });
        }),
    ),
  });
export type ResultsFormValues = z.infer<ReturnType<typeof resultsFormSchema>>;
