"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { ALERT, useFailureText, type Notice } from "./parts";

export type DialogBase = {
  onClose: () => void;
  /** Shows the result and reloads what the change affects. */
  onDone: (notice: Notice) => void;
  noticeRef: RefObject<HTMLElement | null>;
};

/** A dialog that saves something. Mount it to open it. */
export function ActionDialog({
  title,
  description,
  confirmLabel,
  danger = false,
  disabled = false,
  onConfirm,
  onError,
  onClose,
  onDone,
  noticeRef,
  children,
}: DialogBase & {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  disabled?: boolean;
  /** Resolves to the result to show, or null when the fields still need fixing. */
  onConfirm: () => Promise<Notice | null>;
  /** Returns true when the error was put on the fields. */
  onError?: (e: unknown) => boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("Admin.batches");
  const failureText = useFailureText();
  // Opened without a DialogTrigger, so focus is put back by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const done = useRef(false);

  async function confirm() {
    setSaving(true);
    setFailure(null);
    try {
      const notice = await onConfirm();
      if (!notice) return setFailure(t("errors.check"));
      done.current = true;
      // Draw the result now, so the message exists before focus moves to it.
      flushSync(() => onDone(notice));
      onClose();
    } catch (e) {
      setFailure(onError?.(e) ? t("errors.check") : failureText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        // Closing mid-save would look like the change was called off.
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("dialog.close")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (done.current || !opener?.isConnected ? noticeRef.current : opener)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!saving) void confirm();
          }}
        >
          {failure ? (
            <p role="alert" className={ALERT}>
              {failure}
            </p>
          ) : null}
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              {t("dialog.back")}
            </Button>
            <Button
              type="submit"
              variant={danger ? "cancel" : "default"}
              disabled={saving || disabled}
            >
              {saving ? t("saving") : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
