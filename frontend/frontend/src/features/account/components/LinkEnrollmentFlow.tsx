"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2Icon, KeyRoundIcon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError, confirmEnrollmentLink, requestEnrollmentLink } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";

import { applyFieldErrors, errorStatus } from "../../auth/components/FormParts";
import { otpSchema, type OtpInput } from "../schema";
import { AccountSkeleton, SignedOutCard } from "./AccountParts";

type Step = "intro" | "code" | "done";
type Failure =
  "otp_invalid" | "otp_expired" | "too_many_attempts" | "too_many_requests" | "generic";

const FIELD =
  "h-[54px] w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-center font-mono text-2xl font-bold tracking-[0.4em] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";

function serverCode(e: unknown) {
  if (!(e instanceof ApiError)) return null;
  return (e.body as { code?: string } | null)?.code ?? null;
}

function LinkAlert({ failure }: { failure: Failure }) {
  const t = useTranslations("Account.link.errors");
  return (
    <div
      role="alert"
      className="mt-5 rounded-xl border border-destructive bg-destructive/10 p-4 text-sm"
    >
      {failure === "generic" ? (
        <>
          <p className="font-semibold text-destructive">{t("genericTitle")}</p>
          <p className="mt-0.5">{t("genericText")}</p>
        </>
      ) : (
        <p className="font-semibold text-destructive">{t(failure)}</p>
      )}
    </div>
  );
}

// T4.9: request a 6-digit email OTP and confirm it to link past guest enrollments (D6).
export function LinkEnrollmentFlow() {
  const t = useTranslations("Account.link");
  const tErrors = useTranslations("Account.link.errors");
  const session = useSession();
  const [step, setStep] = useState<Step>("intro");
  const [sentTo, setSentTo] = useState("");
  const [linked, setLinked] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [resent, setResent] = useState(false);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OtpInput>({
    resolver: zodResolver(otpSchema),
    mode: "onTouched",
    defaultValues: { code: "" },
  });

  useEffect(() => {
    if (step === "done") doneHeading.current?.focus();
  }, [step]);

  if (session.status === "loading") return <AccountSkeleton variant="link" />;
  if (session.status !== "signed-in") return <SignedOutCard />;

  const email = session.user.email;

  async function sendCode(isResend = false) {
    setRequesting(true);
    setFailure(null);
    setResent(false);
    try {
      const result = await requestEnrollmentLink();
      setSentTo(result.sentTo || email);
      setStep("code");
      if (isResend) {
        reset({ code: "" });
        setResent(true);
      }
    } catch (e) {
      if (errorStatus(e) === 401) return;
      if (serverCode(e) === "too_many_requests" || errorStatus(e) === 429) {
        setFailure("too_many_requests");
      } else {
        setFailure("generic");
      }
    } finally {
      setRequesting(false);
    }
  }

  async function onConfirm(values: OtpInput) {
    setFailure(null);
    setResent(false);
    try {
      const result = await confirmEnrollmentLink(values.code);
      setLinked(result.linked);
      setStep("done");
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      if (errorStatus(e) === 401) return;
      const code = serverCode(e);
      if (
        code === "otp_invalid" ||
        code === "otp_expired" ||
        code === "too_many_attempts" ||
        code === "too_many_requests"
      ) {
        setFailure(code);
      } else if (errorStatus(e) === 429) {
        setFailure("too_many_attempts");
      } else {
        setFailure("generic");
      }
    }
  }

  const codeError = errors.code ? tErrors("codeInvalid") : undefined;
  const codeField = register("code");

  return (
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
      <p className="mt-2 max-w-[680px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {t("lead", { email })}
      </p>

      {step === "intro" && (
        <section className="mt-7 max-w-[720px] rounded-[24px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-8">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-2xl bg-cream text-brand-deep"
          >
            <MailIcon className="size-5" />
          </span>
          <h3 className="mt-4 text-xl font-bold">{t("introTitle")}</h3>
          <p className="mt-2 max-w-[560px] text-sm leading-relaxed text-muted-foreground">
            {t("introText", { email })}
          </p>
          {failure && <LinkAlert failure={failure} />}
          <Button
            type="button"
            size="lg"
            className="mt-6 w-full sm:w-auto"
            disabled={requesting}
            onClick={() => void sendCode()}
          >
            <KeyRoundIcon aria-hidden="true" />
            {requesting ? t("sending") : t("send")}
          </Button>
          <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            {t("emailHelp")}{" "}
            <Link
              href="/contact"
              className="rounded font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t("contactUs")}
            </Link>
          </p>
        </section>
      )}

      {step === "code" && (
        <section className="mt-7 max-w-[720px] rounded-[24px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-8">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-2xl bg-cream text-brand-deep"
          >
            <KeyRoundIcon className="size-5" />
          </span>
          <h3 className="mt-4 text-xl font-bold">{t("sentTitle")}</h3>
          <p className="mt-2 max-w-[560px] text-sm leading-relaxed text-muted-foreground">
            {t("sentText", { email: sentTo || email })}
          </p>
          {failure && <LinkAlert failure={failure} />}
          {resent && (
            <p
              role="status"
              className="mt-5 flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
            >
              <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t("resent")}
            </p>
          )}
          <form onSubmit={(e) => void handleSubmit(onConfirm)(e)} noValidate className="mt-5">
            <label htmlFor="link-code" className="mb-2 block text-sm font-semibold">
              {t("code")}
              <span aria-hidden="true" className="text-destructive">
                {" "}
                *
              </span>
            </label>
            <input
              {...codeField}
              onChange={(event) => {
                event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
                if (failure) setFailure(null);
                void codeField.onChange(event);
              }}
              id="link-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              placeholder="000000"
              autoFocus
              aria-required="true"
              aria-invalid={codeError ? true : undefined}
              aria-describedby={codeError ? "link-code-error" : "link-code-hint"}
              className={FIELD}
            />
            {codeError ? (
              <p id="link-code-error" className="mt-1.5 text-sm text-destructive">
                {codeError}
              </p>
            ) : (
              <p
                id="link-code-hint"
                className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
              >
                {t("codeHint")}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              className="mt-5 h-[52px] w-full text-[15px]"
              disabled={isSubmitting}
            >
              {isSubmitting ? t("confirming") : t("confirm")}
            </Button>
          </form>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">{t("resendHint")}</span>
            <button
              type="button"
              disabled={requesting}
              onClick={() => void sendCode(true)}
              className="cursor-pointer rounded font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
            >
              {requesting ? t("resending") : t("resend")}
            </button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            {t("emailHelp")}{" "}
            <Link
              href="/contact"
              className="rounded font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t("contactUs")}
            </Link>
          </p>
        </section>
      )}

      {step === "done" && (
        <section className="mt-7 max-w-[720px] rounded-[24px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.08)] sm:p-8">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-2xl bg-status-open-soft text-status-open"
          >
            <CheckCircle2Icon className="size-5" />
          </span>
          <h3 ref={doneHeading} tabIndex={-1} className="mt-4 text-2xl font-bold outline-none">
            {t("doneTitle")}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {t("doneText", { count: linked })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/account/enrollments">{t("viewEnrollments")}</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/account">{t("backToAccount")}</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
