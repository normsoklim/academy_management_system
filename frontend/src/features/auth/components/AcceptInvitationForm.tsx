"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api/client";

import { resetPasswordSchema, type ResetPasswordInput } from "../schema";
import { AuthHeading, AuthNotice } from "./AuthShell";
import { Alert, applyFieldErrors, errorStatus, PasswordField, SubmitButton } from "./FormParts";

export function AcceptInvitationForm() {
  const t = useTranslations("Auth");
  const token = useSearchParams().get("token");
  // "form", "done", or the status of the last failed send.
  const [status, setStatus] = useState<"form" | "done" | number>("form");
  const { register, handleSubmit, setError, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { password: "", confirm: "" },
  });
  const fieldError = (field: keyof ResetPasswordInput) => {
    const key = formState.errors[field]?.message;
    return key ? t(`errors.${key as "passwordTooShort"}`) : undefined;
  };

  async function onSubmit({ password }: ResetPasswordInput) {
    setStatus("form");
    try {
      await apiFetch<null>("/auth/accept-invitation", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setStatus("done");
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setStatus(errorStatus(e));
    }
  }

  // A 400 without field errors is token_invalid.
  if (!token || status === 400) {
    return (
      <AuthNotice title={t("acceptInvitation.invalidTitle")}>
        <p className="text-muted-foreground">{t("acceptInvitation.invalidText")}</p>
      </AuthNotice>
    );
  }
  if (status === "done") {
    return (
      <AuthNotice title={t("acceptInvitation.doneTitle")}>
        <p className="text-muted-foreground">{t("acceptInvitation.doneText")}</p>
        <Link
          href="/login"
          className="inline-block rounded font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t("acceptInvitation.loginLink")}
        </Link>
      </AuthNotice>
    );
  }
  return (
    <>
      <AuthHeading title={t("acceptInvitation.title")} lead={t("acceptInvitation.lead")} />
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className="mt-8 flex flex-col gap-[18px]"
      >
        {status === 409 ? (
          <Alert>{t("acceptInvitation.emailTaken")}</Alert>
        ) : status === 429 ? (
          <Alert>{t("errors.tooManyAttempts")}</Alert>
        ) : status !== "form" ? (
          <Alert title={t("errors.genericTitle")}>{t("errors.genericText")}</Alert>
        ) : null}
        <PasswordField
          id="password"
          label={t("fields.newPassword")}
          autoComplete="new-password"
          placeholder={t("fields.newPasswordPlaceholder")}
          error={fieldError("password")}
          {...register("password")}
        />
        <PasswordField
          id="confirm"
          label={t("fields.confirmPassword")}
          autoComplete="new-password"
          error={fieldError("confirm")}
          {...register("confirm")}
        />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("acceptInvitation.submit")}
          busyLabel={t("acceptInvitation.submitting")}
        />
      </form>
    </>
  );
}
