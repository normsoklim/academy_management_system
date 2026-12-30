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
import { applyFieldErrors, errorStatus, PasswordField } from "@/features/auth/components/FormParts";
import { changePasswordSchema, type ChangePasswordInput } from "@/features/auth/schema";
import { changePassword } from "@/lib/api/client";

const FIELD_ERROR_KEYS = [
  "passwordRequired",
  "passwordTooShort",
  "passwordTooLong",
  "passwordMismatch",
  "currentPasswordInvalid",
  "invalid",
] as const;
type FieldErrorKey = (typeof FIELD_ERROR_KEYS)[number];

type Failure = "forbidden" | "tooMany" | "generic";

function ChangePasswordForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const t = useTranslations("Admin.changePassword");
  const tErrors = useTranslations("Auth.errors");
  const [failure, setFailure] = useState<Failure | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });

  const fieldError = (name: keyof ChangePasswordInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return tErrors(
      (FIELD_ERROR_KEYS as readonly string[]).includes(key) ? (key as FieldErrorKey) : "invalid",
    );
  };

  async function onSubmit(values: ChangePasswordInput) {
    setFailure(null);
    try {
      await changePassword(values);
      onDone();
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      if (errorStatus(e) === 401) return;
      if (errorStatus(e) === 403) {
        setFailure("forbidden");
        return;
      }
      if (errorStatus(e) === 429) {
        setFailure("tooMany");
        return;
      }
      setFailure("generic");
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="mt-1">
      {failure && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-4 text-sm"
        >
          {failure === "forbidden" ? (
            <p className="font-semibold text-destructive">{t("errors.forbidden")}</p>
          ) : failure === "tooMany" ? (
            <p className="font-semibold text-destructive">{tErrors("tooManyAttempts")}</p>
          ) : (
            <>
              <p className="font-semibold text-destructive">{t("errors.genericTitle")}</p>
              <p className="mt-0.5">{t("errors.genericText")}</p>
            </>
          )}
        </div>
      )}
      <div className="flex flex-col gap-4">
        <PasswordField
          id="change-current-password"
          label={t("current")}
          required
          autoComplete="current-password"
          error={fieldError("currentPassword")}
          inputClassName={controlClass}
          {...register("currentPassword")}
        />
        <PasswordField
          id="change-new-password"
          label={t("new")}
          required
          autoComplete="new-password"
          placeholder={t("newPlaceholder")}
          error={fieldError("newPassword")}
          inputClassName={controlClass}
          {...register("newPassword")}
        />
        <PasswordField
          id="change-confirm-password"
          label={t("confirm")}
          required
          autoComplete="new-password"
          error={fieldError("confirm")}
          inputClassName={controlClass}
          {...register("confirm")}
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

// Staff can change their own password from the admin sidebar. The email stays the one the
// Administrator assigned; staff accounts never sign in with Google.
export function ChangePasswordDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("Admin.changePassword");
  const [done, setDone] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setDone(false);
        onOpenChange(next);
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current?.isConnected) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        }}
      >
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>{t("doneTitle")}</DialogTitle>
              <DialogDescription>{t("doneText")}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-2">
              <Button
                type="button"
                onClick={() => {
                  setDone(false);
                  onOpenChange(false);
                }}
              >
                {t("close")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("description")}</DialogDescription>
            </DialogHeader>
            <ChangePasswordForm onDone={() => setDone(true)} onCancel={() => onOpenChange(false)} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
