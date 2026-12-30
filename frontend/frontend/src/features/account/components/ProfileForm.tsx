"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRightIcon, CheckCircle2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getProfile, updateProfile, type StudentProfile } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import { applyFieldErrors, errorStatus } from "../../auth/components/FormParts";
import { profileInputSchema, type ProfileInput } from "../schema";
import { AccountError, AccountSkeleton, SignedOutCard } from "./AccountParts";

const FIELD =
  "h-[50px] w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";
const LINK =
  "rounded font-bold text-brand-deep hover:underline focus-visible:ring-3 focus-visible:ring-ring outline-none";
const FIELD_ERROR_KEYS = [
  "nameRequired",
  "nameTooLong",
  "phoneRequired",
  "phoneInvalid",
  "organizationTooLong",
  "positionTooLong",
  "invalid",
] as const;
type FieldErrorKey = (typeof FIELD_ERROR_KEYS)[number];

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; profile: StudentProfile | null };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

// T4.8: student profile edit. Loads GET /api/me/profile, saves with PATCH /api/me/profile.
export function ProfileForm() {
  const t = useTranslations("Account.profile");
  const session = useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (session.status !== "signed-in") return;
    let active = true;
    getProfile().then(
      ({ profile }) => {
        if (active) setState({ status: "ready", profile });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the skeleton until then.
        if (!active || errorStatus(e) === 401) return;
        // 404: a new student with nothing saved yet, so start from a blank profile.
        setState(errorStatus(e) === 404 ? { status: "ready", profile: null } : { status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, session.status]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  if (session.status === "loading") return <AccountSkeleton variant="form" />;
  if (session.status !== "signed-in") return <SignedOutCard />;
  if (state.status === "loading") return <AccountSkeleton variant="form" />;
  if (state.status === "error") {
    return <AccountError title={t("loadErrorTitle")} text={t("loadErrorText")} onRetry={retry} />;
  }
  return (
    <ProfileEditForm
      profile={{
        studentId: "",
        phone: "",
        organization: "",
        position: "",
        ...state.profile,
        name: state.profile?.name || session.user.name,
        email: state.profile?.email || session.user.email,
      }}
      onSaved={(profile) => setState({ status: "ready", profile })}
    />
  );
}

function ProfileEditForm({
  profile,
  onSaved,
}: {
  profile: StudentProfile;
  onSaved: (profile: StudentProfile) => void;
}) {
  const t = useTranslations("Account.profile");
  const tErrors = useTranslations("Account.errors");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileInputSchema),
    mode: "onTouched",
    defaultValues: {
      name: profile.name,
      phone: profile.phone,
      organization: profile.organization,
      position: profile.position,
    },
  });

  const fieldError = (name: keyof ProfileInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return tErrors(
      (FIELD_ERROR_KEYS as readonly string[]).includes(key) ? (key as FieldErrorKey) : "invalid",
    );
  };

  async function onSubmit(values: ProfileInput) {
    setSaved(false);
    setSaveError(false);
    try {
      const { profile: updated } = await updateProfile(values);
      reset({
        name: updated.name,
        phone: updated.phone,
        organization: updated.organization,
        position: updated.position,
      });
      onSaved(updated);
      setSaved(true);
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      if (errorStatus(e) === 401) return;
      setSaveError(true);
    }
  }

  const textField = (
    name: keyof ProfileInput,
    label: string,
    opts: {
      type?: string;
      autoComplete?: string;
      required?: boolean;
      placeholder?: string;
      className?: string;
    },
    reg: UseFormRegisterReturn,
  ) => {
    const error = fieldError(name);
    const id = `profile-${name}`;
    return (
      <div className={cn("min-w-0", opts.className)}>
        <label htmlFor={id} className="mb-2 block text-sm font-semibold">
          {label}
          {opts.required && (
            <span aria-hidden="true" className="text-destructive">
              {" "}
              *
            </span>
          )}
        </label>
        <input
          {...reg}
          id={id}
          type={opts.type ?? "text"}
          autoComplete={opts.autoComplete}
          placeholder={opts.placeholder}
          aria-required={opts.required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={FIELD}
        />
        {error && (
          <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
      <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {t("lead")}
      </p>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
          className="min-w-0 rounded-[24px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-8"
        >
          <h3 className="text-lg font-bold">{t("detailsTitle")}</h3>

          {saveError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-destructive bg-destructive/10 p-4 text-sm"
            >
              <p className="font-semibold text-destructive">{t("saveErrorTitle")}</p>
              <p className="mt-0.5">{t("saveErrorText")}</p>
            </div>
          )}
          {saved && !isDirty && (
            <p
              role="status"
              className="mt-4 flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
            >
              <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t("saved")}
            </p>
          )}

          <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {textField(
              "name",
              t("name"),
              {
                autoComplete: "name",
                required: true,
                placeholder: t("namePlaceholder"),
              },
              register("name"),
            )}
            {textField(
              "phone",
              t("phone"),
              {
                type: "tel",
                autoComplete: "tel",
                required: true,
                placeholder: t("phonePlaceholder"),
              },
              register("phone"),
            )}
            {textField(
              "organization",
              t("organization"),
              { autoComplete: "organization", placeholder: t("organizationPlaceholder") },
              register("organization"),
            )}
            {textField(
              "position",
              t("position"),
              { autoComplete: "organization-title", placeholder: t("positionPlaceholder") },
              register("position"),
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{isDirty ? t("unsaved") : "\u00a0"}</p>
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting || !isDirty}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? t("submitting") : t("submit")}
            </Button>
          </div>
        </form>

        <aside className="flex flex-col gap-5">
          <div className="rounded-[24px] border border-border bg-card p-6">
            <div className="flex items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-deep text-lg font-bold text-white"
              >
                {initials(profile.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{profile.name}</p>
                <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
              </div>
            </div>
            <dl className="mt-6 flex flex-col gap-4 border-t border-border pt-5 text-sm">
              <div>
                <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {t("studentId")}
                </dt>
                <dd className={cn("mt-1", profile.studentId && "font-mono font-bold")}>
                  {profile.studentId || t("studentIdPending")}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {t("email")}
                </dt>
                <dd className="mt-1 break-all font-semibold">{profile.email}</dd>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t("emailHint")}
                </p>
              </div>
            </dl>
          </div>
          <div className="rounded-[24px] border border-border bg-cream p-6">
            <h3 className="text-base font-bold">{t("linkCardTitle")}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("linkCardText")}
            </p>
            <Link
              href="/account/link-enrollment"
              className={cn("mt-4 inline-flex items-center gap-2 text-sm", LINK)}
            >
              {t("linkCardAction")}
              <ArrowUpRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
