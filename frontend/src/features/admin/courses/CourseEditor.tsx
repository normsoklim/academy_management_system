"use client";

import {
  AlertTriangleIcon,
  ArchiveIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  LockIcon,
  RefreshCwIcon,
  SendIcon,
  Trash2Icon,
} from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useForm, useWatch, type Control } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import {
  ApiError,
  archiveAdminCourse,
  createAdminCourse,
  deleteAdminCourse,
  getAdminCourse,
  getAdminTrainers,
  trainerName,
  previewAdminCourseCode,
  publishAdminCourse,
  updateAdminCourse,
  type AdminCourse,
  type AdminCourseInput,
  type SessionUser,
} from "@/lib/api/client";
import { noContent } from "@/features/catalog/content";
import { useSession } from "@/lib/auth/session";

import { COURSE_CATEGORIES, COURSE_LEVELS, PRELIMINARY_PARTS } from "./code";
import { courseResolver, emptyParts, toContentRequest, toContentValues } from "./content";
import { CourseContentFields } from "./CourseContentFields";
import { AdminPageHeader } from "@/features/admin/components/AdminPage";
import { ControlField, StatusBadge, controlClass } from "./CourseParts";
import {
  canArchiveCourse,
  canDeleteCourse,
  canEditCourse,
  canPublishCourse,
  readOnlyReason,
} from "./permissions";
import {
  COURSE_AUDIENCES,
  COURSE_DURATION_KINDS,
  COURSE_LANGUAGES,
  COURSE_MODES,
  courseFieldErrorKeys,
  isoToLocalInput,
  localInputToIso,
  startYearOf,
  type CourseFormInput,
} from "./schema";
import { useLeaveGuard } from "@/features/admin/components/useLeaveGuard";
import { noteDeleted } from "../components/deletedNotice";

type Role = SessionUser["role"];
type Notice = "created" | "updated" | "published" | "archived";
type Failure = "forbidden" | "codeLocked" | "inUse" | "notFound" | "generic";
type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "notFound" }
  | { status: "ready"; course: AdminCourse };

const blankForm: CourseFormInput = {
  title: "",
  category: "AI",
  level: "preliminary",
  part: "1",
  mode: "in_person",
  durationKind: "short",
  durationLabel: "",
  language: "km",
  audience: [],
  certificate: true,
  // Empty number inputs: the schema reports them as invalid until filled in.
  fee: undefined as unknown as number,
  capacity: undefined as unknown as number,
  summary: "",
  startsAt: "",
  endsAt: "",
  deadline: "",
  trainerId: "",
  venue: "",
  ...toContentValues(noContent),
};

// An empty input must equal the blank form, or an untouched form counts as changed.
const numberOrUndefined = (value: unknown) =>
  value === "" || value === null || value === undefined ? undefined : Number(value);

const toFormValues = (course: AdminCourse): CourseFormInput => ({
  title: course.title,
  category: course.category,
  level: course.level,
  part: course.part === null ? "1" : String(course.part),
  mode: course.mode,
  durationKind: course.durationKind,
  durationLabel: course.durationLabel,
  language: course.language,
  audience: [...course.audience],
  certificate: course.certificate,
  fee: course.fee,
  capacity: course.capacity,
  summary: course.summary,
  startsAt: isoToLocalInput(course.startsAt),
  endsAt: isoToLocalInput(course.endsAt),
  deadline: isoToLocalInput(course.deadline),
  trainerId: course.trainerId ?? "",
  venue: course.venue,
  ...toContentValues(course),
});

const toRequest = (values: CourseFormInput): AdminCourseInput => ({
  ...values,
  ...toContentRequest(values),
  part: values.level === "preliminary" ? Number(values.part) : null,
  trainerId: values.trainerId || null,
  startsAt: localInputToIso(values.startsAt),
  endsAt: localInputToIso(values.endsAt),
  deadline: localInputToIso(values.deadline),
});

function failureOf(e: unknown): Failure | null {
  const status = errorStatus(e);
  if (status === 401) return null; // apiFetch is already redirecting to login
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  if (code === "code_locked") return "codeLocked";
  if (code === "course_in_use") return "inUse";
  return "generic";
}

function FailureAlert({ failure }: { failure: Failure }) {
  const tErrors = useTranslations("Admin.courses.form.errors");
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm"
    >
      {failure === "generic" ? (
        <>
          <p className="font-semibold text-destructive">{tErrors("genericTitle")}</p>
          <p className="mt-0.5">{tErrors("genericText")}</p>
        </>
      ) : (
        <p className="font-semibold text-destructive">{tErrors(failure)}</p>
      )}
    </div>
  );
}

// T5.4: create (no id) or edit a course or webinar. Coordinators create and edit drafts;
// Admins also edit published courses and publish, archive or delete (D4). A webinar is a
// course with delivery mode online_live (D3). `saved="created"` comes from the create redirect.
export function CourseEditor({ id, saved }: { id?: string; saved?: string }) {
  const tCourses = useTranslations("Admin.courses");
  const tEditor = useTranslations("Admin.courses.editor");
  const tNav = useTranslations("Admin.nav");
  const router = useRouter();
  const { user } = useSession();
  const role: Role = user?.role ?? "student";
  const [state, setState] = useState<LoadState | null>(id ? { status: "loading" } : null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(saved === "created" ? "created" : null);
  const [formDirty, setFormDirty] = useState(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getAdminCourse(id).then(
      ({ course }) => {
        if (active) setState({ status: "ready", course });
      },
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        setState({ status: errorStatus(e) === 404 ? "notFound" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  const course = state?.status === "ready" ? state.course : undefined;

  useLeaveGuard(formDirty, tEditor("leaveUnsaved"));

  function handleChanged(updated: AdminCourse, kind: Notice) {
    setState({ status: "ready", course: updated });
    setNotice(kind);
    // The pressed button may be gone (Publish after publishing); move focus to the result.
    requestAnimationFrame(() => noticeRef.current?.focus());
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <NextLink
          href="/admin/courses"
          className="inline-flex items-center gap-1.5 rounded-md text-[12px] font-bold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {tEditor("back")}
        </NextLink>
        <div className="mt-3">
          <AdminPageHeader
            title={course?.title ?? (id ? tNav("courses") : tEditor("newTitle"))}
            subtitle={course ? tEditor("editLead") : id ? undefined : tEditor("newLead")}
            actions={course ? <StatusBadge status={course.status} /> : undefined}
          />
        </div>
      </div>

      {notice && course && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEditor(`saved.${notice}`, { code: course.code })}
        </p>
      )}

      {state?.status === "loading" ? (
        <div role="status" aria-label={tEditor("loading")} className="flex flex-col gap-4">
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-40 animate-pulse rounded-xl bg-[#ebe8e3]" />
          ))}
        </div>
      ) : state?.status === "notFound" || state?.status === "error" ? (
        <div className="rounded-xl border border-destructive/40 bg-white p-6 md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">
                {state.status === "notFound"
                  ? tEditor("notFoundTitle")
                  : tCourses("loadErrorTitle")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {state.status === "notFound"
                  ? tCourses("form.errors.notFound")
                  : tCourses("loadErrorText")}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {state.status === "error" && (
              <Button
                type="button"
                onClick={() => {
                  setState({ status: "loading" });
                  setAttempt((n) => n + 1);
                }}
              >
                <RefreshCwIcon aria-hidden="true" />
                {tCourses("retry")}
              </Button>
            )}
            <Button asChild variant="outline">
              <NextLink href="/admin/courses">{tEditor("back")}</NextLink>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <CourseForm
            key={course ? `${course.id}-${course.status}` : "new"}
            course={course}
            role={role}
            onDirtyChange={setFormDirty}
            onCreated={(created) =>
              router.replace(`/admin/courses/${encodeURIComponent(created.id)}?saved=created`)
            }
            onUpdated={(updated) => handleChanged(updated, "updated")}
          />
          {course && (
            <StatusPanel
              course={course}
              role={role}
              formDirty={formDirty}
              onChanged={handleChanged}
              onDeleted={() => {
                noteDeleted("courses", { id: course.id, name: course.code });
                router.push("/admin/courses");
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}

function CourseForm({
  course,
  role,
  onDirtyChange,
  onCreated,
  onUpdated,
}: {
  course?: AdminCourse;
  role: Role;
  onDirtyChange: (dirty: boolean) => void;
  onCreated: (course: AdminCourse) => void;
  onUpdated: (course: AdminCourse) => void;
}) {
  const tCourses = useTranslations("Admin.courses");
  const tForm = useTranslations("Admin.courses.form");
  const tErrors = useTranslations("Admin.courses.form.errors");
  const tEditor = useTranslations("Admin.courses.editor");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [trainers, setTrainers] = useState<{ id: string; name: string }[]>([]);
  const readOnly = course ? !canEditCourse(role, course.status) : false;
  const reason = course ? readOnlyReason(role, course.status) : null;
  const identityLocked = course?.status === "published";
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    getValues,
    trigger,
    reset,
    control,
    formState: { errors, isSubmitting, isSubmitted, isDirty },
  } = useForm<CourseFormInput>({
    resolver: courseResolver,
    mode: "onTouched",
    defaultValues: course ? toFormValues(course) : blankForm,
  });

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

  useEffect(() => {
    getAdminTrainers().then(
      (r) => setTrainers(r.trainers.map((tr) => ({ id: tr.id, name: trainerName(tr) }))),
      () => undefined,
    );
  }, []);
  // Keeps the assigned trainer selectable while the list loads, or by ID if it is not in there.
  const assigned = course?.trainerId;
  const trainerOptions =
    assigned && !trainers.some((tr) => tr.id === assigned)
      ? [{ id: assigned, name: "" }, ...trainers]
      : trainers;

  const level = useWatch({ control, name: "level" });

  const fieldError = (name: keyof CourseFormInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return tErrors(
      (courseFieldErrorKeys as readonly string[]).includes(key)
        ? (key as (typeof courseFieldErrorKeys)[number])
        : "invalid",
    );
  };

  async function onSubmit(values: CourseFormInput) {
    setFailure(null);
    try {
      if (course) {
        const { course: updated } = await updateAdminCourse(course.id, toRequest(values));
        reset(toFormValues(updated));
        onUpdated(updated);
      } else {
        const { course: created } = await createAdminCourse(toRequest(values));
        onCreated(created);
      }
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      setFailure(failureOf(e));
    }
  }

  const select = (name: keyof CourseFormInput, describedBy: string | undefined) => ({
    id: `course-${name}`,
    className: controlClass,
    "aria-describedby": describedBy,
    "aria-invalid": errors[name] ? true : undefined,
    ...register(name),
  });

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit, () => setFailure(null))(e)}
      noValidate
      className="flex min-w-0 flex-col gap-6"
    >
      {reason && (
        <p className="flex items-start gap-2 rounded-md border border-admin-border bg-[#ebe8e3] px-4 py-3 text-sm font-semibold">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEditor(`readOnly.${reason}`)}
        </p>
      )}
      {failure ? (
        <FailureAlert failure={failure} />
      ) : isSubmitted && Object.keys(errors).length > 0 ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {tErrors("fix")}
        </p>
      ) : null}

      <CodePreview course={course} control={control} />

      <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-6">
        <FormSection title={tForm("sections.details")}>
          <Field
            inputClassName={controlClass}
            id="course-title"
            label={tForm("title")}
            required
            placeholder={tForm("titlePlaceholder")}
            error={fieldError("title")}
            className="md:col-span-2"
            {...register("title")}
          />
          <ControlField
            id="course-category"
            label={tForm("category")}
            required
            hint={identityLocked ? tEditor("identityLocked") : undefined}
            error={fieldError("category")}
          >
            {(describedBy) => (
              <select {...select("category", describedBy)} disabled={identityLocked}>
                {COURSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          <ControlField
            id="course-level"
            label={tForm("level")}
            required
            error={fieldError("level")}
          >
            {(describedBy) => (
              <select {...select("level", describedBy)} disabled={identityLocked}>
                {COURSE_LEVELS.map((value) => (
                  <option key={value} value={value}>
                    {tCourses(`levels.${value}`)}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          {level === "preliminary" && (
            <ControlField
              id="course-part"
              label={tForm("part")}
              required
              error={fieldError("part")}
            >
              {(describedBy) => (
                <select {...select("part", describedBy)} disabled={identityLocked}>
                  {PRELIMINARY_PARTS.map((part) => (
                    <option key={part} value={String(part)}>
                      {tCourses("part", { part })}
                    </option>
                  ))}
                </select>
              )}
            </ControlField>
          )}
          <ControlField
            id="course-summary"
            label={tForm("summary")}
            required
            hint={tForm("summaryHint")}
            error={fieldError("summary")}
            className="md:col-span-2"
          >
            {(describedBy) => (
              <textarea
                id="course-summary"
                rows={4}
                aria-required="true"
                aria-describedby={describedBy}
                aria-invalid={errors.summary ? true : undefined}
                className={`${controlClass} h-auto py-3`}
                {...register("summary")}
              />
            )}
          </ControlField>
        </FormSection>

        <FormSection title={tForm("sections.delivery")}>
          <ControlField
            id="course-mode"
            label={tForm("mode")}
            required
            hint={tForm("modeHint")}
            error={fieldError("mode")}
          >
            {(describedBy) => (
              <select
                {...select("mode", describedBy)}
                // Errors of the part that is now hidden must not stay behind.
                {...register("mode", { onChange: () => isSubmitted && void trigger() })}
              >
                {COURSE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {tCourses(`modes.${mode}`)}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          <ControlField
            id="course-trainerId"
            label={tForm("trainer")}
            error={fieldError("trainerId")}
          >
            {(describedBy) => (
              <select {...select("trainerId", describedBy)}>
                <option value="">{tForm("trainerTbc")}</option>
                {trainerOptions.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.name ? `${trainer.name} (${trainer.id})` : trainer.id}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          <Field
            inputClassName={controlClass}
            id="course-venue"
            label={tForm("venue")}
            required
            placeholder={tForm("venuePlaceholder")}
            error={fieldError("venue")}
            className="md:col-span-2"
            {...register("venue")}
          />
          <ControlField
            id="course-durationKind"
            label={tForm("durationKind")}
            required
            error={fieldError("durationKind")}
          >
            {(describedBy) => (
              <select {...select("durationKind", describedBy)}>
                {COURSE_DURATION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {tCourses(`durationKinds.${kind}`)}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          <Field
            inputClassName={controlClass}
            id="course-durationLabel"
            label={tForm("durationLabel")}
            required
            placeholder={tForm("durationLabelPlaceholder")}
            error={fieldError("durationLabel")}
            {...register("durationLabel")}
          />
        </FormSection>

        <FormSection title={tForm("sections.schedule")} note={tForm("dateHint")}>
          <Field
            inputClassName={controlClass}
            id="course-startsAt"
            label={tForm("startsAt")}
            required
            type="datetime-local"
            error={fieldError("startsAt")}
            {...register("startsAt")}
          />
          <Field
            inputClassName={controlClass}
            id="course-endsAt"
            label={tForm("endsAt")}
            required
            type="datetime-local"
            error={fieldError("endsAt")}
            {...register("endsAt")}
          />
          <Field
            inputClassName={controlClass}
            id="course-deadline"
            label={tForm("deadline")}
            required
            type="datetime-local"
            error={fieldError("deadline")}
            {...register("deadline")}
          />
          <Field
            inputClassName={controlClass}
            id="course-capacity"
            label={tForm("capacity")}
            required
            type="number"
            inputMode="numeric"
            min={1}
            max={5000}
            step={1}
            error={fieldError("capacity")}
            {...register("capacity", { setValueAs: numberOrUndefined })}
          />
          <ControlField
            id="course-fee"
            label={tForm("fee")}
            required
            hint={tForm("feeHint")}
            error={fieldError("fee")}
          >
            {(describedBy) => (
              <input
                id="course-fee"
                type="number"
                inputMode="decimal"
                min={0}
                max={10000}
                step="0.01"
                aria-required="true"
                aria-describedby={describedBy}
                aria-invalid={errors.fee ? true : undefined}
                className={controlClass}
                {...register("fee", { setValueAs: numberOrUndefined })}
              />
            )}
          </ControlField>
        </FormSection>

        <FormSection title={tForm("sections.audience")}>
          <ControlField
            id="course-language"
            label={tForm("language")}
            required
            error={fieldError("language")}
          >
            {(describedBy) => (
              <select {...select("language", describedBy)}>
                {COURSE_LANGUAGES.map((language) => (
                  <option key={language} value={language}>
                    {tCourses(`languages.${language}`)}
                  </option>
                ))}
              </select>
            )}
          </ControlField>
          <fieldset
            aria-describedby={errors.audience ? "course-audience-error" : undefined}
            className="min-w-0"
          >
            <legend className="mb-2 text-sm font-semibold">
              {tForm("audience")}
              <span aria-hidden="true" className="text-destructive">
                {" "}
                *
              </span>
            </legend>
            <div className="flex flex-col gap-2">
              {COURSE_AUDIENCES.map((audience) => (
                <label key={audience} className="flex items-center gap-2.5 text-[15px]">
                  <input
                    type="checkbox"
                    value={audience}
                    className="size-4 accent-primary"
                    {...register("audience")}
                  />
                  {tCourses(`audiences.${audience}`)}
                </label>
              ))}
            </div>
            {errors.audience && (
              <p id="course-audience-error" className="mt-1.5 text-sm text-destructive">
                {fieldError("audience")}
              </p>
            )}
          </fieldset>
          <label className="flex items-center gap-2.5 self-start text-[15px] font-semibold md:pt-8">
            <input type="checkbox" className="size-4 accent-primary" {...register("certificate")} />
            {tForm("certificate")}
          </label>
        </FormSection>
      </fieldset>

      <FormSection title={tForm("sections.content")}>
        <CourseContentFields
          control={control}
          register={register}
          errors={errors}
          setFocus={setFocus}
          getValues={getValues}
          readOnly={readOnly}
          live={course?.status === "published"}
        />
      </FormSection>

      {!readOnly && (
        <div className="flex flex-wrap justify-end gap-3">
          <Button asChild variant="cancel">
            <NextLink href="/admin/courses">{tForm("cancel")}</NextLink>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? tForm("submitting")
              : course
                ? tForm("submitUpdate")
                : tForm("submitCreate")}
          </Button>
        </div>
      )}
    </form>
  );
}

function FormSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-xl border border-admin-border bg-white p-5 md:p-6">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true" className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[17px] font-extrabold tracking-tight text-admin-ink">{title}</p>
        {note && <p className="text-xs text-admin-muted">{note}</p>}
      </div>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/**
 * Live code preview. A saved course keeps its code unless a draft's category, level, part or
 * start year changes; otherwise the API proposes the next free code (final on save).
 */
function CodePreview({
  course,
  control,
}: {
  course?: AdminCourse;
  control: Control<CourseFormInput>;
}) {
  const tCode = useTranslations("Admin.courses.code");
  const [category, level, part, startsAt] = useWatch({
    control,
    name: ["category", "level", "part", "startsAt"],
  });
  const partNumber = level === "preliminary" ? Number(part) || 1 : null;
  const year = startYearOf(startsAt);
  const key = `${category}|${level}|${partNumber}|${year}`;
  const savedCode =
    course &&
    (course.status !== "draft" ||
      (course.category === category &&
        course.level === level &&
        course.part === partNumber &&
        startYearOf(isoToLocalInput(course.startsAt)) === year))
      ? course.code
      : null;
  const [preview, setPreview] = useState<{ key: string; code: string | null } | null>(null);

  useEffect(() => {
    if (savedCode) return;
    let active = true;
    const timer = setTimeout(() => {
      previewAdminCourseCode({ category, level, part: partNumber, year }).then(
        ({ code }) => {
          if (active) setPreview({ key, code });
        },
        () => {
          if (active) setPreview({ key, code: null });
        },
      );
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [category, level, partNumber, year, key, savedCode]);

  // undefined: still loading; null: the preview failed.
  const code = savedCode ?? (preview?.key === key ? preview.code : undefined);
  const hint = savedCode
    ? course?.status === "draft"
      ? tCode("savedHint")
      : tCode("lockedHint")
    : code === null
      ? tCode("error")
      : tCode("previewHint");

  return (
    <div
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-admin-border bg-white p-5 md:p-6"
    >
      <div>
        <p className="text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
          {tCode("label")}
        </p>
        <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight md:text-3xl">
          {code ?? (code === null ? "—" : tCode("loading"))}
        </p>
      </div>
      <p className="max-w-xs text-xs leading-relaxed text-admin-muted">{hint}</p>
    </div>
  );
}

type Action = "publish" | "archive" | "delete";

function StatusPanel({
  course,
  role,
  formDirty,
  onChanged,
  onDeleted,
}: {
  course: AdminCourse;
  role: Role;
  formDirty: boolean;
  onChanged: (course: AdminCourse, kind: Notice) => void;
  onDeleted: () => void;
}) {
  const tActions = useTranslations("Admin.courses.actions");
  const [action, setAction] = useState<Action | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const buttons = [
    { action: "publish" as const, Icon: SendIcon, allowed: canPublishCourse(role, course.status) },
    {
      action: "archive" as const,
      Icon: ArchiveIcon,
      allowed: canArchiveCourse(role, course.status),
    },
    { action: "delete" as const, Icon: Trash2Icon, allowed: canDeleteCourse(role) },
  ].filter((item) => item.allowed);

  return (
    <aside className="flex flex-col gap-4 rounded-xl border border-admin-border bg-white p-5 xl:sticky xl:top-20">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{tActions("title")}</h2>
        <StatusBadge status={course.status} />
      </div>
      {buttons.length === 0 ? (
        <p className="text-sm leading-relaxed text-admin-muted">{tActions("coordinatorHint")}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {buttons.map(({ action: item, Icon }) => (
            <Button
              key={item}
              type="button"
              variant={
                item === "publish" ? "default" : item === "delete" ? "destructive" : "secondary"
              }
              // Publish and archive act on the saved course, so unsaved edits must be saved first.
              disabled={formDirty && item !== "delete"}
              onClick={(event) => {
                openerRef.current = event.currentTarget;
                setAction(item);
              }}
            >
              <Icon aria-hidden="true" />
              {tActions(item)}
            </Button>
          ))}
          {formDirty && (
            <p className="text-xs leading-relaxed text-admin-muted">{tActions("saveFirst")}</p>
          )}
        </div>
      )}
      <ConfirmActionDialog
        course={course}
        action={action}
        onClose={() => setAction(null)}
        onChanged={(updated, kind) => {
          setAction(null);
          onChanged(updated, kind);
        }}
        onDeleted={onDeleted}
        returnFocusRef={openerRef}
      />
    </aside>
  );
}

function ConfirmActionDialog({
  course,
  action,
  onClose,
  onChanged,
  onDeleted,
  returnFocusRef,
}: {
  course: AdminCourse;
  action: Action | null;
  onClose: () => void;
  onChanged: (course: AdminCourse, kind: Notice) => void;
  onDeleted: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const tActions = useTranslations("Admin.courses.actions");
  const tContent = useTranslations("Admin.courses.form.content");
  const missing = emptyParts(course);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [working, setWorking] = useState(false);

  async function confirm() {
    if (!action || working) return;
    setFailure(null);
    setWorking(true);
    try {
      if (action === "delete") {
        await deleteAdminCourse(course.id);
        onDeleted();
        return;
      }
      const run = action === "publish" ? publishAdminCourse : archiveAdminCourse;
      const { course: updated } = await run(course.id);
      onChanged(updated, action === "publish" ? "published" : "archived");
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setWorking(false);
    }
  }

  return (
    <Dialog
      open={action !== null}
      onOpenChange={(open) => {
        if (open) return;
        setFailure(null);
        onClose();
      }}
    >
      <DialogContent
        closeLabel={tActions("close")}
        // Back to the button that opened it; after Publish/Archive that button is gone and the
        // editor focuses the result message instead.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
        }}
      >
        {action && (
          <>
            <DialogHeader>
              <DialogTitle>
                {tActions(`confirm.${action}.title`, { code: course.code })}
              </DialogTitle>
              <DialogDescription>{tActions(`confirm.${action}.text`)}</DialogDescription>
            </DialogHeader>
            {action === "publish" && missing.length > 0 && (
              <p className="rounded-md bg-admin-soft px-3.5 py-3 text-sm">
                {tActions("publishEmpty", {
                  parts: missing.map((part) => tContent(part)).join(", "),
                })}
              </p>
            )}
            {failure && <FailureAlert failure={failure} />}
            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="cancel"
                onClick={() => {
                  setFailure(null);
                  onClose();
                }}
                disabled={working}
                autoFocus
              >
                {tActions("cancel")}
              </Button>
              <Button
                type="button"
                variant={action === "delete" ? "destructive" : "default"}
                onClick={() => void confirm()}
                disabled={working}
              >
                {working ? tActions("working") : tActions(`confirm.${action}.action`)}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
