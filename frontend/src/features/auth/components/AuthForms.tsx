"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, type FieldErrors, type FieldValues } from "react-hook-form";

import { noteMembership } from "@/features/membership/useMembership";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { Link } from "@/i18n/navigation";
import {
  forgotPassword,
  login,
  registerAccount,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "@/lib/api/client";
import { features } from "@/lib/features";

import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  safeNext,
  type EmailInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "../schema";
import { AuthHeading, AuthNotice } from "./AuthShell";
import {
  Alert,
  applyFieldErrors,
  errorStatus,
  Field,
  PasswordField,
  SubmitButton,
} from "./FormParts";

const LINK =
  "rounded font-bold text-brand-deep hover:underline focus-visible:ring-3 focus-visible:ring-ring outline-none";
const FORM_BODY = "flex flex-col gap-[18px]";
const FORM = `mt-8 ${FORM_BODY}`;
const CHECK = "flex gap-2.5 text-sm leading-normal text-muted-foreground";
const CHECKBOX = "mt-px size-[18px] flex-none accent-primary";

type ErrorKey = "emailInvalid";

/** Translated field error, or undefined. Schema messages are keys under Auth.errors. */
function useFieldError<T extends FieldValues>(errors: FieldErrors<T>) {
  const t = useTranslations("Auth.errors");
  return (f: keyof T & string) => {
    const key = errors[f]?.message;
    return typeof key === "string" ? t(key as ErrorKey) : undefined;
  };
}

/**
 * Full-page link to the backend's Google sign-in, which redirects back to `next` (or home) when
 * it succeeds and to /login?error=google when it fails or is cancelled. Not mocked: MSW does not
 * see page navigations, so this 404s until the backend has the route.
 */
function GoogleSignIn({ next }: { next?: string | null }) {
  const t = useTranslations("Auth.google");
  const locale = useLocale();
  const query = new URLSearchParams({ locale, ...(next && { next }) });
  return (
    <>
      <a
        href={`/api/v1/auth/google?${query}`}
        className="mt-8 flex h-[52px] items-center justify-center gap-3 rounded-full border border-border bg-card text-[15px] font-bold transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <GoogleIcon />
        {t("button")}
      </a>
      <p className="mt-6 flex items-center gap-3 text-[13px] text-muted-foreground">
        <span aria-hidden className="h-px flex-1 bg-border" />
        {t("or")}
        <span aria-hidden className="h-px flex-1 bg-border" />
      </p>
    </>
  );
}

// Google's "G" mark in its brand colours, as its sign-in button guidelines ask.
function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function GenericError() {
  const t = useTranslations("Auth.errors");
  return <Alert title={t("genericTitle")}>{t("genericText")}</Alert>;
}

/** Register and "email me a link" forms: rate limited, or anything else. */
function SendError({ status }: { status: number }) {
  const t = useTranslations("Auth.errors");
  return status === 429 ? <Alert>{t("tooManyAttempts")}</Alert> : <GenericError />;
}

export function LoginForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const staffLogin = next?.startsWith("/admin") ?? false;
  const googleFailed = params.get("error") === "google";
  const [failure, setFailure] = useState<number | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "", remember: false },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit(values: LoginInput) {
    setFailure(null);
    try {
      const { user } = await login(values);
      // So the page that opens next starts with the right look.
      if (features.membership && !staffLogin) await noteMembership();
      // A Super Admin goes straight to the admin dashboard.
      const destination = user.role === "superadmin" ? `/${locale}/admin` : (next ?? `/${locale}`);
      // Full load so the header and server pages see the new session cookie.
      window.location.assign(destination);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailure(errorStatus(e));
    }
  }

  return (
    <>
      <AuthHeading
        title={t("login.title")}
        lead={staffLogin ? t("login.staffLead") : t("login.lead")}
      />
      {googleFailed && failure === null && (
        <div className="mt-6">
          <Alert>{t("google.failed")}</Alert>
        </div>
      )}
      {!staffLogin && <GoogleSignIn next={next} />}
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className={`mt-6 ${FORM_BODY}`}
      >
        {failure === 401 && <Alert>{t("errors.invalidCredentials")}</Alert>}
        {failure === 403 && (
          <Alert>
            {t.rich("errors.notVerified", {
              link: (c) => (
                <Link href="/verify-email" className={LINK}>
                  {c}
                </Link>
              ),
            })}
          </Alert>
        )}
        {failure === 429 && <Alert>{t("errors.tooManyAttempts")}</Alert>}
        {failure !== null && ![401, 403, 429].includes(failure) && <GenericError />}
        <Field
          id="email"
          label={t("fields.email")}
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <PasswordField
          id="password"
          label={t("fields.password")}
          autoComplete="current-password"
          placeholder={t("fields.passwordPlaceholder")}
          error={fe("password")}
          labelEnd={
            <Link href="/forgot-password" className={`text-[13px] ${LINK}`}>
              {t("login.forgot")}
            </Link>
          }
          {...register("password")}
        />
        <label className={CHECK}>
          <input type="checkbox" className={CHECKBOX} {...register("remember")} />
          {t("login.remember")}
        </label>
        <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
          {t("login.sessionNote")}
        </p>
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("login.submit")}
          busyLabel={t("login.submitting")}
        />
      </form>
      {!staffLogin && (
        <p className="mt-[22px] text-center text-sm text-muted-foreground">
          {t("login.switchText")}{" "}
          <Link href="/register" className={LINK}>
            {t("login.switchLink")}
          </Link>
        </p>
      )}
    </>
  );
}

export function RegisterForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [failure, setFailure] = useState<number | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", password: "", confirm: "", linkGuestEnrollments: false },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ name, email, password, linkGuestEnrollments }: RegisterInput) {
    setFailure(null);
    try {
      // The API answers the same for new and existing emails (no account enumeration).
      await registerAccount({ name, email, password, linkGuestEnrollments, locale });
      setSentTo(email);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailure(errorStatus(e));
    }
  }

  if (sentTo) {
    return (
      <AuthNotice title={t("register.doneTitle")}>
        <p className="text-muted-foreground">{t("register.doneText", { email: sentTo })}</p>
      </AuthNotice>
    );
  }

  return (
    <>
      <AuthHeading title={t("register.title")} lead={t("register.lead")} />
      <GoogleSignIn />
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className={`mt-6 ${FORM_BODY}`}
      >
        {failure !== null && <SendError status={failure} />}
        <Field
          id="name"
          label={t("fields.name")}
          required
          autoComplete="name"
          placeholder={t("fields.namePlaceholder")}
          error={fe("name")}
          {...register("name")}
        />
        <Field
          id="email"
          label={t("fields.email")}
          required
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <PasswordField
          id="password"
          label={t("fields.password")}
          required
          autoComplete="new-password"
          placeholder={t("fields.newPasswordPlaceholder")}
          error={fe("password")}
          {...register("password")}
        />
        <PasswordField
          id="confirm"
          label={t("fields.confirmPassword")}
          required
          autoComplete="new-password"
          error={fe("confirm")}
          {...register("confirm")}
        />
        <label className={CHECK}>
          <input type="checkbox" className={CHECKBOX} {...register("linkGuestEnrollments")} />
          {t("register.linkGuest")}
        </label>
        <AgreementLine kind="account" />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("register.submit")}
          busyLabel={t("register.submitting")}
        />
      </form>
      <p className="mt-[18px] text-center text-sm text-muted-foreground">
        {t("register.switchText")}{" "}
        <Link href="/login" className={LINK}>
          {t("register.switchLink")}
        </Link>
      </p>
    </>
  );
}

/** One email field that asks for a link. Always shows the same "sent" text (no enumeration). */
function EmailLinkForm({
  ns,
  send,
  title,
  lead,
}: {
  ns: "forgot" | "verify";
  send: (email: string, locale: string) => Promise<unknown>;
  title: string;
  lead: string;
}) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [failure, setFailure] = useState<number | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<EmailInput>({
    resolver: zodResolver(emailSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ email }: EmailInput) {
    setFailure(null);
    try {
      await send(email, locale);
      setSentTo(email);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailure(errorStatus(e));
    }
  }

  if (sentTo) {
    return (
      <AuthNotice title={t(`${ns}.sentTitle`)}>
        <p className="text-muted-foreground">{t(`${ns}.sentText`, { email: sentTo })}</p>
        <Link href="/login" className={`inline-block text-sm ${LINK}`}>
          {t("forgot.back")}
        </Link>
      </AuthNotice>
    );
  }

  return (
    <>
      <AuthHeading title={title} lead={lead} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        {failure !== null && <SendError status={failure} />}
        <Field
          id="email"
          label={t("fields.email")}
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t(`${ns}.submit`)}
          busyLabel={t(`${ns}.submitting`)}
        />
      </form>
      <p className="mt-[22px] text-center text-sm">
        <Link href="/login" className={LINK}>
          {t("forgot.back")}
        </Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("Auth.forgot");
  return <EmailLinkForm ns="forgot" send={forgotPassword} title={t("title")} lead={t("lead")} />;
}

export function VerifyEmail() {
  const t = useTranslations("Auth.verify");
  const tErrors = useTranslations("Auth.errors");
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<"checking" | "verified" | "invalid" | "error">("checking");
  const started = useRef(false);

  function check(link: string) {
    verifyEmail(link).then(
      () => setStatus("verified"),
      (e: unknown) => setStatus(errorStatus(e) === 400 ? "invalid" : "error"),
    );
  }

  useEffect(() => {
    // Tokens work once: the ref stops React's dev double effect from spending it twice.
    if (!token || started.current) return;
    started.current = true;
    check(token);
  }, [token]);

  if (token && status === "checking") {
    return (
      <p role="status" className="text-muted-foreground">
        {t("checking")}
      </p>
    );
  }
  if (status === "verified") {
    return (
      <AuthNotice title={t("doneTitle")}>
        <p className="text-muted-foreground">{t("doneText")}</p>
        <Link href="/login" className={`inline-block ${LINK}`}>
          {t("loginLink")}
        </Link>
      </AuthNotice>
    );
  }
  // The check itself failed, so the link may still work.
  if (token && status === "error") {
    return (
      <AuthNotice title={t("errorTitle")}>
        <p className="text-muted-foreground">{tErrors("genericText")}</p>
        <button
          type="button"
          onClick={() => {
            setStatus("checking");
            check(token);
          }}
          className={`cursor-pointer ${LINK}`}
        >
          {t("retry")}
        </button>
      </AuthNotice>
    );
  }
  // No token (came from the login page) or a bad one: offer a new link.
  return (
    <EmailLinkForm
      ns="verify"
      send={resendVerification}
      title={token ? t("failedTitle") : t("resendTitle")}
      lead={token ? t("failedText") : t("resendLead")}
    />
  );
}

export function ResetPasswordForm() {
  const t = useTranslations("Auth");
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<"form" | "done" | "invalid" | "error">("form");
  const { register, handleSubmit, setError, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { password: "", confirm: "" },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ password }: ResetPasswordInput) {
    setStatus("form");
    try {
      await resetPassword(token!, password);
      setStatus("done");
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      setStatus(errorStatus(e) === 400 ? "invalid" : "error");
    }
  }

  if (!token || status === "invalid") {
    return (
      <AuthNotice title={t("reset.invalidTitle")}>
        <p className="text-muted-foreground">{t("reset.invalidText")}</p>
        <Link href="/forgot-password" className={`inline-block ${LINK}`}>
          {t("reset.newLink")}
        </Link>
      </AuthNotice>
    );
  }
  if (status === "done") {
    return (
      <AuthNotice title={t("reset.doneTitle")}>
        <p className="text-muted-foreground">{t("reset.doneText")}</p>
        <Link href="/login" className={`inline-block ${LINK}`}>
          {t("reset.loginLink")}
        </Link>
      </AuthNotice>
    );
  }
  return (
    <>
      <AuthHeading title={t("reset.title")} lead={t("reset.lead")} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        {status === "error" && <GenericError />}
        <PasswordField
          id="password"
          label={t("fields.newPassword")}
          autoComplete="new-password"
          placeholder={t("fields.newPasswordPlaceholder")}
          error={fe("password")}
          {...register("password")}
        />
        <PasswordField
          id="confirm"
          label={t("fields.confirmPassword")}
          autoComplete="new-password"
          error={fe("confirm")}
          {...register("confirm")}
        />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("reset.submit")}
          busyLabel={t("reset.submitting")}
        />
      </form>
    </>
  );
}
