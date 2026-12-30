"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  ImageUpIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdminPageHeader } from "@/features/admin/components/AdminPage";
import { ControlField, controlClass } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import {
  ApiError,
  createAdminTrainer,
  deleteAdminTrainer,
  getAdminTrainer,
  trainerName,
  updateAdminTrainer,
  uploadTrainerPhoto,
  type AdminTrainer,
} from "@/lib/api/client";

import { noteDeleted } from "../components/deletedNotice";
import { COURSE_CATEGORIES } from "../courses/code";
import {
  credentialLines,
  photoProblem,
  PHOTO_TYPES,
  trainerFieldErrorKeys,
  trainerFormSchema,
  type TrainerFormInput,
} from "./schema";
import { TrainerAccessPanel } from "./TrainerAccess";
import { TrainerAvatar } from "./TrainerAvatar";

type Failure = "forbidden" | "notFound" | "generic";
type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "notFound" }
  | { status: "ready"; trainer: AdminTrainer };

const blankForm: TrainerFormInput = {
  firstName: "",
  lastName: "",
  category: "AI",
  headline: "",
  role: "",
  expertise: "",
  bio: "",
  credentials: "",
  photoUrl: null,
  gender: null,
  dateOfBirth: null,
  email: null,
  phone: null,
  address: null,
  qualification: null,
  specialization: null,
  experienceYears: null,
  employmentType: null,
  hireDate: null,
  notes: null,
};

// An empty field is sent as null, not as an empty text.
const OPTIONAL = { setValueAs: (v: string | null) => v || null };
const OPTIONAL_NUMBER = {
  setValueAs: (v: string | number | null) => (v === "" || v === null ? null : Number(v)),
};

const toFormValues = (trainer: AdminTrainer): TrainerFormInput => ({
  firstName: trainer.firstName,
  lastName: trainer.lastName,
  category: trainer.category,
  headline: trainer.headline,
  role: trainer.role,
  expertise: trainer.expertise,
  bio: trainer.bio,
  credentials: trainer.credentials.join("\n"),
  photoUrl: trainer.photoUrl,
  gender: trainer.gender ?? null,
  dateOfBirth: trainer.dateOfBirth ?? null,
  email: trainer.email ?? null,
  phone: trainer.phone ?? null,
  address: trainer.address ?? null,
  qualification: trainer.qualification ?? null,
  specialization: trainer.specialization ?? null,
  experienceYears: trainer.experienceYears ?? null,
  employmentType: trainer.employmentType ?? null,
  hireDate: trainer.hireDate ?? null,
  notes: trainer.notes ?? null,
});

function failureOf(e: unknown): Failure | null {
  const status = errorStatus(e);
  if (status === 401) return null; // apiFetch is already redirecting to login
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  return "generic";
}

function FailureAlert({ failure }: { failure: Failure }) {
  const tErrors = useTranslations("Admin.trainers.form.errors");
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

// T5.5: create (no id) or edit a trainer profile with photo. Admins and Coordinators manage
// trainers; the API assigns the TRN- ID on create. `saved="created"` comes from the redirect.
export function TrainerEditor({ id, saved }: { id?: string; saved?: string }) {
  const tTrainers = useTranslations("Admin.trainers");
  const tEditor = useTranslations("Admin.trainers.editor");
  const tNav = useTranslations("Admin.nav");
  const router = useRouter();
  const [state, setState] = useState<LoadState | null>(id ? { status: "loading" } : null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<"created" | "updated" | null>(
    saved === "created" ? "created" : null,
  );
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getAdminTrainer(id).then(
      ({ trainer }) => {
        if (active) setState({ status: "ready", trainer });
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

  const trainer = state?.status === "ready" ? state.trainer : undefined;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <NextLink
          href="/admin/trainers"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {tEditor("back")}
        </NextLink>
        <div className="mt-3">
          <AdminPageHeader
            title={
              (trainer && trainerName(trainer)) ?? (id ? tNav("trainers") : tEditor("newTitle"))
            }
            subtitle={trainer ? tEditor("editLead") : id ? undefined : tEditor("newLead")}
          />
        </div>
      </div>

      {notice && trainer && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEditor(`saved.${notice}`, { id: trainer.id })}
        </p>
      )}

      {/* Outside the profile form, or the dialog's submit would bubble into it. */}
      {trainer && <TrainerAccessPanel trainer={{ id: trainer.id, name: trainerName(trainer) }} />}

      {state?.status === "loading" ? (
        <div role="status" aria-label={tEditor("loading")} className="flex flex-col gap-4">
          {[0, 1].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-xl bg-[#ebe8e3]" />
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
                  : tTrainers("loadErrorTitle")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {state.status === "notFound"
                  ? tTrainers("form.errors.notFound")
                  : tTrainers("loadErrorText")}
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
                {tTrainers("retry")}
              </Button>
            )}
            <Button asChild variant="outline">
              <NextLink href="/admin/trainers">{tEditor("back")}</NextLink>
            </Button>
          </div>
        </div>
      ) : (
        <TrainerForm
          key={trainer?.id ?? "new"}
          trainer={trainer}
          onCreated={(created) =>
            router.replace(`/admin/trainers/${encodeURIComponent(created.id)}?saved=created`)
          }
          onUpdated={(updated) => {
            setState({ status: "ready", trainer: updated });
            setNotice("updated");
            requestAnimationFrame(() => noticeRef.current?.focus());
          }}
          onDeleted={(deleted) => {
            noteDeleted("trainers", { id: deleted.id, name: trainerName(deleted) });
            router.push("/admin/trainers");
          }}
        />
      )}
    </section>
  );
}

function TrainerForm({
  trainer,
  onCreated,
  onUpdated,
  onDeleted,
}: {
  trainer?: AdminTrainer;
  onCreated: (trainer: AdminTrainer) => void;
  onUpdated: (trainer: AdminTrainer) => void;
  onDeleted: (trainer: AdminTrainer) => void;
}) {
  const tForm = useTranslations("Admin.trainers.form");
  const tErrors = useTranslations("Admin.trainers.form.errors");
  const tEditor = useTranslations("Admin.trainers.editor");
  const tDelete = useTranslations("Admin.trainers.delete");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TrainerFormInput>({
    resolver: zodResolver(trainerFormSchema),
    mode: "onTouched",
    defaultValues: trainer ? toFormValues(trainer) : blankForm,
  });
  const [firstName, lastName, photoUrl] = useWatch({
    control,
    name: ["firstName", "lastName", "photoUrl"],
  });

  const fieldError = (field: keyof TrainerFormInput) => {
    const key = errors[field]?.message;
    if (!key) return undefined;
    return tErrors(
      (trainerFieldErrorKeys as readonly string[]).includes(key)
        ? (key as (typeof trainerFieldErrorKeys)[number])
        : "invalid",
    );
  };

  async function onSubmit(values: TrainerFormInput) {
    setFailure(null);
    const input = { ...values, credentials: credentialLines(values.credentials) };
    try {
      if (trainer) {
        const { trainer: updated } = await updateAdminTrainer(trainer.id, input);
        reset(toFormValues(updated));
        onUpdated(updated);
      } else {
        const { trainer: created } = await createAdminTrainer(input);
        onCreated(created);
      }
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      setFailure(failureOf(e));
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      noValidate
      className="flex max-w-4xl min-w-0 flex-col gap-6"
    >
      {failure && <FailureAlert failure={failure} />}

      <FormSection title={tForm("sections.profile")}>
        <div className="md:col-span-2">
          <p className="text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
            {tEditor("idLabel")}
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold">
            {trainer?.id ?? (
              <span className="font-sans text-base font-semibold text-admin-muted">
                {tEditor("idPending")}
              </span>
            )}
          </p>
        </div>
        <Field
          inputClassName={controlClass}
          id="trainer-firstName"
          label={tForm("firstName")}
          required
          autoComplete="off"
          placeholder={tForm("firstNamePlaceholder")}
          error={fieldError("firstName")}
          {...register("firstName")}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-lastName"
          label={tForm("lastName")}
          required
          autoComplete="off"
          placeholder={tForm("lastNamePlaceholder")}
          error={fieldError("lastName")}
          {...register("lastName")}
        />
        <ControlField
          id="trainer-category"
          label={tForm("category")}
          required
          error={fieldError("category")}
        >
          {(describedBy) => (
            <select
              id="trainer-category"
              aria-describedby={describedBy}
              aria-invalid={errors.category ? true : undefined}
              className={controlClass}
              {...register("category")}
            >
              {COURSE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        <Field
          inputClassName={controlClass}
          id="trainer-headline"
          label={tForm("headline")}
          required
          placeholder={tForm("headlinePlaceholder")}
          error={fieldError("headline")}
          {...register("headline")}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-role"
          label={tForm("role")}
          required
          placeholder={tForm("rolePlaceholder")}
          error={fieldError("role")}
          {...register("role")}
        />
      </FormSection>

      <FormSection title={tForm("sections.photo")}>
        <PhotoField
          firstName={firstName}
          lastName={lastName}
          photoUrl={photoUrl}
          error={fieldError("photoUrl")}
          onChange={(url) => setValue("photoUrl", url, { shouldDirty: true })}
          onUploading={setUploading}
        />
      </FormSection>

      <FormSection title={tForm("sections.about")}>
        <TextArea
          id="trainer-expertise"
          label={tForm("expertise")}
          hint={tForm("expertiseHint")}
          rows={3}
          error={fieldError("expertise")}
          field={register("expertise")}
        />
        <TextArea
          id="trainer-bio"
          label={tForm("bio")}
          rows={6}
          error={fieldError("bio")}
          field={register("bio")}
        />
        <TextArea
          id="trainer-credentials"
          label={tForm("credentials")}
          hint={tForm("credentialsHint")}
          rows={4}
          optional
          error={fieldError("credentials")}
          field={register("credentials")}
        />
      </FormSection>

      <FormSection title={tForm("sections.details")}>
        <Field
          inputClassName={controlClass}
          id="trainer-email"
          label={tForm("email")}
          type="email"
          placeholder={tForm("emailPlaceholder")}
          error={fieldError("email")}
          {...register("email", OPTIONAL)}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-phone"
          label={tForm("phone")}
          placeholder={tForm("phonePlaceholder")}
          error={fieldError("phone")}
          {...register("phone", OPTIONAL)}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-qualification"
          label={tForm("qualification")}
          placeholder={tForm("qualificationPlaceholder")}
          error={fieldError("qualification")}
          {...register("qualification", OPTIONAL)}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-specialization"
          label={tForm("specialization")}
          placeholder={tForm("specializationPlaceholder")}
          error={fieldError("specialization")}
          {...register("specialization", OPTIONAL)}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-experienceYears"
          label={tForm("experienceYears")}
          type="number"
          placeholder={tForm("experienceYearsPlaceholder")}
          error={fieldError("experienceYears")}
          {...register("experienceYears", OPTIONAL_NUMBER)}
        />
        <ControlField
          id="trainer-employmentType"
          label={tForm("employmentType")}
          error={fieldError("employmentType")}
        >
          {(describedBy) => (
            <select
              id="trainer-employmentType"
              aria-describedby={describedBy}
              aria-invalid={errors.employmentType ? true : undefined}
              className={controlClass}
              {...register("employmentType", OPTIONAL)}
            >
              <option value="">{tForm("selectEmploymentType")}</option>
              <option value="FULL_TIME">{tForm("employmentTypes.FULL_TIME")}</option>
              <option value="PART_TIME">{tForm("employmentTypes.PART_TIME")}</option>
              <option value="CONTRACT">{tForm("employmentTypes.CONTRACT")}</option>
            </select>
          )}
        </ControlField>
        <Field
          inputClassName={controlClass}
          id="trainer-hireDate"
          label={tForm("hireDate")}
          type="date"
          error={fieldError("hireDate")}
          {...register("hireDate", OPTIONAL)}
        />
        <Field
          inputClassName={controlClass}
          id="trainer-dateOfBirth"
          label={tForm("dateOfBirth")}
          type="date"
          error={fieldError("dateOfBirth")}
          {...register("dateOfBirth", OPTIONAL)}
        />
        <ControlField id="trainer-gender" label={tForm("gender")} error={fieldError("gender")}>
          {(describedBy) => (
            <select
              id="trainer-gender"
              aria-describedby={describedBy}
              aria-invalid={errors.gender ? true : undefined}
              className={controlClass}
              {...register("gender", OPTIONAL)}
            >
              <option value="">{tForm("selectGender")}</option>
              <option value="male">{tForm("genders.male")}</option>
              <option value="female">{tForm("genders.female")}</option>
              <option value="other">{tForm("genders.other")}</option>
            </select>
          )}
        </ControlField>
        <TextArea
          id="trainer-address"
          label={tForm("address")}
          optional
          rows={2}
          error={fieldError("address")}
          field={register("address", OPTIONAL)}
        />
        <TextArea
          id="trainer-notes"
          label={tForm("notes")}
          optional
          rows={3}
          error={fieldError("notes")}
          field={register("notes", OPTIONAL)}
        />
      </FormSection>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {trainer ? (
          <Button
            ref={deleteButtonRef}
            type="button"
            variant="destructive"
            onClick={() => setDeleting(true)}
          >
            <Trash2Icon aria-hidden="true" />
            {tDelete("action")}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="cancel">
            <NextLink href="/admin/trainers">{tForm("cancel")}</NextLink>
          </Button>
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting
              ? tForm("submitting")
              : trainer
                ? tForm("submitUpdate")
                : tForm("submitCreate")}
          </Button>
        </div>
      </div>

      {trainer && (
        <DeleteTrainerDialog
          trainer={trainer}
          open={deleting}
          onClose={() => setDeleting(false)}
          returnFocusRef={deleteButtonRef}
          onDeleted={() => onDeleted(trainer)}
        />
      )}
    </form>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-xl border border-admin-border bg-white p-5 md:p-6">
      <legend className="sr-only">{title}</legend>
      <p
        aria-hidden="true"
        className="mb-5 text-[17px] font-extrabold tracking-tight text-admin-ink"
      >
        {title}
      </p>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function TextArea({
  id,
  label,
  hint,
  rows,
  optional,
  error,
  field,
}: {
  id: string;
  label: string;
  hint?: string;
  rows: number;
  optional?: boolean;
  error?: string;
  field: UseFormRegisterReturn;
}) {
  return (
    <ControlField
      id={id}
      label={label}
      required={!optional}
      hint={hint}
      error={error}
      className="md:col-span-2"
    >
      {(describedBy) => (
        <textarea
          id={id}
          rows={rows}
          aria-required={optional ? undefined : true}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={`${controlClass} h-auto py-3`}
          {...field}
        />
      )}
    </ControlField>
  );
}

type PhotoStatus =
  | { kind: "idle" }
  | { kind: "uploading" }
  | { kind: "uploaded" }
  | { kind: "error"; key: "photoType" | "photoTooLarge" | "photoUpload" };

/** Photo picker: checks type and size, uploads through a presigned URL, then sets photoUrl. */
function PhotoField({
  firstName,
  lastName,
  photoUrl,
  error,
  onChange,
  onUploading,
}: {
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  error?: string;
  onChange: (url: string | null) => void;
  /** Saving waits for the upload, or the photo would be left out. */
  onUploading: (uploading: boolean) => void;
}) {
  const tForm = useTranslations("Admin.trainers.form");
  const tErrors = useTranslations("Admin.trainers.form.errors");
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<PhotoStatus>({ kind: "idle" });

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) {
      setStatus({ kind: "error", key: problem });
      return;
    }
    setStatus({ kind: "uploading" });
    onUploading(true);
    try {
      onChange(await uploadTrainerPhoto(file));
      setStatus({ kind: "uploaded" });
    } catch (e) {
      if (errorStatus(e) === 401) return;
      setStatus({ kind: "error", key: "photoUpload" });
    } finally {
      onUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const message = status.kind === "error" ? tErrors(status.key) : error;

  return (
    <div className="flex flex-wrap items-start gap-5 md:col-span-2">
      <TrainerAvatar
        trainer={{ name: `${firstName} ${lastName}`.trim() || "Trainer", photoUrl }}
        className="aspect-[4/5] w-28 text-xl"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor="trainer-photo"
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-admin-border bg-white px-5 text-sm font-semibold hover:bg-[#ebe8e3] has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-admin-ink/20"
          >
            <ImageUpIcon aria-hidden="true" className="size-4" />
            {photoUrl ? tForm("photoReplace") : tForm("photoChoose")}
            <input
              ref={inputRef}
              id="trainer-photo"
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              aria-describedby={`trainer-photo-hint${message ? " trainer-photo-error" : ""}`}
              aria-invalid={message ? true : undefined}
              disabled={status.kind === "uploading"}
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
          </label>
          {photoUrl && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onChange(null);
                setStatus({ kind: "idle" });
              }}
            >
              <XIcon aria-hidden="true" />
              {tForm("photoRemove")}
            </Button>
          )}
        </div>
        <p id="trainer-photo-hint" className="text-xs leading-relaxed text-admin-muted">
          {tForm("photoHint")}
        </p>
        <p aria-live="polite" className="text-sm font-semibold empty:hidden">
          {status.kind === "uploading"
            ? tForm("photoUploading")
            : status.kind === "uploaded"
              ? tForm("photoUploaded")
              : null}
        </p>
        {message && (
          <p id="trainer-photo-error" className="text-sm text-destructive">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

function DeleteTrainerDialog({
  trainer,
  open,
  onClose,
  onDeleted,
  returnFocusRef,
}: {
  trainer: AdminTrainer;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const tDelete = useTranslations("Admin.trainers.delete");
  const tAccess = useTranslations("Admin.trainers.access");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const [inUse, setInUse] = useState<string[] | null>(null);
  const [working, setWorking] = useState(false);

  async function confirm() {
    if (working) return;
    setFailure(null);
    setInUse(null);
    setHasAccount(false);
    setWorking(true);
    try {
      await deleteAdminTrainer(trainer.id);
      onDeleted();
    } catch (e) {
      const body =
        e instanceof ApiError ? (e.body as { code?: string; courses?: string[] } | null) : null;
      if (body?.code === "trainer_in_use") setInUse(body.courses ?? []);
      else if (body?.code === "trainer_has_account") setHasAccount(true);
      else setFailure(failureOf(e));
    } finally {
      setWorking(false);
    }
  }

  const close = () => {
    setFailure(null);
    setInUse(null);
    setHasAccount(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent
        closeLabel={tDelete("close")}
        // Opened from a plain button (no DialogTrigger), so return focus to it on close.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{tDelete("title", { name: trainerName(trainer) })}</DialogTitle>
          <DialogDescription>{tDelete("text", { id: trainer.id })}</DialogDescription>
        </DialogHeader>
        {inUse && (
          <div
            role="alert"
            className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
          >
            {tDelete("inUse", { name: trainerName(trainer), codes: inUse.join(", ") })}
          </div>
        )}
        {hasAccount && (
          <div
            role="alert"
            className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
          >
            {tAccess("hasAccount", { name: trainerName(trainer) })}
          </div>
        )}
        {failure && <FailureAlert failure={failure} />}
        <DialogFooter className="mt-2">
          <Button type="button" variant="cancel" onClick={close} disabled={working} autoFocus>
            {tDelete("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void confirm()}
            disabled={working || inUse !== null || hasAccount}
          >
            {working ? tDelete("deleting") : tDelete("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
