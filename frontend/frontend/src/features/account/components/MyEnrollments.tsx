"use client";

import { ArrowUpRightIcon, ClipboardListIcon, Link2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { checkoutHref } from "@/features/checkout/api";
import { Link } from "@/i18n/navigation";
import { getMyEnrollments, type EnrollmentStatus, type StudentEnrollment } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { errorStatus } from "../../auth/components/FormParts";
import { CATEGORY_STYLE } from "../../catalog/components/CourseParts";
import { AccountError, AccountSkeleton, SignedOutCard } from "./AccountParts";

const STATUS_STYLE: Record<EnrollmentStatus, string> = {
  confirmed: "bg-status-open-soft text-status-open",
  pending: "bg-status-few-soft text-status-few",
  cancelled: "bg-status-closed-soft text-status-closed",
};
const STATUS_KEY = {
  confirmed: "status.confirmed",
  pending: "status.pending",
  cancelled: "status.cancelled",
} as const;

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; enrollments: StudentEnrollment[] };

// T4.8: My enrollments list with status, reference and course details.
export function MyEnrollments() {
  const t = useTranslations("Account.enrollments");
  const session = useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (session.status !== "signed-in") return;
    let active = true;
    getMyEnrollments().then(
      ({ enrollments }) => {
        if (active) setState({ status: "ready", enrollments });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setState({ status: "error" });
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

  if (session.status === "loading") return <AccountSkeleton variant="list" />;
  if (session.status !== "signed-in") return <SignedOutCard />;
  if (state.status === "loading") return <AccountSkeleton variant="list" />;
  if (state.status === "error") {
    return <AccountError title={t("loadErrorTitle")} text={t("loadErrorText")} onRetry={retry} />;
  }

  const { enrollments } = state;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
          <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {t("lead")}
          </p>
        </div>
        {enrollments.length > 0 && (
          <p className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-bold text-muted-foreground">
            {t("count", { count: enrollments.length })}
          </p>
        )}
      </div>

      {enrollments.length === 0 ? (
        <div className="mt-7 max-w-[640px] rounded-[24px] border border-dashed border-[#DDD8D0] bg-card p-8 text-center">
          <span
            aria-hidden="true"
            className="mx-auto grid size-14 place-items-center rounded-2xl bg-cream text-brand-deep"
          >
            <ClipboardListIcon className="size-6" />
          </span>
          <h3 className="mt-4 text-xl font-bold">{t("emptyTitle")}</h3>
          <p className="mx-auto mt-2 max-w-[440px] text-sm leading-relaxed text-muted-foreground">
            {t("emptyText")}
          </p>
          <Button asChild size="lg" className="mt-5">
            <Link href="/courses">{t("browse")}</Link>
          </Button>
          <p className="mt-4 text-sm text-muted-foreground">
            {t("linkPrompt")}{" "}
            <Link
              href="/account/link-enrollment"
              className="font-bold text-brand-deep hover:underline"
            >
              {t("linkAction")}
            </Link>
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-7 flex flex-col gap-4">
            {enrollments.map((e) => (
              <li key={e.reference}>
                <EnrollmentCard enrollment={e} />
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-border bg-cream px-5 py-4">
            <p className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/85">
              <Link2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-deep" />
              {t("linkPrompt")}
            </p>
            <Link
              href="/account/link-enrollment"
              className="rounded text-sm font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t("linkAction")}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function EnrollmentCard({ enrollment: e }: { enrollment: StudentEnrollment }) {
  const t = useTranslations("Account.enrollments");
  const tc = useTranslations("Catalog");
  const format = useFormatter();
  const style = CATEGORY_STYLE[e.category];
  const time = { hour: "numeric", minute: "2-digit" } as const;
  const date =
    e.startsAt.slice(0, 10) === e.endsAt.slice(0, 10)
      ? format.dateTime(new Date(e.startsAt), {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : format.dateTimeRange(new Date(e.startsAt), new Date(e.endsAt), {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
  const clock = tc("timeIct", {
    time: `${format.dateTime(new Date(e.startsAt), time)} – ${format.dateTime(new Date(e.endsAt), time)}`,
  });
  const enrolledOn = format.dateTime(new Date(e.enrolledAt), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <article className="rounded-[22px] border border-border bg-card p-5 shadow-[0_20px_45px_-36px_rgb(37_36_34/0.4)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span
            aria-hidden="true"
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-2xl",
              style.soft,
              style.text,
            )}
          >
            <style.Icon strokeWidth={1.5} className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
                {tc(`category.${e.category}`)}
              </span>
              <span
                className={cn(
                  "inline-block rounded-full px-2.5 py-1 text-[11px] font-bold",
                  STATUS_STYLE[e.status],
                )}
              >
                {t(STATUS_KEY[e.status])}
              </span>
              {features.trainerPortal &&
              (e.batchStatus === "cancelled" || e.batchStatus === "completed") ? (
                <span className="inline-block rounded-full bg-status-closed-soft px-2.5 py-1 text-[11px] font-bold text-status-closed">
                  {t(`batchStatus.${e.batchStatus}`)}
                </span>
              ) : null}
            </div>
            <h3 className="mt-1 text-lg leading-snug font-bold">
              <Link
                href={`/courses/${e.courseCode}`}
                className="rounded outline-none hover:text-brand-deep focus-visible:ring-3 focus-visible:ring-ring"
              >
                {e.courseTitle}
              </Link>
            </h3>
            <p className="mt-1 font-mono text-xs font-bold text-muted-foreground">{e.courseCode}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">{t("fee")}</p>
          <p className="text-xl font-bold">
            {typeof e.totalCents === "number" ? formatCents(e.totalCents) : `$${e.fee}`}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">{t("reference")}</dt>
          <dd className="mt-0.5 font-mono font-bold">{e.reference}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("schedule")}</dt>
          <dd className="mt-0.5 font-semibold">
            {date} · {clock}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("venue")}</dt>
          <dd className="mt-0.5 font-semibold">{e.venue}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("statusLabel")}</dt>
          <dd className="mt-0.5 font-semibold">{t(STATUS_KEY[e.status])}</dd>
        </div>
      </dl>

      {features.trainerPortal ? <Online enrollment={e} /> : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">{t("enrolledOn", { date: enrolledOn })}</p>
        {features.payments && e.payToken ? (
          <Button asChild>
            <Link href={checkoutHref(e.payToken)}>{t("pay")}</Link>
          </Button>
        ) : null}
        <Link
          href={`/courses/${e.courseCode}`}
          className="inline-flex items-center gap-1.5 rounded text-sm font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t("viewCourse")}
          <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}

// The API sends sessions and links only to a confirmed enrollment; the page shows what it gets.
function Online({ enrollment: e }: { enrollment: StudentEnrollment }) {
  const t = useTranslations("Account.enrollments");
  const tc = useTranslations("Catalog");
  const format = useFormatter();
  const time = { hour: "numeric", minute: "2-digit" } as const;
  const join = (url: string | null | undefined, label?: string) =>
    // Staff type these links: anything but a web address is not made clickable.
    url && /^https?:\/\//i.test(url) ? (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("joinOnline")}
        <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        <span className="sr-only">
          {label ? `: ${label}` : ""} {t("newTab")}
        </span>
      </a>
    ) : null;

  if (!e.sessions?.length) {
    const link = join(e.meetingUrl, e.courseCode);
    return link ? <div className="mt-4 border-t border-border pt-4">{link}</div> : null;
  }
  return (
    <div className="mt-4 border-t border-border pt-4">
      <h4 className="text-xs text-muted-foreground">{t("sessions")}</h4>
      <ul className="mt-2 flex flex-col divide-y divide-border">
        {e.sessions.map((s) => {
          const day = format.dateTime(new Date(s.startsAt), {
            weekday: "short",
            day: "numeric",
            month: "short",
          });
          const clock = tc("timeIct", {
            time: `${format.dateTime(new Date(s.startsAt), time)} – ${format.dateTime(new Date(s.endsAt), time)}`,
          });
          return (
            <li
              key={s.startsAt}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {day} · {clock}
                </p>
                <p className="text-muted-foreground">
                  {[s.topic, s.location ?? e.venue].filter(Boolean).join(" · ")}
                </p>
              </div>
              {join(s.meetingUrl ?? e.meetingUrl, day)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
