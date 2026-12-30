"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import { applyFieldErrors } from "@/features/auth/components/FormParts";
import { ApiError, getAdminStudents } from "@/lib/api/client";

import { ActionDialog, type DialogBase } from "../batches/ActionDialog";
import type { Notice } from "../batches/parts";
import { ControlField, controlClass } from "../courses/CourseParts";
import { getStudioCourses } from "../online-courses/api";
import { useLoad } from "../payments/useLoad";
import { cambodiaDay } from "../registrations/rules";
import { LoadError } from "../trainer-portal/shared";
import { giveAccess, type CourseAccess } from "./api";
import { giveSchema, type GiveInput } from "./schema";

type Values = Omit<GiveInput, "until"> & { until: string; noEnd: boolean };

// An empty or half-typed date is an error. Only the checkbox gives access without an end.
const resolver: Resolver<Values, unknown, GiveInput> = ({ noEnd, ...values }, context, options) =>
  zodResolver(giveSchema)(
    {
      ...values,
      studentId: /STU-\d{4}-\d{5}/i.exec(values.studentId)?.[0].toUpperCase() ?? "",
      until: noEnd ? null : values.until,
    },
    context,
    options as never,
  ) as ReturnType<Resolver<Values, unknown, GiveInput>>;

type ErrorKey =
  | "studentRequired"
  | "studentUnknown"
  | "courseRequired"
  | "alreadyOwned"
  | "untilRequired"
  | "untilPast"
  | "reasonRequired"
  | "reasonTooLong";

/** P3.2-09: opens a course for a student without a payment. */
export function GiveAccessDialog({
  onGiven,
  ...dialog
}: Omit<DialogBase, "onDone"> & { onGiven: (access: CourseAccess) => void }) {
  const t = useTranslations("Admin.courseAccess.give");
  const tErrors = useTranslations("Admin.courseAccess.errors");
  const lists = useLoad("give-access", async () => {
    const [{ students }, { courses }] = await Promise.all([getAdminStudents(), getStudioCourses()]);
    // A course that was never published has nothing to open.
    return { students, courses: courses.filter((c) => c.availability !== "new") };
  });
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values, unknown, GiveInput>({
    resolver,
    defaultValues: { studentId: "", courseCode: "", until: "", noEnd: false, reason: "" },
  });
  const noEnd = useWatch({ control, name: "noEnd" });

  const field = (name: "studentId" | "courseCode" | "until" | "reason") => {
    const message = errors[name]?.message as ErrorKey | undefined;
    return { id: `give-${name}`, label: t(name), error: message && tErrors(message) };
  };
  const controlOf = (name: "studentId" | "courseCode" | "until" | "reason") => ({
    id: `give-${name}`,
    className: controlClass,
    "aria-invalid": errors[name] ? true : undefined,
    ...register(name),
  });

  return (
    <ActionDialog
      {...dialog}
      title={t("title")}
      description={t("description")}
      confirmLabel={t("confirm")}
      disabled={!lists.data}
      // The screen shows the result with the student's name.
      onDone={() => {}}
      onError={(e) => {
        const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
        if (code === "already_owned")
          setError("courseCode", { message: "alreadyOwned" }, { shouldFocus: true });
        else if (code === "student_not_found")
          setError("studentId", { message: "studentUnknown" }, { shouldFocus: true });
        else return applyFieldErrors(e, setError);
        return true;
      }}
      onConfirm={async () => {
        let notice: Notice | null = null;
        await handleSubmit(async (input) => {
          const { access } = await giveAccess(input);
          onGiven(access);
          notice = { message: "" };
        })();
        return notice;
      }}
    >
      {lists.error !== undefined ? (
        <LoadError message={t("loadError")} onRetry={lists.retry} />
      ) : null}
      <ControlField {...field("studentId")} hint={t("studentHint")} required>
        {(describedBy) => (
          <>
            <input
              type="text"
              list="give-students"
              autoComplete="off"
              aria-required
              aria-describedby={describedBy}
              {...controlOf("studentId")}
            />
            <datalist id="give-students">
              {lists.data?.students.map((s) => (
                <option key={s.studentId} value={`${s.name} (${s.studentId})`} />
              ))}
            </datalist>
          </>
        )}
      </ControlField>
      <ControlField {...field("courseCode")} required>
        {(describedBy) => (
          <select
            aria-required
            aria-describedby={describedBy}
            disabled={!lists.data}
            {...controlOf("courseCode")}
          >
            <option value="">{t(lists.data ? "chooseCourse" : "loading")}</option>
            {lists.data?.courses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </ControlField>
      <div className="grid gap-2.5">
        <ControlField {...field("until")} required={!noEnd}>
          {(describedBy) => (
            <input
              type="date"
              min={cambodiaDay(new Date().toISOString())}
              aria-required={!noEnd}
              aria-describedby={describedBy}
              {...controlOf("until")}
              // Not the `disabled` of register, which would clear the date.
              disabled={noEnd}
            />
          )}
        </ControlField>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <Checkbox {...register("noEnd")} />
          {t("noEnd")}
        </label>
      </div>
      <ControlField {...field("reason")} required>
        {(describedBy) => (
          <input
            type="text"
            aria-required
            aria-describedby={describedBy}
            placeholder={t("reasonPlaceholder")}
            {...controlOf("reason")}
          />
        )}
      </ControlField>
    </ActionDialog>
  );
}
