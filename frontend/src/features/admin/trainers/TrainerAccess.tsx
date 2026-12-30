"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import { routing } from "@/i18n/routing";
import { ApiError } from "@/lib/api/client";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";
import { getTrainerAccounts, inviteTrainer, type TrainerAccount } from "./access-api";
import { inviteSchema, type InviteInput } from "./access-schema";

type Account = TrainerAccount & { expired: boolean };

/** Logins of all trainers. Only an Admin asks for them, and only with the trainer portal on. */
export function useTrainerAccounts() {
  const role = useSession().user?.role;
  const enabled = features.trainerPortal && Boolean(role && can(role, "accounts.manage"));
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    getTrainerAccounts().then(
      ({ accounts }) => {
        if (!active) return;
        const now = Date.now();
        setFailed(false);
        setAccounts(
          (accounts ?? []).map((a) => ({
            ...a,
            expired: a.status === "invited" && Date.parse(a.expiresAt!) <= now,
          })),
        );
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch.
        if (active && errorStatus(e) !== 401) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [enabled, attempt]);

  // Old rows stay while reloading, so the button that opened the dialog stays mounted for focus.
  const reload = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return { enabled, accounts, failed, reload };
}

/** Login state of one trainer, with Invite or Send again. */
export function TrainerAccess({
  trainer,
  logins,
}: {
  trainer: { id: string; name: string };
  logins: ReturnType<typeof useTrainerAccounts>;
}) {
  const t = useTranslations("Admin.trainers.access");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { enabled, accounts, failed, reload } = logins;
  if (!enabled) return null;

  if (!accounts) {
    return failed ? (
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <p role="alert" className="font-semibold text-destructive">
          {t("loadError")}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={reload}>
          {t("retry")}
        </Button>
      </div>
    ) : (
      <p role="status" className="text-[13px] text-admin-muted">
        {t("loading")}
      </p>
    );
  }

  const account = accounts.find((a) => a.trainerId === trainer.id);
  const email = account?.email ?? "";
  const invited = account?.status === "invited";
  const state = !account || account.status === "none" ? "none" : account.status;

  return (
    <div
      ref={boxRef}
      tabIndex={-1}
      className="flex flex-wrap items-center justify-between gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
    >
      <p className="min-w-0 text-[13px] leading-relaxed break-words">
        {state === "invited"
          ? t(account!.expired ? "expired" : "invited", {
              email,
              date: formatCourseDate(account!.expiresAt!),
            })
          : state === "active"
            ? t("active", { email })
            : t("none")}
      </p>
      {state !== "active" && (
        <Button
          ref={buttonRef}
          type="button"
          variant="outline"
          size="sm"
          className={ADMIN_BTN_OUTLINE}
          aria-label={t(invited ? "sendAgainLabel" : "inviteLabel", { name: trainer.name })}
          onClick={() => setOpen(true)}
        >
          {t(invited ? "sendAgain" : "invite")}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          closeLabel={t("dialog.close")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // The button is gone when the trainer turned out to have a login already.
            (buttonRef.current ?? boxRef.current)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("dialog.title", { name: trainer.name })}</DialogTitle>
            <DialogDescription>{t("dialog.description")}</DialogDescription>
          </DialogHeader>
          <InviteForm
            trainerId={trainer.id}
            email={email}
            onChanged={reload}
            onClose={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** The same, as its own panel on the edit page. */
export function TrainerAccessPanel({ trainer }: { trainer: { id: string; name: string } }) {
  const t = useTranslations("Admin.trainers.access");
  const logins = useTrainerAccounts();
  if (!logins.enabled) return null;
  return (
    <div className={cn(ADMIN_PANEL, "max-w-4xl p-5 md:p-6")}>
      <h2 className="mb-3 text-[17px] font-extrabold tracking-tight text-admin-ink">
        {t("title")}
      </h2>
      <TrainerAccess trainer={trainer} logins={logins} />
    </div>
  );
}

function InviteForm({
  trainerId,
  email,
  onChanged,
  onClose,
}: {
  trainerId: string;
  email: string;
  onChanged: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("Admin.trainers.access");
  const [failure, setFailure] = useState<"alreadyActive" | "tooMany" | "generic" | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteInput>({
    resolver: zodResolver(inviteSchema),
    mode: "onTouched",
    defaultValues: { email, locale: "en" },
  });
  const emailError = errors.email?.message;

  async function onSubmit(values: InviteInput) {
    setFailure(null);
    try {
      await inviteTrainer(trainerId, values);
      setSentTo(values.email);
      onChanged();
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      const status = errorStatus(e);
      if (status === 401) return;
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : null;
      if (code === "email_taken") {
        setError("email", { message: "emailTaken" }, { shouldFocus: true });
      } else if (code === "already_active") {
        setFailure("alreadyActive");
        onChanged();
      } else {
        setFailure(status === 429 ? "tooMany" : "generic");
      }
    }
  }

  if (sentTo) {
    return (
      <>
        <p role="status" className="text-sm leading-relaxed">
          {t("dialog.sent", { email: sentTo })}
        </p>
        <DialogFooter className="mt-2">
          <Button type="button" onClick={onClose} autoFocus>
            {t("dialog.done")}
          </Button>
        </DialogFooter>
      </>
    );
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
      <div className="flex flex-col gap-4">
        <Field
          id="invite-email"
          label={t("dialog.email")}
          required
          type="email"
          autoComplete="off"
          inputClassName={controlClass}
          error={
            emailError
              ? t(`errors.${emailError === "emailTaken" ? "emailTaken" : "emailInvalid"}`)
              : undefined
          }
          {...register("email")}
        />
        {routing.locales.length > 1 && (
          <div>
            <label htmlFor="invite-locale" className="mb-1.5 block text-[12px] font-bold">
              {t("dialog.language")}
            </label>
            <select id="invite-locale" className={controlClass} {...register("locale")}>
              {routing.locales.map((locale) => (
                <option key={locale} value={locale}>
                  {t(`dialog.${locale}`)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <DialogFooter className="mt-6">
        <Button type="button" variant="cancel" onClick={onClose}>
          {t("dialog.cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting || failure === "alreadyActive"}>
          {isSubmitting ? t("dialog.sending") : t("dialog.send")}
        </Button>
      </DialogFooter>
    </form>
  );
}
