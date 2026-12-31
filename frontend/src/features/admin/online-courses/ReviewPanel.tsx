"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/admin/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_BTN_PRIMARY, ADMIN_PANEL } from "../components/AdminPage";
import {
  reviewDraft,
  type CourseChange,
  type ListedCourse,
  type StudioCourse,
  type StudioCourseDetail,
} from "./api";

export type Decision = "approve" | "send_back";

const sendBackSchema = z.object({
  comment: z.string().trim().min(1, "commentRequired").max(500, "commentTooLong"),
});

/** One line for each difference, so nothing goes live unseen. */
function Change({ change: c }: { change: CourseChange }) {
  const t = useTranslations("Admin.onlineCourses.review.change");
  switch (c.kind) {
    case "added":
    case "removed":
    case "renamed":
      return t(c.kind, { from: "", ...c });
    case "order":
      return t("order");
    case "free_lesson":
      return c.from === null
        ? t("freeLessonNew", { title: c.title })
        : t("freeLesson", { title: c.title, from: c.from });
    case "question":
      return t(
        (
          {
            added: "questionAdded",
            removed: "questionRemoved",
            changed: "questionChanged",
          } as const
        )[c.change],
        { quiz: c.quiz, text: c.text },
      );
    case "right_answer": {
      const list = (texts: string[]) => texts.map((text) => `“${text}”`).join(", ");
      return (
        <strong className="text-admin-warn-text">
          {t("rightAnswer", { quiz: c.quiz, text: c.text, from: list(c.from), to: list(c.to) })}
        </strong>
      );
    }
    case "file":
      return t(c.change === "added" ? "fileAdded" : "fileRemoved", {
        lesson: c.lesson,
        title: c.title,
      });
    case "captions_missing":
      return t("captionsMissing", {
        title: c.title,
        languages: c.languages.map((l) => t(`language.${l}`)).join(", "),
      });
    case "question_order":
      return t("questionOrder", { quiz: c.quiz });
    case "rule":
      if (c.rule === "approveCertificates")
        return c.to ? (
          t("approvalOn")
        ) : (
          <strong className="text-admin-warn-text">{t("approvalOff")}</strong>
        );
      return t(c.rule, { from: c.from ?? t("noLimit"), to: c.to ?? t("noLimit") });
  }
}

/** Says that learners cannot find the course. Nothing for a published one. */
export function AvailabilityChip({
  availability,
  className,
}: {
  availability: StudioCourse["availability"];
  className?: string;
}) {
  const t = useTranslations("Admin.onlineCourses.availability");
  if (availability === "published") return null;
  return (
    <span
      className={cn(
        "inline-block rounded-full bg-admin-warn-bg px-2.5 py-0.5 text-[12px] font-bold text-admin-warn-text",
        className,
      )}
    >
      {t(availability)}
    </span>
  );
}

/** One change waiting for the Academic Team. */
export function ReviewPanel({
  course,
  onDecide,
}: {
  course: ListedCourse;
  onDecide: (decision: Decision, from: HTMLElement) => void;
}) {
  const t = useTranslations("Admin.onlineCourses.review");
  const titleId = useId();
  const { submitted, availability } = course;
  const offline = availability === "unpublished";
  return (
    <section
      aria-labelledby={titleId}
      className={cn(ADMIN_PANEL, "flex flex-wrap items-center justify-between gap-4 p-5")}
    >
      <div className="min-w-0 flex-1 basis-72 break-words">
        <h2 id={titleId} className="text-lg leading-snug font-bold">
          {t("title", { course: course.title })}
        </h2>
        <AvailabilityChip availability={availability} className="mt-1.5" />
        {submitted ? (
          <>
            <p className="mt-1 text-sm text-admin-muted">
              {t("sentBy", { name: submitted.by, date: formatCourseDate(submitted.at) })}
            </p>
            <p className="mt-2 text-sm whitespace-pre-line">{submitted.note}</p>
          </>
        ) : null}
        {course.changes.length ? (
          <>
            <h3 className="mt-3 text-sm font-bold">{t("changes")}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
              {course.changes.map((change, i) => (
                <li key={i}>
                  <Change change={change} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-3 text-sm font-semibold">{t("noChanges")}</p>
        )}
        <p className="mt-3 text-sm text-admin-muted">
          {t(availability === "published" ? "oldVersion" : `${availability}Note`)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button
          type="button"
          variant="outline"
          className={cn("h-11", ADMIN_BTN_OUTLINE)}
          aria-label={t("sendBackLabel", { course: course.title })}
          onClick={(e) => onDecide("send_back", e.currentTarget)}
        >
          {t("sendBack")}
        </Button>
        <Button
          type="button"
          className={cn("h-11", ADMIN_BTN_PRIMARY)}
          aria-label={t(offline ? "approveOfflineLabel" : "approveLabel", { course: course.title })}
          onClick={(e) => onDecide("approve", e.currentTarget)}
        >
          {t(offline ? "approveOffline" : "approve")}
        </Button>
      </div>
    </section>
  );
}

export function ReviewDialogBody({
  course,
  decision,
  onBusy,
  onCancel,
  onDecided,
  onStale,
  onFailed,
}: {
  course: StudioCourse;
  decision: Decision;
  onBusy: (busy: boolean) => void;
  onCancel: () => void;
  onDecided: (course: StudioCourseDetail) => void;
  /** Someone else decided it first. */
  onStale: () => void;
  /** The answer was lost or refused; the decision may still have been saved. */
  onFailed: () => void;
}) {
  const t = useTranslations("Admin.onlineCourses.dialog");
  const [error, setError] = useState<"forbidden" | "generic">();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(sendBackSchema), defaultValues: { comment: "" } });
  const [approving, setApproving] = useState(false);
  const sendBack = decision === "send_back";
  const words =
    sendBack || course.availability === "published"
      ? decision
      : course.availability === "new"
        ? "approveNew"
        : "approveOffline";
  const saving = isSubmitting || approving;

  async function send(comment?: string) {
    setError(undefined);
    onBusy(true);
    try {
      const answer = await reviewDraft(
        course.code,
        comment === undefined
          ? { version: course.version, decision: "approve" }
          : { version: course.version, decision: "send_back", comment },
      );
      onBusy(false);
      onDecided(answer.course);
    } catch (e) {
      onBusy(false);
      const status = errorStatus(e);
      if (status === 401) return;
      if (status === 409 || status === 404) return onStale();
      setError(status === 403 ? "forbidden" : "generic");
      onFailed();
    }
  }

  async function approve() {
    if (approving) return;
    setApproving(true);
    await send();
    setApproving(false);
  }

  return (
    <form
      noValidate
      // Approve has no fields, so it skips the comment check.
      onSubmit={
        sendBack
          ? handleSubmit(({ comment }) => send(comment))
          : (event) => {
              event.preventDefault();
              void approve();
            }
      }
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle>{t(`${words}.title`)}</DialogTitle>
        <DialogDescription>{t(`${words}.text`, { course: course.title })}</DialogDescription>
      </DialogHeader>
      {sendBack ? (
        <FormField
          label={t("comment")}
          hint={t("commentHint")}
          error={errors.comment?.message ? t(errors.comment.message as "commentRequired") : ""}
          required
        >
          <Textarea maxLength={500} {...register("comment")} />
        </FormField>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 p-3 text-[13px] font-semibold text-destructive"
        >
          {t(error)}
        </p>
      ) : null}
      <DialogFooter>
        <Button
          type="button"
          variant="cancel"
          className="h-11"
          disabled={saving}
          onClick={onCancel}
          autoFocus={!sendBack}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" className="h-11" disabled={saving}>
          {saving ? t("saving") : t(`${words}.confirm`)}
        </Button>
      </DialogFooter>
    </form>
  );
}
