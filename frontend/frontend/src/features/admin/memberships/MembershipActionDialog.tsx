"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";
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
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";

import { cancelMembership, type AdminMembership } from "./api";
import { cancelSchema, type CancelInput } from "./schema";

const ERROR_KEYS = ["reasonRequired", "reasonTooLong"] as const;
type ErrorKey = (typeof ERROR_KEYS)[number];
type Failure = "invalidStatus" | "notFound" | "forbidden" | "generic";

/** Which message a failed membership action gets; null when the sign-in redirect handles it. */
export function failureOf(e: unknown): Failure | null {
  if (errorStatus(e) === 401) return null;
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : "";
  if (code === "invalid_status") return "invalidStatus";
  if (code === "membership_not_found") return "notFound";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

/** Confirms "Cancel at end of paid month" and asks for the reason. */
export function CancelMembershipDialog({
  member,
  onClose,
  onDone,
  triggerRef,
  noticeRef,
}: {
  member: AdminMembership | null;
  onClose: () => void;
  onDone: (member: AdminMembership) => void;
  triggerRef: RefObject<HTMLElement | null>;
  noticeRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("Admin.memberships.dialog");
  const done = useRef(false);
  const busy = useRef(false);

  return (
    <Dialog
      open={member !== null}
      onOpenChange={(open) => {
        // Closing mid-save would look like the change was called off.
        if (!open && !busy.current) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          // Opened without a DialogTrigger, so focus is put back by hand.
          event.preventDefault();
          const target = done.current ? noticeRef.current : triggerRef.current;
          done.current = false;
          target?.focus();
        }}
      >
        {member ? (
          <CancelForm
            member={member}
            busyRef={busy}
            onCancel={onClose}
            onDone={(updated) => {
              done.current = true;
              // Draw the result now, so the message exists before focus moves to it.
              flushSync(() => onDone(updated));
              onClose();
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function CancelForm({
  member,
  busyRef,
  onCancel,
  onDone,
}: {
  member: AdminMembership;
  busyRef: RefObject<boolean>;
  onCancel: () => void;
  onDone: (member: AdminMembership) => void;
}) {
  const t = useTranslations("Admin.memberships.dialog");
  const [failure, setFailure] = useState<Failure | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CancelInput>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });

  const key = errors.reason?.message;
  const reasonError = !key
    ? undefined
    : (ERROR_KEYS as readonly string[]).includes(key)
      ? t(`errors.${key as ErrorKey}`)
      : t("errors.generic");

  async function onSubmit(values: CancelInput) {
    setFailure(null);
    busyRef.current = true;
    try {
      onDone((await cancelMembership(member.id, values)).membership);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailure(failureOf(e));
    } finally {
      busyRef.current = false;
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description", { name: member.name })}</DialogDescription>
      </DialogHeader>
      <form
        noValidate
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="flex flex-col gap-4"
      >
        {failure ? (
          <p
            role="alert"
            className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm font-semibold text-destructive"
          >
            {t(`errors.${failure}`)}
          </p>
        ) : null}
        <FormField label={t("reason")} required hint={t("reasonHint")} error={reasonError}>
          <Textarea rows={3} {...register("reason")} />
        </FormField>
        <DialogFooter className="mt-2">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {t("close")}
          </Button>
          <Button type="submit" variant="cancel" disabled={isSubmitting}>
            {isSubmitting ? t("saving") : t("confirm")}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
