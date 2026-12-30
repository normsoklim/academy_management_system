"use client";

import { AlertTriangleIcon, ArrowLeftIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { AdminPageHeader } from "@/features/admin/components/AdminPage";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminRegistration, type AdminRegistration } from "@/lib/api/client";

import { RegistrationActions } from "./RegistrationActions";
import { RegistrationStatusBadge } from "./RegistrationsScreen";

type LoadState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "ready"; registration: AdminRegistration };

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Phnom_Penh",
});

// T5.6: one registration with confirm and cancel (PATCH /api/admin/registrations/:reference).
export function RegistrationDetail({ reference }: { reference: string }) {
  const tReg = useTranslations("Admin.registrations");
  const tDetail = useTranslations("Admin.registrations.detail");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState<"confirmed" | "cancelled" | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    getAdminRegistration(reference).then(
      ({ registration }) => {
        if (active) setState({ status: "ready", registration });
      },
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        setState({ status: errorStatus(e) === 404 ? "notFound" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [reference, attempt]);

  const back = (
    <NextLink
      href="/admin/registrations"
      className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-admin-muted hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/25 focus-visible:outline-none"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {tDetail("back")}
    </NextLink>
  );

  if (state.status === "loading") {
    return (
      <section className="flex flex-col gap-5">
        {back}
        <div role="status" aria-label={tDetail("loading")} className="flex flex-col gap-4">
          <div className="h-10 w-64 animate-pulse rounded-md bg-admin-soft" />
          <div className="h-48 animate-pulse rounded-xl bg-[#ebe8e3]" />
        </div>
      </section>
    );
  }

  if (state.status !== "ready") {
    return (
      <section className="flex flex-col gap-5">
        {back}
        <div className="rounded-xl border border-destructive/40 bg-white p-6 md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h1 className="text-lg font-bold">
                {state.status === "notFound" ? tDetail("notFoundTitle") : tReg("loadErrorTitle")}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {state.status === "notFound"
                  ? tDetail("notFoundText", { reference })
                  : tReg("loadErrorText")}
              </p>
            </div>
          </div>
          {state.status === "error" && (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => {
                setState({ status: "loading" });
                setAttempt((n) => n + 1);
              }}
            >
              <RefreshCwIcon aria-hidden="true" />
              {tReg("retry")}
            </Button>
          )}
        </div>
      </section>
    );
  }

  const r = state.registration;

  return (
    <section className="flex flex-col gap-5">
      {back}
      <AdminPageHeader
        title={r.reference}
        subtitle={tDetail("enrolledOn", { date: dateTime.format(new Date(r.enrolledAt)) })}
        actions={<RegistrationStatusBadge status={r.status} />}
      />

      {changed && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tDetail(`changed.${changed}`)}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <InfoCard title={tDetail("studentTitle")}>
          <Info label={tReg("csv.studentId")} mono>
            {r.studentId}
          </Info>
          <Info label={tReg("csv.name")}>{r.name}</Info>
          <Info label={tReg("csv.email")}>
            <a className="break-all underline underline-offset-2" href={`mailto:${r.email}`}>
              {r.email}
            </a>
          </Info>
          <Info label={tReg("csv.phone")}>
            <a className="underline underline-offset-2" href={`tel:${r.phone}`}>
              {r.phone}
            </a>
          </Info>
          <Info label={tReg("csv.organization")}>{r.organization || tDetail("none")}</Info>
          <Info label={tReg("csv.position")}>{r.position || tDetail("none")}</Info>
        </InfoCard>
        <InfoCard title={tDetail("courseTitle")}>
          <Info label={tReg("csv.courseCode")} mono>
            {r.courseCode}
          </Info>
          <Info label={tReg("csv.courseTitle")}>{r.courseTitle}</Info>
          <Info label={tDetail("category")}>{r.category}</Info>
          <Info label={tDetail("startsAt")}>{formatCourseDate(r.startsAt)}</Info>
        </InfoCard>
      </div>

      <div className="rounded-xl border border-admin-border bg-white p-5 md:p-6">
        <h2 className="text-lg font-bold">{tDetail("statusTitle")}</h2>
        <p className="mt-1 text-sm text-admin-muted">{tDetail("statusLead")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <RegistrationActions
            registration={r}
            noticeRef={noticeRef}
            onChanged={(registration) => {
              setState({ status: "ready", registration });
              setChanged(registration.status === "confirmed" ? "confirmed" : "cancelled");
            }}
          />
        </div>
      </div>
    </section>
  );
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-admin-border bg-white p-5 md:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      <dl className="mt-4 grid gap-3">{children}</dl>
    </div>
  );
}

export function Info({
  label,
  mono,
  children,
}: {
  label: string;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-3">
      <dt className="text-sm text-admin-muted">{label}</dt>
      <dd className={mono ? "font-mono text-sm font-semibold" : "text-sm font-medium"}>
        {children}
      </dd>
    </div>
  );
}
