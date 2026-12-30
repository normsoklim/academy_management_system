"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";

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
  createAdminEvent,
  deleteAdminEvent,
  getAdminEvent,
  updateAdminEvent,
  type AdminEvent,
} from "@/lib/api/client";

import { noteDeleted } from "../components/deletedNotice";
import { COURSE_CATEGORIES } from "../courses/code";
import {
  eventFieldErrorKeys,
  eventFormSchema,
  eventToForm,
  formToEventRequest,
  type EventFormInput,
} from "./schema";

type Failure = "forbidden" | "notFound" | "generic";
type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "notFound" }
  | { status: "ready"; event: AdminEvent };

const blankForm: EventFormInput = {
  title: "",
  category: "AI",
  type: "",
  venue: "",
  summary: "",
  startsAt: "",
  endsAt: "",
  description: "",
};

function failureOf(e: unknown): Failure | null {
  const status = errorStatus(e);
  if (status === 401) return null; // apiFetch is already redirecting to login
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  return "generic";
}

function FailureAlert({ failure }: { failure: Failure }) {
  const tErrors = useTranslations("Admin.events.form.errors");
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

// T5.8a: create (no id) or edit an event. Admins and Coordinators manage events; the API makes
// the slug on create and never changes it. `saved="created"` comes from the create redirect.
export function EventEditor({ id, saved }: { id?: string; saved?: string }) {
  const tEvents = useTranslations("Admin.events");
  const tEditor = useTranslations("Admin.events.editor");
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
    getAdminEvent(id).then(
      ({ event }) => {
        if (active) setState({ status: "ready", event });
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

  const event = state?.status === "ready" ? state.event : undefined;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <NextLink
          href="/admin/events"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {tEditor("back")}
        </NextLink>
        <div className="mt-3">
          <AdminPageHeader
            title={event?.title ?? (id ? tNav("events") : tEditor("newTitle"))}
            subtitle={event ? tEditor("editLead") : id ? undefined : tEditor("newLead")}
          />
        </div>
      </div>

      {notice && event && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEditor(`saved.${notice}`)}
        </p>
      )}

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
                {state.status === "notFound" ? tEditor("notFoundTitle") : tEvents("loadErrorTitle")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {state.status === "notFound"
                  ? tEvents("form.errors.notFound")
                  : tEvents("loadErrorText")}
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
                {tEvents("retry")}
              </Button>
            )}
            <Button asChild variant="outline">
              <NextLink href="/admin/events">{tEditor("back")}</NextLink>
            </Button>
          </div>
        </div>
      ) : (
        <EventForm
          key={event?.id ?? "new"}
          event={event}
          onCreated={(created) =>
            router.replace(`/admin/events/${encodeURIComponent(created.id)}?saved=created`)
          }
          onUpdated={(updated) => {
            setState({ status: "ready", event: updated });
            setNotice("updated");
            requestAnimationFrame(() => noticeRef.current?.focus());
          }}
          onDeleted={({ id, title }) => {
            noteDeleted("events", { id, name: title });
            router.push("/admin/events");
          }}
        />
      )}
    </section>
  );
}

function EventForm({
  event,
  onCreated,
  onUpdated,
  onDeleted,
}: {
  event?: AdminEvent;
  onCreated: (event: AdminEvent) => void;
  onUpdated: (event: AdminEvent) => void;
  onDeleted: (event: AdminEvent) => void;
}) {
  const tForm = useTranslations("Admin.events.form");
  const tErrors = useTranslations("Admin.events.form.errors");
  const tEditor = useTranslations("Admin.events.editor");
  const tDelete = useTranslations("Admin.events.delete");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EventFormInput>({
    resolver: zodResolver(eventFormSchema),
    mode: "onTouched",
    defaultValues: event ? eventToForm(event) : blankForm,
  });

  const fieldError = (field: keyof EventFormInput) => {
    const key = errors[field]?.message;
    if (!key) return undefined;
    return tErrors(
      (eventFieldErrorKeys as readonly string[]).includes(key)
        ? (key as (typeof eventFieldErrorKeys)[number])
        : "invalid",
    );
  };

  async function onSubmit(values: EventFormInput) {
    setFailure(null);
    const input = formToEventRequest(values);
    try {
      if (event) {
        const { event: updated } = await updateAdminEvent(event.id, input);
        reset(eventToForm(updated));
        onUpdated(updated);
      } else {
        const { event: created } = await createAdminEvent(input);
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

      <FormSection title={tForm("sections.details")}>
        <div className="md:col-span-2">
          <p className="text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
            {tEditor("slugLabel")}
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold">
            {event?.slug ?? (
              <span className="font-sans text-base font-semibold text-admin-muted">
                {tEditor("slugPending")}
              </span>
            )}
          </p>
          {event && <p className="mt-1 text-xs text-admin-muted">{tEditor("slugNote")}</p>}
        </div>
        <div className="md:col-span-2">
          <Field
            inputClassName={controlClass}
            id="event-title"
            label={tForm("title")}
            required
            autoComplete="off"
            placeholder={tForm("titlePlaceholder")}
            error={fieldError("title")}
            {...register("title")}
          />
        </div>
        <ControlField
          id="event-category"
          label={tForm("category")}
          required
          error={fieldError("category")}
        >
          {(describedBy) => (
            <select
              id="event-category"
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
          id="event-type"
          label={tForm("type")}
          required
          placeholder={tForm("typePlaceholder")}
          error={fieldError("type")}
          {...register("type")}
        />
        <div className="md:col-span-2">
          <Field
            inputClassName={controlClass}
            id="event-venue"
            label={tForm("venue")}
            required
            placeholder={tForm("venuePlaceholder")}
            error={fieldError("venue")}
            {...register("venue")}
          />
        </div>
        <TextArea
          id="event-summary"
          label={tForm("summary")}
          hint={tForm("summaryHint")}
          rows={3}
          error={fieldError("summary")}
          field={register("summary")}
        />
      </FormSection>

      <FormSection title={tForm("sections.schedule")} note={tForm("timeNote")}>
        <Field
          inputClassName={controlClass}
          id="event-startsAt"
          label={tForm("startsAt")}
          required
          type="datetime-local"
          error={fieldError("startsAt")}
          {...register("startsAt")}
        />
        <Field
          inputClassName={controlClass}
          id="event-endsAt"
          label={tForm("endsAt")}
          required
          type="datetime-local"
          error={fieldError("endsAt")}
          {...register("endsAt")}
        />
      </FormSection>

      <FormSection title={tForm("sections.description")}>
        <TextArea
          id="event-description"
          label={tForm("description")}
          hint={tForm("descriptionHint")}
          rows={10}
          error={fieldError("description")}
          field={register("description")}
        />
      </FormSection>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {event ? (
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
            <NextLink href="/admin/events">{tForm("cancel")}</NextLink>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? tForm("submitting")
              : event
                ? tForm("submitUpdate")
                : tForm("submitCreate")}
          </Button>
        </div>
      </div>

      {event && (
        <DeleteEventDialog
          event={event}
          open={deleting}
          onClose={() => setDeleting(false)}
          returnFocusRef={deleteButtonRef}
          onDeleted={() => onDeleted(event)}
        />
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
      <p aria-hidden="true" className="text-[17px] font-extrabold tracking-tight text-admin-ink">
        {title}
      </p>
      {note && <p className="mt-1 text-sm text-admin-muted">{note}</p>}
      <div className="mt-5 grid gap-5 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function TextArea({
  id,
  label,
  hint,
  rows,
  error,
  field,
}: {
  id: string;
  label: string;
  hint?: string;
  rows: number;
  error?: string;
  field: UseFormRegisterReturn;
}) {
  return (
    <ControlField
      id={id}
      label={label}
      required
      hint={hint}
      error={error}
      className="md:col-span-2"
    >
      {(describedBy) => (
        <textarea
          id={id}
          rows={rows}
          aria-required={true}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={`${controlClass} h-auto py-3`}
          {...field}
        />
      )}
    </ControlField>
  );
}

function DeleteEventDialog({
  event,
  open,
  onClose,
  onDeleted,
  returnFocusRef,
}: {
  event: AdminEvent;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const tDelete = useTranslations("Admin.events.delete");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [working, setWorking] = useState(false);

  async function confirm() {
    if (working) return;
    setFailure(null);
    setWorking(true);
    try {
      await deleteAdminEvent(event.id);
      onDeleted();
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setWorking(false);
    }
  }

  const close = () => {
    setFailure(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent
        closeLabel={tDelete("close")}
        // Opened from a plain button (no DialogTrigger), so return focus to it on close.
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{tDelete("title", { title: event.title })}</DialogTitle>
          <DialogDescription>{tDelete("text")}</DialogDescription>
        </DialogHeader>
        {failure && <FailureAlert failure={failure} />}
        <DialogFooter className="mt-2">
          <Button type="button" variant="cancel" onClick={close} disabled={working} autoFocus>
            {tDelete("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void confirm()}
            disabled={working}
          >
            {working ? tDelete("deleting") : tDelete("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
