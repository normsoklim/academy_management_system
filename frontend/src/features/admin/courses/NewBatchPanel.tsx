"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  createAdminCourse,
  previewAdminCourseCode,
  trainerName,
  type AdminCourse,
  type AdminTrainer,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { batchRequest, courseKey, nextStartDate, type CourseRow } from "./catalog";
import { parseCourseCode } from "./code";
import { ControlField, controlClass, formatCourseDate } from "./CourseParts";
import { batchFormSchema, courseFieldErrorKeys, startYearOf, type BatchFormInput } from "./schema";

const defaultsFor = (course: AdminCourse): BatchFormInput => ({
  course: courseKey(course),
  startDate: nextStartDate(course),
  capacity: course.capacity,
  trainerId: course.trainerId ?? "",
});

/** Opens another dated run of an existing course. It is saved as a draft for an Admin to publish. */
export function NewBatchPanel({
  catalog,
  trainers,
  onCreated,
}: {
  catalog: CourseRow[];
  trainers: AdminTrainer[];
  onCreated: (course: AdminCourse) => void;
}) {
  const tBatch = useTranslations("Admin.courses.newBatch");
  const tForm = useTranslations("Admin.courses.form");
  const tErrors = useTranslations("Admin.courses.form.errors");
  const [created, setCreated] = useState<AdminCourse | null>(null);
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BatchFormInput>({
    resolver: zodResolver(batchFormSchema),
    mode: "onTouched",
    defaultValues: defaultsFor(catalog[0]),
  });
  const values = useWatch({ control });
  const course = catalog.find((c) => c.key === values.course) ?? catalog[0];
  const parsed = batchFormSchema.safeParse(values);
  const dates = parsed.success ? batchRequest(course, parsed.data) : null;

  const fieldError = (name: keyof BatchFormInput) => {
    const key = courseFieldErrorKeys.find((k) => k === errors[name]?.message);
    return errors[name] ? tErrors(key ?? "invalid") : undefined;
  };

  async function onSubmit(form: BatchFormInput) {
    setFailed(false);
    setCreated(null);
    try {
      const { course: batch } = await createAdminCourse(batchRequest(course, form));
      onCreated(batch);
      setCreated(batch);
      reset(defaultsFor(batch));
    } catch (e) {
      // A 401 is already redirecting to login from apiFetch.
      if (errorStatus(e) !== 401) setFailed(true);
    }
  }

  const trainerKnown = trainers.some((tr) => tr.id === course.trainerId);
  const year = startYearOf(values.startDate ?? "");

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <h2 className="text-lg font-bold">{tBatch("title")}</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-admin-muted">{tBatch("lead")}</p>

      <div className="mt-4 grid grid-cols-2 gap-x-2.5 gap-y-3.5">
        <ControlField
          id="batch-course"
          label={tBatch("course")}
          error={fieldError("course")}
          className="col-span-2"
        >
          {(describedBy) => (
            <select
              id="batch-course"
              aria-describedby={describedBy}
              className={controlClass}
              {...register("course", {
                onChange: (e) => {
                  const next = catalog.find((c) => c.key === e.target.value);
                  if (next) reset(defaultsFor(next));
                },
              })}
            >
              {catalog.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        <ControlField
          id="batch-startDate"
          label={tBatch("startDate")}
          error={fieldError("startDate")}
        >
          {(describedBy) => (
            <input
              id="batch-startDate"
              type="date"
              aria-invalid={Boolean(errors.startDate)}
              aria-describedby={describedBy}
              className={cn(controlClass, "px-2.5 text-[13px]")}
              {...register("startDate")}
            />
          )}
        </ControlField>
        <ControlField id="batch-capacity" label={tBatch("capacity")} error={fieldError("capacity")}>
          {(describedBy) => (
            <input
              id="batch-capacity"
              type="number"
              inputMode="numeric"
              min={1}
              aria-invalid={Boolean(errors.capacity)}
              aria-describedby={describedBy}
              className={controlClass}
              {...register("capacity", { valueAsNumber: true })}
            />
          )}
        </ControlField>
        <ControlField id="batch-trainerId" label={tForm("trainer")} className="col-span-2">
          {() => (
            <select id="batch-trainerId" className={controlClass} {...register("trainerId")}>
              <option value="">{tForm("trainerTbc")}</option>
              {course.trainerId && !trainerKnown ? (
                <option value={course.trainerId}>{course.trainerId}</option>
              ) : null}
              {trainers.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {trainerName(tr)} · {tr.id}
                </option>
              ))}
            </select>
          )}
        </ControlField>
      </div>

      {dates ? (
        <p className="mt-2.5 text-[12px] leading-relaxed text-admin-muted">
          {tBatch("dates", {
            ends: formatCourseDate(dates.endsAt),
            deadline: formatCourseDate(dates.deadline),
          })}
        </p>
      ) : null}

      {/* The key refetches the code after a batch is created, since its code is then taken. */}
      <GeneratedCode key={created?.id} course={course} year={year} />

      {failed ? (
        <p role="alert" className="mt-3.5 text-[13px] font-semibold text-destructive">
          {tBatch("error")}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={isSubmitting}
        className="mt-4 h-11 w-full bg-primary hover:bg-brand-deep"
      >
        {isSubmitting ? tBatch("creating") : tBatch("create")}
      </Button>
      <div role="status">
        {created ? (
          <p className="mt-3.5 rounded-md bg-status-open-soft px-3.5 py-3 text-[13px] font-semibold text-status-open">
            {tBatch("created", { code: created.code })}{" "}
            <NextLink
              href={`/admin/courses/${encodeURIComponent(created.id)}`}
              className="underline underline-offset-2"
            >
              {tBatch("review")}
            </NextLink>
          </p>
        ) : null}
      </div>
    </form>
  );
}

function GeneratedCode({ course, year }: { course: CourseRow; year: number }) {
  const tBatch = useTranslations("Admin.courses.newBatch");
  const tCode = useTranslations("Admin.courses.code");
  const { category, level, part } = course;
  const request = [category, level, part, year].join("|");
  const [result, setResult] = useState<{ request: string; code: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    previewAdminCourseCode({ category, level, part, year }).then(
      ({ code }) => {
        if (active) setResult({ request, code });
      },
      () => {
        if (active) setResult({ request, code: null });
      },
    );
    return () => {
      active = false;
    };
  }, [category, level, part, year, request]);

  const code = result?.request === request ? result.code : undefined;
  const parsed = code ? parseCourseCode(code) : null;
  const two = (n: number) => String(n).padStart(2, "0");
  const parts = parsed
    ? [
        { key: "category" as const, value: parsed.category },
        { key: "year" as const, value: two(parsed.year) },
        { key: "batch" as const, value: two(parsed.batch) },
        { key: "level" as const, value: String(Math.floor(parsed.lpp / 100)) },
        { key: "part" as const, value: two(parsed.lpp % 100) },
      ]
    : [];

  return (
    <div className="mt-4 min-h-33 rounded-lg bg-admin-soft p-4">
      <h3 className="text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
        {tBatch("code")}
      </h3>
      {code && parsed ? (
        <>
          <dl className="mt-2.5 flex gap-1">
            {parts.map(({ key, value }) => (
              <div
                key={key}
                className={cn(
                  "flex flex-col-reverse items-center gap-1.5",
                  key === "level" &&
                    "relative ml-3.5 before:absolute before:top-1 before:-left-3 before:font-mono before:font-bold before:content-['-']",
                )}
              >
                <dt className="text-[11px] text-admin-muted">{tBatch(`codeParts.${key}`)}</dt>
                <dd
                  className={cn(
                    "rounded-sm bg-white px-1.5 py-1 font-mono text-lg leading-tight font-bold",
                    key === "category" && CATEGORY_STYLE[category].soft,
                    key === "category" && CATEGORY_STYLE[category].text,
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 flex items-center gap-1.5 text-[12px] font-medium text-status-open">
            <CheckIcon aria-hidden="true" className="size-3.5" />
            {tBatch("unused", { code })}
          </p>
        </>
      ) : (
        <p className="mt-2.5 text-[12px] leading-relaxed text-admin-muted">
          {code === undefined ? tCode("loading") : tCode("error")}
        </p>
      )}
    </div>
  );
}
