"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Checkbox } from "@/components/ui/checkbox";
import { applyFieldErrors } from "@/features/auth/components/FormParts";
import { ApiError, getAdminTrainers, trainerName } from "@/lib/api/client";

import { ActionDialog, type DialogBase } from "../batches/ActionDialog";
import { ControlField, controlClass } from "../courses/CourseParts";
import { COURSE_CATEGORIES, COURSE_LEVELS } from "../courses/code";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import { createCourse } from "./api";
import { toSale } from "./editor/SaleTab";
import { newCourseFormSchema } from "./editor/schema";

type Values = z.input<typeof newCourseFormSchema>;
type Name = keyof Values;

/** Where the server's field names land in the form. */
const FIELD: Record<string, Name> = { priceCents: "price", "accessPeriod.count": "count" };

/** D59: makes a course and opens its editor. */
export function NewCourseDialog(dialog: Omit<DialogBase, "onDone">) {
  const t = useTranslations("Admin.onlineCourses.new");
  const tCourses = useTranslations("Admin.courses");
  const tForm = useTranslations("Admin.courses.form");
  const tSale = useTranslations("Admin.courseEditor.sale.form");
  const tErrors = useTranslations("Admin.courseEditor.errors");
  const router = useRouter();
  const trainers = useLoad("new-course-trainers", () => getAdminTrainers().then((r) => r.trainers));
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values, unknown, z.output<typeof newCourseFormSchema>>({
    resolver: zodResolver(newCourseFormSchema),
    defaultValues: {
      title: "",
      // Empty until chosen: the schema asks for each.
      category: "" as Values["category"],
      level: "" as Values["level"],
      language: "" as Values["language"],
      trainerId: "",
      description: "",
      price: "",
      count: "6",
      unit: "month",
      passEligible: true,
    },
  });

  const error = (name: Name) => {
    const message = errors[name]?.message;
    if (!message) return undefined;
    if (message === "codesUsedUp") return t("codesUsedUp");
    return name === "price" || name === "count"
      ? tSale(`errors.${message as "priceInvalid"}`)
      : tErrors(message as "titleRequired");
  };
  const field = (name: Name, label: string) => ({
    id: `new-course-${name}`,
    label,
    error: error(name),
  });
  const control = (name: Name, describedBy: string | undefined) => ({
    id: `new-course-${name}`,
    className: controlClass,
    "aria-describedby": describedBy,
    "aria-invalid": errors[name] ? true : undefined,
    ...register(name),
  });

  return (
    <ActionDialog
      {...dialog}
      title={t("title")}
      description={t("description")}
      confirmLabel={t("confirm")}
      // The editor of the new course opens.
      onDone={() => {}}
      onError={(e) => {
        const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
        if (code === "codes_used_up") {
          setError("category", { message: "codesUsedUp" }, { shouldFocus: true });
          return true;
        }
        return applyFieldErrors<Values>(e, (name, problem, options) =>
          setError(FIELD[name] ?? (name as Name), problem, options),
        );
      }}
      onConfirm={async () => {
        let created = false;
        await handleSubmit(async (values) => {
          const { price, count, unit, passEligible, trainerId, ...course } = values;
          const answer = await createCourse({
            ...course,
            ...toSale({ price, count, unit, passEligible }),
            trainerId: trainerId || null,
          });
          created = true;
          router.push(`/admin/online-courses/${encodeURIComponent(answer.course.code)}`);
        })();
        return created ? { message: "" } : null;
      }}
    >
      <ControlField {...field("title", tForm("title"))} required>
        {(describedBy) => <input aria-required {...control("title", describedBy)} />}
      </ControlField>
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <ControlField {...field("category", tForm("category"))} required>
          {(describedBy) => (
            <select aria-required {...control("category", describedBy)}>
              <option value="">{t("choose")}</option>
              {COURSE_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        <ControlField {...field("level", tForm("level"))} required>
          {(describedBy) => (
            <select aria-required {...control("level", describedBy)}>
              <option value="">{t("choose")}</option>
              {COURSE_LEVELS.map((value) => (
                <option key={value} value={value}>
                  {tCourses(`levels.${value}`)}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        <ControlField {...field("language", tForm("language"))} required>
          {(describedBy) => (
            <select aria-required {...control("language", describedBy)}>
              <option value="">{t("choose")}</option>
              <option value="km">{tCourses("languages.km")}</option>
              <option value="en">{tCourses("languages.en")}</option>
            </select>
          )}
        </ControlField>
      </div>
      {trainers.error !== undefined ? (
        <LoadError message={t("trainersError")} onRetry={trainers.retry} />
      ) : null}
      <ControlField {...field("trainerId", tForm("trainer"))}>
        {(describedBy) => (
          <select {...control("trainerId", describedBy)}>
            <option value="">{t("academyTeam")}</option>
            {trainers.data?.map((trainer) => (
              <option key={trainer.id} value={trainer.id}>
                {trainerName(trainer)}
              </option>
            ))}
          </select>
        )}
      </ControlField>
      <ControlField {...field("description", t("about"))} required>
        {(describedBy) => (
          <textarea
            aria-required
            maxLength={500}
            {...control("description", describedBy)}
            className={`${controlClass} h-24 py-2`}
          />
        )}
      </ControlField>
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <ControlField {...field("price", tSale("price"))} required>
          {(describedBy) => (
            <input inputMode="decimal" aria-required {...control("price", describedBy)} />
          )}
        </ControlField>
        <ControlField {...field("count", tSale("count"))} required>
          {(describedBy) => (
            <input
              inputMode="numeric"
              aria-required
              {...control("count", `new-course-count-about ${describedBy ?? ""}`)}
            />
          )}
        </ControlField>
        <ControlField {...field("unit", tSale("unit"))}>
          {(describedBy) => (
            <select {...control("unit", describedBy)}>
              <option value="month">{tSale("month")}</option>
              <option value="day">{tSale("day")}</option>
            </select>
          )}
        </ControlField>
      </div>
      <p id="new-course-count-about" className="-mt-1 text-[12px] leading-relaxed text-admin-muted">
        {tSale("countHint")}
      </p>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <Checkbox {...register("passEligible")} />
        {tSale("pass")}
      </label>
    </ActionDialog>
  );
}
