"use client";

import { AlertTriangleIcon, LogInIcon, RefreshCwIcon, ShieldIcon } from "lucide-react";
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";

// Loading, error and signed-out states shared by the account pages (CLAUDE.md).

export function AccountSkeleton({ variant = "form" }: { variant?: "form" | "list" | "link" }) {
  const t = useTranslations("Account");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="mt-3 h-4 w-full max-w-lg rounded bg-muted" />
      {variant === "list" ? (
        <div className="mt-7 flex flex-col gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[24px] border border-border bg-card p-6">
              <div className="flex items-start gap-4">
                <div className="size-12 shrink-0 rounded-2xl bg-muted" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-32 rounded bg-muted" />
                  <div className="h-5 w-3/4 rounded bg-muted" />
                  <div className="h-3 w-28 rounded bg-muted" />
                </div>
              </div>
              <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                {[0, 1, 2, 3].map((j) => (
                  <div key={j} className="h-10 rounded-lg bg-muted/70" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : variant === "link" ? (
        <div className="mt-7 max-w-[720px] rounded-[24px] border border-border bg-card p-6 sm:p-8">
          <div className="size-12 rounded-2xl bg-muted" />
          <div className="mt-4 h-6 w-56 rounded bg-muted" />
          <div className="mt-3 h-4 w-full rounded bg-muted" />
          <div className="mt-2 h-4 w-2/3 rounded bg-muted" />
          <div className="mt-6 h-12 w-44 rounded-full bg-muted" />
        </div>
      ) : (
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="rounded-[24px] border border-border bg-card p-6 sm:p-8">
            <div className="h-5 w-32 rounded bg-muted" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={i > 1 ? "sm:col-span-2" : undefined}>
                  <div className="h-4 w-24 rounded bg-muted" />
                  <div className="mt-2 h-[50px] rounded-xl bg-muted/70" />
                </div>
              ))}
            </div>
            <div className="mt-6 h-12 w-full rounded-full bg-muted sm:w-40" />
          </div>
          <div className="space-y-5">
            <div className="h-56 rounded-[24px] border border-border bg-card" />
            <div className="h-36 rounded-[24px] border border-border bg-cream" />
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountError({
  title,
  text,
  onRetry,
}: {
  title: string;
  text: string;
  onRetry: () => void;
}) {
  const t = useTranslations("Account");
  return (
    <div
      role="alert"
      className="max-w-[640px] rounded-[24px] border border-border bg-card p-6 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8"
    >
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive"
      >
        <AlertTriangleIcon className="size-5" />
      </span>
      <h2 className="mt-4 text-xl font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
      <Button variant="secondary" size="lg" className="mt-5" onClick={onRetry}>
        <RefreshCwIcon aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}

export function SignedOutCard() {
  const t = useTranslations("Account");
  const pathname = usePathname();
  const locale = useLocale();
  const next = encodeURIComponent(`/${locale}${pathname}`);

  return (
    <div className="max-w-[640px] rounded-[24px] border border-border bg-card p-6 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8">
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-cream text-brand-deep"
      >
        <LogInIcon className="size-5" />
      </span>
      <h2 className="mt-4 text-xl font-bold">{t("signedOutTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("signedOutText")}</p>
      <Button asChild size="lg" className="mt-5">
        <Link href={`/login?next=${next}`}>{t("login")}</Link>
      </Button>
    </div>
  );
}

/** Student-only pages, opened with a Coordinator or Admin account (PLAN.md permissions table). */
export function StaffAccountCard() {
  const t = useTranslations("Account");
  const tNav = useTranslations("Nav");
  return (
    <div className="max-w-[640px] rounded-[24px] border border-border bg-card p-6 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8">
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-cream text-brand-deep"
      >
        <ShieldIcon className="size-5" />
      </span>
      <h2 className="mt-4 text-xl font-bold">{t("staffTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("staffText")}</p>
      <Button asChild size="lg" className="mt-5">
        <NextLink href="/admin">{tNav("adminPortal")}</NextLink>
      </Button>
    </div>
  );
}
