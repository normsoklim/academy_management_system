import { useTranslations } from "next-intl";
import { useState } from "react";

import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";

import { ActionDialog, type DialogBase } from "../batches/ActionDialog";
import { setPublished, type StudioCourseDetail } from "./api";

/** Takes a course offline, or puts it back (D59). The message given to `onDone` is a notice key. */
export function PublishDialog({
  course,
  onChanged,
  onStale,
  ...dialog
}: DialogBase & {
  course: StudioCourseDetail;
  onChanged: (course: StudioCourseDetail) => void;
  /** Someone else changed it first. */
  onStale: () => void;
}) {
  const t = useTranslations("Admin.courseEditor.publish");
  const tErrors = useTranslations("Admin.batches.errors");
  // Fixed when it opens, so the texts do not flip while it closes.
  const [publish] = useState(course.availability === "unpublished");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<"reasonRequired" | "reasonTooLong">();
  const words = publish ? "publishText" : "unpublishText";

  return (
    <ActionDialog
      {...dialog}
      title={t(publish ? "publishTitle" : "unpublishTitle")}
      description={t(words, { course: course.title })}
      confirmLabel={t(publish ? "again" : "unpublish")}
      danger={!publish}
      onError={(e) => {
        if (!(e instanceof ApiError) || errorStatus(e) !== 400) return false;
        setError("reasonRequired");
        return true;
      }}
      onConfirm={async () => {
        const value = reason.trim();
        const problem = !value
          ? "reasonRequired"
          : value.length > 500
            ? "reasonTooLong"
            : undefined;
        setError(problem);
        if (problem) return null;
        try {
          onChanged((await setPublished(course.code, publish, value)).course);
        } catch (e) {
          if (errorStatus(e) !== 409) throw e;
          onStale();
          return { message: "stale" };
        }
        return { message: publish ? "published" : "unpublished" };
      }}
    >
      <FormField label={t("reason")} error={error && tErrors(error)} required>
        <Textarea maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormField>
    </ActionDialog>
  );
}
