"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import Form from "next/form";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { RegistrationStatusBadge } from "@/features/admin/registrations/RegistrationsScreen";
import { REGISTRATION_STATUSES } from "@/features/admin/registrations/rules";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  type AdminDashboard,
  type AdminDashboardCounts,
  type EnrollmentStatus,
} from "@/lib/api/client";
import { getAdminCourses, getAdminRegistrations } from "@/lib/api/client";
import { buildAdminDashboard } from "./compute";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";

type LoadState =
  { key: string; status: "error" } | { key: string; status: "ready"; dashboard: AdminDashboard };

const enrolledFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Phnom_Penh",
});

const todayFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

const formatEnrolled = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : enrolledFormatter.format(date);
};

const formatShortDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Phnom_Penh",
      }).format(date);
};

// T5.11: admin dashboard (GET /api/admin/dashboard). Admins and Coordinators.
export function DashboardScreen() {
  const tDash = useTranslations("Admin.dashboard");
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = String(attempt);
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };

  useEffect(() => {
    let active = true;
    const now = new Date().toISOString();
    Promise.all([getAdminRegistrations({}), getAdminCourses()]).then(
      ([registrationsRes, coursesRes]) => {
        if (!active) return;
        const dashboard = buildAdminDashboard({
          courses: coursesRes.courses,
          registrations: registrationsRes.registrations,
          now,
        });
        setLoaded({ key: requestKey, status: "ready", dashboard });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep loading until then.
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  return (
    <section className="flex flex-col gap-6">
      <AdminPageHeader
        title={tDash("title")}
        subtitle={todayFormatter.format()}
        actions={
          <Form action="/admin/registrations" role="search" className="relative max-sm:w-full">
            <input
              type="search"
              name="q"
              aria-label={tDash("search")}
              placeholder={tDash("search")}
              className="h-11 w-full rounded-md border border-admin-control bg-white px-4 text-sm text-admin-ink outline-none placeholder:text-admin-muted focus-visible:border-admin-ink/40 focus-visible:ring-3 focus-visible:ring-admin-ink/10 sm:w-80"
            />
          </Form>
        }
      />

      {state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tDash("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tDash("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={() => setAttempt((n) => n + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tDash("retry")}
          </Button>
        </div>
      ) : state.status === "loading" ? (
        <div role="status" aria-label={tDash("loading")} className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="h-96 animate-pulse rounded-xl bg-[#ebe8e3]" />
            <div className="h-96 animate-pulse rounded-xl bg-[#ebe8e3]" />
          </div>
        </div>
      ) : (
        <>
          <Stats counts={state.dashboard.thisMonth} today={state.dashboard.today} />
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <LatestRegistrations dashboard={state.dashboard} />
            <ClosingSoon dashboard={state.dashboard} />
          </div>
        </>
      )}
    </section>
  );
}

function Stats({ counts, today }: { counts: AdminDashboardCounts; today: AdminDashboardCounts }) {
  const tDash = useTranslations("Admin.dashboard");
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <AdminStatCard
        label={tDash("stats.thisMonth")}
        value={counts.registrations}
        hint={tDash("stats.thisMonthHint", { today: today.registrations })}
      />
      <AdminStatCard
        label={tDash("stats.pending")}
        value={counts.pending}
        hint={tDash("stats.pendingHint")}
        tone="warn"
      />
      <AdminStatCard
        label={tDash("stats.confirmed")}
        value={counts.confirmed}
        hint={tDash("stats.confirmedHint")}
        tone="success"
      />
      <AdminStatCard
        label={tDash("stats.newStudents")}
        value={counts.newStudents}
        hint={tDash("stats.newStudentsHint")}
      />
    </div>
  );
}

function LatestRegistrations({ dashboard }: { dashboard: AdminDashboard }) {
  const tDash = useTranslations("Admin.dashboard");
  const tReg = useTranslations("Admin.registrations");
  const [status, setStatus] = useState<EnrollmentStatus | "">("");
  const latest = dashboard.latestRegistrations;
  const visible = latest.filter((r) => !status || r.status === status);
  return (
    <div className={cn(ADMIN_PANEL, "min-w-0 p-4 md:px-6 md:py-5")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-admin-ink">{tDash("latest.title")}</h2>
        <NextLink
          href="/admin/registrations"
          className="text-[12px] font-bold text-admin-brand hover:underline"
        >
          {tDash("latest.viewAll")}
        </NextLink>
      </div>
      <p className="mt-1 text-[12px] text-admin-muted">{tDash("latest.lead")}</p>
      <div
        role="group"
        aria-label={tReg("filters.statusLegend")}
        className="mt-4 flex flex-wrap gap-1.5"
      >
        <FilterPill active={!status} count={latest.length} onClick={() => setStatus("")}>
          {tReg("filters.all")}
        </FilterPill>
        {REGISTRATION_STATUSES.map((s) => (
          <FilterPill
            key={s}
            active={status === s}
            count={latest.filter((r) => r.status === s).length}
            onClick={() => setStatus(s)}
          >
            {tReg(`status.${s}`)}
          </FilterPill>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 rounded-md border border-dashed border-admin-border px-4 py-10 text-center text-sm text-admin-muted">
          {latest.length === 0 ? tDash("latest.empty") : tReg("emptyFiltered")}
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left">
            <caption className="sr-only">{tDash("latest.title")}</caption>
            <thead className="border-b border-admin-border text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
              <tr>
                <th scope="col" className="pb-2.5 pr-4 font-bold">
                  {tDash("latest.columns.reference")}
                </th>
                <th scope="col" className="pb-2.5 pr-4 font-bold">
                  {tDash("latest.columns.student")}
                </th>
                <th scope="col" className="pb-2.5 pr-4 font-bold">
                  {tDash("latest.columns.course")}
                </th>
                <th scope="col" className="pb-2.5 pr-4 font-bold">
                  {tDash("latest.columns.status")}
                </th>
                <th scope="col" className="pb-2.5 text-right font-bold">
                  {tDash("latest.columns.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const style = CATEGORY_STYLE[r.category];
                return (
                  <tr
                    key={r.reference}
                    className="border-b border-admin-line last:border-0 hover:bg-[#fbf7f2]"
                  >
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                      <NextLink
                        href={`/admin/registrations/${encodeURIComponent(r.reference)}`}
                        className="font-mono text-[12px] font-bold text-admin-ink hover:text-admin-brand"
                      >
                        {r.reference}
                      </NextLink>
                      <p className="mt-0.5 text-[11px] text-admin-muted">
                        {formatEnrolled(r.enrolledAt)}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 align-top">
                      <p className="text-[13px] font-bold whitespace-nowrap text-admin-ink">
                        {r.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-admin-muted">{r.studentId}</p>
                    </td>
                    <td className="py-3.5 pr-4 align-top">
                      <p className={cn("font-mono text-[12px] font-bold", style.text)}>
                        {r.courseCode}
                      </p>
                      <p className="mt-0.5 max-w-48 truncate text-[12px] text-admin-muted">
                        {r.courseTitle}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 align-top">
                      <RegistrationStatusBadge status={r.status} />
                    </td>
                    <td className="py-3.5 text-right align-top">
                      <NextLink
                        href={`/admin/registrations/${encodeURIComponent(r.reference)}`}
                        className="text-[12px] font-bold text-admin-brand hover:underline"
                        aria-label={`${tDash("latest.review")} ${r.reference}`}
                      >
                        {tDash("latest.review")}
                      </NextLink>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ClosingSoon({ dashboard }: { dashboard: AdminDashboard }) {
  const tDash = useTranslations("Admin.dashboard");
  return (
    <div className={cn(ADMIN_PANEL, "min-w-0 px-6 py-5")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-admin-ink">{tDash("closing.title")}</h2>
        <NextLink
          href="/admin/courses"
          className="text-[12px] font-bold text-admin-brand hover:underline"
        >
          {tDash("closing.viewAll")}
        </NextLink>
      </div>

      {dashboard.closingSoon.length === 0 ? (
        <p className="mt-5 rounded-md border border-dashed border-admin-border px-3 py-8 text-center text-[12px] text-admin-muted">
          {tDash("closing.empty")}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-4">
          {dashboard.closingSoon.map((c) => {
            const style = CATEGORY_STYLE[c.category];
            const width = Math.min(100, Math.max(0, c.fillRate));
            return (
              <li key={c.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <NextLink
                    href={`/admin/courses/${encodeURIComponent(c.id)}`}
                    className={cn("font-mono text-[12px] font-bold hover:underline", style.text)}
                  >
                    {c.code}
                  </NextLink>
                  <span className="text-[11px] whitespace-nowrap text-admin-muted">
                    {formatShortDate(c.startsAt)}
                  </span>
                </div>
                <p className="text-[13px] leading-snug font-bold text-admin-ink">{c.title}</p>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-admin-line">
                  <div
                    className={cn("h-full rounded-full", style.cover)}
                    style={{ width: `${width}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-admin-muted">
                  <span>
                    {tDash("closing.seats", {
                      confirmed: c.confirmedSeats,
                      capacity: c.capacity,
                    })}
                  </span>
                  <span className="whitespace-nowrap">
                    {tDash("closing.closes", { date: formatCourseDate(c.deadline) })}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
