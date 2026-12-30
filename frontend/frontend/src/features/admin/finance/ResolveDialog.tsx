"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";

import { resolveMismatch, type Mismatch } from "./api";
import { resolveSchema, type ResolveValues } from "./schema";

export function ResolveDialog({
  reconciliationId,
  mismatch,
  onClose,
  onResolved,
  onStale,
  returnFocusRef,
}: {
  reconciliationId: string;
  mismatch: Mismatch | null;
  onClose: () => void;
  onResolved: (mismatch: Mismatch) => void;
  onStale: () => void;
  returnFocusRef: () => HTMLElement | null;
}) {
  const t = useTranslations("Admin.finance.resolve");
  return (
    <Dialog open={mismatch !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef()?.focus();
        }}
      >
        {mismatch && (
          <>
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>
                {t("description", { reference: mismatch.providerReference ?? mismatch.id })}
              </DialogDescription>
            </DialogHeader>
            <ResolveForm
              key={mismatch.id}
              reconciliationId={reconciliationId}
              mismatchId={mismatch.id}
              onCancel={onClose}
              onResolved={onResolved}
              onStale={onStale}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResolveForm({
  reconciliationId,
  mismatchId,
  onCancel,
  onResolved,
  onStale,
}: {
  reconciliationId: string;
  mismatchId: string;
  onCancel: () => void;
  onResolved: (mismatch: Mismatch) => void;
  onStale: () => void;
}) {
  const t = useTranslations("Admin.finance.resolve");
  const [failure, setFailure] = useState<"alreadyResolved" | "forbidden" | "generic" | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResolveValues>({ resolver: zodResolver(resolveSchema), defaultValues: { note: "" } });
  const noteError = errors.note
    ? t(errors.note.message === "noteTooLong" ? "errors.noteTooLong" : "errors.noteRequired")
    : undefined;

  async function onSubmit({ note }: ResolveValues) {
    setFailure(null);
    try {
      onResolved((await resolveMismatch(reconciliationId, mismatchId, note)).mismatch);
    } catch (e) {
      const status = errorStatus(e);
      if (status === 401 || applyFieldErrors(e, setError)) return;
      if (status === 409) onStale();
      setFailure(status === 409 ? "alreadyResolved" : status === 403 ? "forbidden" : "generic");
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="mt-1">
      {failure && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {t(`errors.${failure}`)}
        </p>
      )}
      <label htmlFor="resolve-note" className="mb-1.5 block text-[12px] font-bold text-admin-ink">
        {t("note")}
      </label>
      <Textarea
        id="resolve-note"
        rows={4}
        aria-required="true"
        aria-invalid={noteError ? true : undefined}
        aria-describedby={noteError ? "resolve-note-error" : undefined}
        {...register("note")}
      />
      {noteError && (
        <p id="resolve-note-error" role="alert" className="mt-1.5 text-sm text-destructive">
          {noteError}
        </p>
      )}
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
