"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/admin/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import { ControlField } from "../courses/CourseParts";
import { ActionDialog, type DialogBase } from "./ActionDialog";
import { setBatchStatus, type AdminBatch } from "./api";
import { ALERT, LINK, PANEL, useFailureText, type Notice } from "./parts";

export function StatusActions({
  batch,
  noticeRef,
  onDone,
  onSaved,
}: {
  batch: AdminBatch;
  noticeRef: DialogBase["noticeRef"];
  onDone: (notice: Notice) => void;
  onSaved: (notice: Notice) => void;
}) {
  const t = useTranslations("Admin.batches.status");
  const failureText = useFailureText();
  const [dialog, setDialog] = useState<"completed" | "cancelled" | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { status } = batch;

  if (status === "draft") {
    return (
      <p className={cn(PANEL, "text-sm")}>
        {t("draft")}{" "}
        <NextLink href={`/admin/courses/${encodeURIComponent(batch.id)}`} className={LINK}>
          {t("draftLink")}
        </NextLink>
      </p>
    );
  }
  if (status === "completed" || status === "cancelled") return null;

  // An archived course can still be completed or cancelled, but not opened or closed.
  const archived = batch.courseStatus === "archived";
  const next = archived
    ? null
    : status === "closed"
      ? "open"
      : status === "running"
        ? null
        : "closed";

  async function change(to: "open" | "closed") {
    setSaving(true);
    setFailure(null);
    try {
      await setBatchStatus(batch.id, { status: to });
      onSaved({ message: t(to === "open" ? "reopened" : "closed") });
    } catch (e) {
      setFailure(failureText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2.5">
        {next ? (
          <Button type="button" disabled={saving} onClick={() => void change(next)}>
            {t(next === "open" ? "reopen" : "close")}
          </Button>
        ) : null}
        {status === "running" ? (
          <Button
            type="button"
            variant="outline"
            className={ADMIN_BTN_OUTLINE}
            onClick={() => setDialog("completed")}
          >
            {t("complete")}
          </Button>
        ) : null}
        <Button type="button" variant="cancel" onClick={() => setDialog("cancelled")}>
          {t("cancel")}
        </Button>
      </div>
      {failure ? (
        <p role="alert" className={ALERT}>
          {failure}
        </p>
      ) : null}
      {dialog === "completed" ? (
        <ActionDialog
          title={t("completeTitle")}
          description={t("completeText", { code: batch.code })}
          confirmLabel={t("complete")}
          noticeRef={noticeRef}
          onClose={() => setDialog(null)}
          onDone={onDone}
          onConfirm={async () => {
            await setBatchStatus(batch.id, { status: "completed" });
            return { message: t("completed") };
          }}
        />
      ) : null}
      {dialog === "cancelled" ? (
        <CancelBatch
          batch={batch}
          noticeRef={noticeRef}
          onClose={() => setDialog(null)}
          onDone={onDone}
        />
      ) : null}
    </div>
  );
}

function CancelBatch({ batch, ...dialog }: DialogBase & { batch: AdminBatch }) {
  const t = useTranslations("Admin.batches.status");
  const tErrors = useTranslations("Admin.batches.errors");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<"reasonRequired" | "reasonTooLong" | null>(null);

  return (
    <ActionDialog
      {...dialog}
      danger
      title={t("cancelTitle", { code: batch.code })}
      description={t("cancelText")}
      confirmLabel={t("cancelConfirm")}
      onConfirm={async () => {
        const text = reason.trim();
        const problem = !text ? "reasonRequired" : text.length > 500 ? "reasonTooLong" : null;
        setError(problem);
        if (problem) return null;
        await setBatchStatus(batch.id, { status: "cancelled", reason: text });
        return { message: t("cancelled") };
      }}
    >
      <ControlField
        id="cancel-reason"
        label={t("reason")}
        required
        error={error ? tErrors(error) : undefined}
      >
        {(describedBy) => (
          <Textarea
            id="cancel-reason"
            rows={3}
            value={reason}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </ControlField>
    </ActionDialog>
  );
}
