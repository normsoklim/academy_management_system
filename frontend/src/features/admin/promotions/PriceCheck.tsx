"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { controlClass, ControlField } from "@/features/admin/courses/CourseParts";
import { getStudioCourses, type StudioCourse } from "@/features/admin/online-courses/api";
import { isoToLocalInput } from "@/features/admin/courses/schema";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError, getAdminCourses, type AdminCourse } from "@/lib/api/client";
import { formatCents, type Quote } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { simulatePrice } from "./api";
import { simulateBody, simulateSchema, type SimulateInput } from "./schema";

type Failure = "quoteRequired" | "courseNotFound" | "generic";
type Result = { key: string; quote: Quote | null; failure: Failure | null };

/** Asks the API what a student would pay. Nothing is calculated here. */
export function PriceCheck({ version }: { version: number }) {
  const t = useTranslations("Admin.promotions.check");
  const tErrors = useTranslations("Admin.promotions.errors");
  const tForm = useTranslations("Admin.promotions.form");
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);
  const [online, setOnline] = useState<StudioCourse[]>([]);
  const [coursesFailed, setCoursesFailed] = useState(false);
  const [courseAttempt, setCourseAttempt] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const { register, control, setValue } = useForm<SimulateInput>({
    defaultValues: {
      courseCode: "",
      attendeeCount: 1,
      freeCourseCode: "",
      asMember: true,
      at: isoToLocalInput(new Date().toISOString()),
    },
  });
  const values = useWatch({ control }) as SimulateInput;
  const parsed = simulateSchema.safeParse(values);
  const errorFor = (field: string) => {
    const issue = parsed.success ? null : parsed.error.issues.find((i) => i.path[0] === field);
    return issue ? tErrors(issue.message as "atInvalid") : undefined;
  };
  const body = simulateBody(values);
  const key = body && `${body}#${version}#${attempt}`;

  useEffect(() => {
    let active = true;
    Promise.all([getAdminCourses(), features.lms ? getStudioCourses() : { courses: [] }]).then(
      ([r, studio]) => {
        if (!active) return;
        const open = r.courses.filter((c) => c.status === "published");
        setCourses(open);
        setOnline(studio.courses);
        setCoursesFailed(false);
        setValue("courseCode", open[0]?.code ?? "");
      },
      (e) => active && errorStatus(e) !== 401 && setCoursesFailed(true),
    );
    return () => {
      active = false;
    };
  }, [courseAttempt, setValue]);

  useEffect(() => {
    if (!key) return;
    let active = true;
    simulatePrice(JSON.parse(key.slice(0, key.indexOf("#")))).then(
      ({ quote }) => active && setResult({ key, quote, failure: null }),
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : "";
        const failure =
          code === "quote_required"
            ? "quoteRequired"
            : code === "course_not_found"
              ? "courseNotFound"
              : "generic";
        setResult({ key, quote: null, failure });
      },
    );
    return () => {
      active = false;
    };
  }, [key]);

  const current = result?.key === key ? result : null;
  const quote = current?.quote;
  // From the last answer, so the chosen option is not removed while the next one loads.
  const freeCourses = result?.quote?.freeCourses ?? [];
  const applied = quote?.discounts.find((d) => d.applied);
  const largest = Math.max(1, ...(quote?.discounts.map((d) => d.amountCents) ?? []));
  const small = cn(controlClass, "h-10");
  const isOnline = (code: string) => online.some((c) => c.code === code);
  const onePerson = isOnline(values.courseCode);

  return (
    <section aria-labelledby="price-check">
      <h2 id="price-check" className="text-lg font-bold">
        {t("title")}
      </h2>
      <p className="mt-1 mb-4 text-[13px] leading-relaxed text-admin-muted">{t("text")}</p>
      {coursesFailed ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {t("coursesError")}{" "}
          <button
            type="button"
            className="font-bold underline"
            onClick={() => setCourseAttempt((n) => n + 1)}
          >
            {t("retry")}
          </button>
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        <ControlField id="pc-course" label={t("course")}>
          {() => (
            <select
              id="pc-course"
              className={small}
              {...register("courseCode", {
                onChange: (e) => {
                  if (!isOnline(e.target.value)) return;
                  setValue("attendeeCount", 1);
                  setValue("freeCourseCode", "");
                },
              })}
            >
              {courses ? null : <option value="">{t("loadingCourses")}</option>}
              {courses?.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} · {c.title}
                </option>
              ))}
              {online.length ? (
                <optgroup label={tForm("onlineCourse")}>
                  {online.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          )}
        </ControlField>
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input type="checkbox" className="size-4 accent-[#15803d]" {...register("asMember")} />
          {t("member")}
        </label>
        <ControlField
          id="pc-count"
          label={t("attendees")}
          hint={onePerson ? t("onlineOnePerson") : undefined}
          error={errorFor("attendeeCount")}
        >
          {(describedBy) => (
            <input
              id="pc-count"
              type="number"
              min={1}
              readOnly={onePerson}
              className={cn(small, onePerson && "opacity-70")}
              aria-describedby={describedBy}
              aria-invalid={errorFor("attendeeCount") ? true : undefined}
              {...register("attendeeCount", { valueAsNumber: true })}
            />
          )}
        </ControlField>
        <ControlField id="pc-at" label={t("at")} error={errorFor("at")}>
          {(describedBy) => (
            <input
              id="pc-at"
              type="datetime-local"
              className={small}
              aria-describedby={describedBy}
              aria-invalid={errorFor("at") ? true : undefined}
              {...register("at")}
            />
          )}
        </ControlField>
        {freeCourses.length || values.freeCourseCode ? (
          <ControlField id="pc-free" label={t("freeCourse")}>
            {() => (
              <select
                id="pc-free"
                className={small}
                {...register("freeCourseCode")}
                value={values.freeCourseCode}
              >
                <option value="">{t("noFreeCourse")}</option>
                {values.freeCourseCode &&
                !freeCourses.some((c) => c.code === values.freeCourseCode) ? (
                  <option value={values.freeCourseCode}>{values.freeCourseCode}</option>
                ) : null}
                {freeCourses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {formatCents(c.priceCents)}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
        ) : null}
      </div>
      <div aria-live="polite" className="mt-4 rounded-2xl bg-admin-soft p-4">
        {current?.failure ? (
          <>
            <p className="text-sm font-semibold text-admin-warn-text">
              {t(`failure.${current.failure}`)}
            </p>
            {current.failure === "generic" ? (
              <button
                type="button"
                className="mt-2 text-sm font-bold underline"
                onClick={() => setAttempt((n) => n + 1)}
              >
                {t("retry")}
              </button>
            ) : null}
          </>
        ) : !quote ? (
          <p className="text-sm text-admin-muted">{key ? t("loading") : t("incomplete")}</p>
        ) : (
          <>
            <p className="text-[12px] text-admin-muted">{t("pays")}</p>
            <p className="text-[34px] leading-tight font-bold tracking-[-0.02em] tabular-nums">
              {formatCents(quote.totalCents)}
            </p>
            <p className="text-[13px] font-bold text-[#166534]">
              {applied ? t("wins", { name: applied.name }) : t("fullPrice")}
            </p>
            <ul className="mt-3 border-t border-admin-border pt-2">
              {quote.lines.map((line, i) => (
                <li key={i} className="flex justify-between gap-3 py-1 text-[12px]">
                  <span className="min-w-0">
                    {t("line", { title: line.title, quantity: line.quantity })}
                  </span>
                  <span className="font-semibold whitespace-nowrap tabular-nums">
                    {formatCents(line.totalCents)}
                  </span>
                </li>
              ))}
            </ul>
            <ul className="mt-2 flex flex-col gap-2.5 border-t border-admin-border pt-3">
              {quote.discounts.map((d) => (
                <li key={d.promotionId ?? d.source} className="text-[12px]">
                  <div
                    className={cn(
                      "flex justify-between gap-3",
                      d.applied ? "font-bold" : "text-admin-muted",
                    )}
                  >
                    <span className="min-w-0">{d.name}</span>
                    <span className="whitespace-nowrap tabular-nums">
                      {d.amountCents ? `−${formatCents(d.amountCents)}` : "—"}
                    </span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-admin-line">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        d.applied ? "bg-[#15803d]" : "bg-[#a8a299]",
                      )}
                      style={{ width: `${(d.amountCents / largest) * 100}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-admin-muted">
                    {d.reason ? t(`reason.${d.reason}`) : t("applied")}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
