"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, type RefObject } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { controlClass } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";

import { uploadReconciliation, type Reconciliation } from "./api";
import { uploadSchema, type UploadInput, type UploadValues } from "./schema";

const ERROR_KEYS = ["fileRequired", "fileTooLarge", "periodInvalid"] as const;

export function UploadDialog({
  open,
  onOpenChange,
  onUploaded,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded: (reconciliation: Reconciliation) => void;
  /** Where focus goes when the dialog closes: the notice after an upload, else the button. */
  returnFocusRef: () => RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("Admin.finance.upload");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef().current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <UploadForm onUploaded={onUploaded} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function UploadForm({
  onUploaded,
  onCancel,
}: {
  onUploaded: (reconciliation: Reconciliation) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Admin.finance.upload");
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UploadInput, unknown, UploadValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { from: "", to: "" },
  });

  const fieldError = (name: keyof UploadInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return t(`errors.${ERROR_KEYS.find((k) => k === key) ?? "generic"}`);
  };

  async function onSubmit(values: UploadValues) {
    setFailure(null);
    try {
      onUploaded((await uploadReconciliation(values)).reconciliation);
    } catch (e) {
      if (errorStatus(e) === 401 || applyFieldErrors(e, setError)) return;
      const body =
        e instanceof ApiError ? (e.body as { code?: string; row?: number } | null) : null;
      setFailure(
        body?.code === "csv_invalid"
          ? t("errors.csvInvalid", { row: body.row ?? 0 })
          : t(errorStatus(e) === 403 ? "errors.forbidden" : "errors.generic"),
      );
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="mt-1">
      {failure && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {failure}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field
            id="reconciliation-file"
            label={t("file")}
            required
            type="file"
            accept=".csv,text/csv"
            error={fieldError("file")}
            inputClassName={controlClass}
            {...register("file")}
          />
        </div>
        <Field
          id="reconciliation-from"
          label={t("from")}
          required
          type="date"
          error={fieldError("from")}
          inputClassName={controlClass}
          {...register("from")}
        />
        <Field
          id="reconciliation-to"
          label={t("to")}
          required
          type="date"
          error={fieldError("to")}
          inputClassName={controlClass}
          {...register("to")}
        />
      </div>
      <DialogFooter className="mt-6">
        <Button type="button" variant="cancel" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t("submitting") : t("submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
