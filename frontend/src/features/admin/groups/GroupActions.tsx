"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ControlField } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";

import { rejectGroup, type AdminGroupRegistration } from "./api";
import { rejectSchema, type RejectInput } from "./schema";

export type Outcome = "rejected" | "invalidStatus" | "forbidden" | "generic";

function failureOf(e: unknown): Outcome {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : null;
  if (code === "invalid_status") return "invalidStatus";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

/**
 * Rejects a request for a quote. Success and state errors are reported to the page, which reloads
 * the record; focus then goes to the page message (`noticeRef`) because the used button may be gone.
 * Other failures stay in the dialog, so a typed reason is not lost.
 */
export function GroupActions({
  group,
  onDone,
  noticeRef,
}: {
  group: AdminGroupRegistration;
  onDone: (outcome: Outcome) => Promise<void>;
  noticeRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("Admin.groups");
  const role = useSession().user?.role;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const focusFailure = useCallback((node: HTMLElement | null) => node?.focus(), []);
  const done = useRef(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RejectInput>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });

  if (!role || !can(role, "groups.manage") || group.status !== "quote_requested") return null;

  async function reject(input: RejectInput) {
    setSaving(true);
    setFailed(false);
    let outcome: Outcome = "rejected";
    try {
      await rejectGroup(group.id, input);
    } catch (e) {
      setSaving(false);
      const status = errorStatus(e);
      if (status === 401 || applyFieldErrors(e, setError)) return;
      if (![403, 404, 409].includes(status)) return setFailed(true);
      outcome = failureOf(e);
    }
    await onDone(outcome);
    done.current = true;
    setSaving(false);
    setOpen(false);
    // The dialog may already be unmounted with its trigger, so focus the message directly too.
    requestAnimationFrame(() => noticeRef.current?.focus());
  }

  const toggle = (next: boolean) => {
    if (saving) return;
    done.current = false;
    setFailed(false);
    reset();
    setOpen(next);
  };
  const keepFocusOnNotice = (event: Event) => {
    if (!done.current || !noticeRef.current) return;
    event.preventDefault();
    noticeRef.current.focus();
  };
  const reasonError = errors.reason?.message;

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger asChild>
        <Button type="button" variant="cancel">
          {t("reject.button")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t("close")} onCloseAutoFocus={keepFocusOnNotice}>
        <DialogHeader>
          <DialogTitle>{t("reject.title")}</DialogTitle>
          <DialogDescription>{t("reject.text")}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void handleSubmit(reject)(e)}>
          {reasonError && (
            <p role="alert" className="mb-3 text-sm font-semibold text-destructive">
              {t("reject.formError")}
            </p>
          )}
          <ControlField
            id="reject-reason"
            label={t("fields.reason")}
            required
            error={
              reasonError &&
              t(`errors.${reasonError === "reasonTooLong" ? "reasonTooLong" : "reasonRequired"}`)
            }
          >
            {(describedBy) => (
              <Textarea
                id="reject-reason"
                aria-required="true"
                aria-invalid={reasonError ? true : undefined}
                aria-describedby={describedBy}
                {...register("reason")}
              />
            )}
          </ControlField>
          {failed && (
            <p
              ref={focusFailure}
              tabIndex={-1}
              role="alert"
              className="mt-3 text-sm font-semibold text-destructive outline-none"
            >
              {t("outcome.generic")}
            </p>
          )}
          <DialogFooter className="mt-5">
            <Button type="button" variant="outline" disabled={saving} onClick={() => toggle(false)}>
              {t("back")}
            </Button>
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving ? t("saving") : t("reject.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
