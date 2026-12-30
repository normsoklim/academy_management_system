"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

import { setQuery } from "@/components/admin/query";
import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { StatusBadge as BaseStatusBadge } from "@/components/ui/status-badge";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  getAdminCourses,
  getAdminRegistrations,
  type AdminRegistration,
  type EnrollmentStatus,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import { RegistrationActions, type Failure } from "./RegistrationActions";
import {
  parseRegistrationFilters,
  REGISTRATION_STATUSES,
  registrationStats,
  type RegistrationFilters,
} from "./rules";

type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; registrations: AdminRegistration[] };

const STATUS_TONE = {
  pending: "warning",
  confirmed: "success",
  cancelled: "neutral",
} as const satisfies Record<EnrollmentStatus, "warning" | "success" | "neutral">;

export function RegistrationStatusBadge({ status }: { status: EnrollmentStatus }) {
  const t = useTranslations("Admin.registrations.status");
  return <BaseStatusBadge tone={STATUS_TONE[status]}>{t(status)}</BaseStatusBadge>;
}

const columnHelper = adminTable.createAppColumnHelper<AdminRegistration>();
const smallControl = cn(controlClass, "h-9 w-auto rounded-[10px] bg-white px-3 text-[13px]");
const dateControl = cn(smallControl, "w-[9.5rem]");

const enrolledFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Phnom_Penh",
});

const formatEnrolled = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : enrolledFormatter.format(date);
};

const startFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Phnom_Penh",
});

const formatStart = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : startFormatter.format(date).replace(",", "");
};

// T5.6: registrations list for Admins and Coordinators (GET /api/admin/registrations).
export function RegistrationsScreen() {
  const t = useTranslations("Admin");
  const tReg = useTranslations("Admin.registrations");
  const searchParams = useSearchParams();
  const filters = parseRegistrationFilters(searchParams);
  // Status is filtered here, not by the API, so the cards and pills can count every status.
  const filterKey = JSON.stringify({ ...filters, status: "" });
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${filterKey}#${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };
  const [courseOptions, setCourseOptions] = useState<
    { code: string; title: string; fee: number }[]
  >([]);
  const [datesOpen, setDatesOpen] = useState(false);
  const [changed, setChanged] = useState<AdminRegistration | null>(null);
  // A change that failed after staff had moved on to another row.
  const [failed, setFailed] = useState<{ reference: string; failure: Failure } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    getAdminRegistrations(JSON.parse(requestKey.split("#")[0]) as RegistrationFilters).then(
      ({ registrations }) => {
        if (active) setLoaded({ key: requestKey, status: "ready", registrations });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  useEffect(() => {
    getAdminCourses().then(
      ({ courses }) =>
        setCourseOptions((courses ?? []).map(({ code, title, fee }) => ({ code, title, fee }))),
      () => undefined,
    );
  }, []);

  const options =
    filters.course && !courseOptions.some((c) => c.code === filters.course)
      ? [{ code: filters.course, title: "", fee: 0 }, ...courseOptions]
      : courseOptions;
  const hasFilters = Object.values(filters).some(Boolean);
  const registrations = useMemo(
    () =>
      loaded?.key === requestKey && loaded.status === "ready" ? (loaded.registrations ?? []) : [],
    [loaded, requestKey],
  );

  const visible = useMemo(
    () => registrations.filter((r) => !filters.status || r.status === filters.status),
    [registrations, filters.status],
  );
  const counts = useMemo(() => registrationStats(registrations), [registrations]);
  const fees = useMemo(
    () => Object.fromEntries(courseOptions.map((c) => [c.code, c.fee])),
    [courseOptions],
  );
  const showDates = datesOpen || Boolean(filters.from || filters.to);

  function handleChanged(updated: AdminRegistration) {
    setLoaded((current) =>
      current?.status === "ready"
        ? {
            ...current,
            registrations: current.registrations.map((r) =>
              r.reference === updated.reference ? updated : r,
            ),
          }
        : current,
    );
    setChanged(updated);
    setFailed(null);
  }

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("reference", {
          header: tReg("columns.reference"),
          cell: (info) => {
            const r = info.row.original;
            return (
              <button
                type="button"
                className="cursor-pointer rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
              >
                <span className="block font-mono text-[13px] font-bold whitespace-nowrap text-admin-ink transition-colors group-hover/row:text-admin-brand">
                  {r.reference}
                </span>
                <span className="mt-0.5 block text-[11px] text-admin-muted">
                  {formatEnrolled(r.enrolledAt)}
                </span>
              </button>
            );
          },
        }),
        columnHelper.accessor((r) => `${r.name} ${r.studentId} ${r.email}`, {
          id: "student",
          header: tReg("columns.student"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-admin-ink">{row.original.name}</p>
              <p className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-admin-muted">
                {row.original.studentId}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor((r) => `${r.courseCode} ${r.courseTitle}`, {
          id: "course",
          header: tReg("columns.course"),
          cell: ({ row }) => (
            <div className="whitespace-nowrap" title={row.original.courseTitle}>
              <p
                className={cn(
                  "font-mono text-[13px] font-bold",
                  CATEGORY_STYLE[row.original.category].text,
                )}
              >
                {row.original.courseCode}
              </p>
              <p className="mt-0.5 text-[12px] text-admin-muted">
                {formatStart(row.original.startsAt)}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor((r) => fees[r.courseCode] ?? -1, {
          id: "fee",
          header: tReg("columns.fee"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="font-semibold tabular-nums">
              {info.getValue() < 0 ? "—" : `$${info.getValue()}`}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: tReg("columns.seat"),
          enableGlobalFilter: false,
          cell: (info) => <RegistrationStatusBadge status={info.getValue()} />,
        }),
      ]),
    [fees, tReg],
  );

  const csvColumns = useMemo<CsvColumn<AdminRegistration>[]>(
    () => [
      { header: tReg("columns.reference"), value: (r) => r.reference },
      { header: tReg("csv.studentId"), value: (r) => r.studentId },
      { header: tReg("csv.name"), value: (r) => r.name },
      { header: tReg("csv.email"), value: (r) => r.email },
      { header: tReg("csv.phone"), value: (r) => r.phone },
      { header: tReg("csv.organization"), value: (r) => r.organization },
      { header: tReg("csv.position"), value: (r) => r.position },
      { header: tReg("csv.courseCode"), value: (r) => r.courseCode },
      { header: tReg("csv.courseTitle"), value: (r) => r.courseTitle },
      { header: tReg("columns.enrolledAt"), value: (r) => formatCourseDate(r.enrolledAt) },
      { header: tReg("columns.status"), value: (r) => tReg(`status.${r.status}`) },
    ],
    [tReg],
  );

  const loading = state.status !== "ready";
  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.registrations")}
        subtitle={t("sections.registrations")}
        actions={controls}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={tReg("stats.new")}
          value={loading ? "—" : counts.newThisWeek}
          hint={tReg("stats.newHint", { total: registrations.length })}
        />
        <AdminStatCard
          label={tReg("stats.pending")}
          value={loading ? "—" : counts.pending}
          hint={tReg("stats.pendingHint")}
          tone="warn"
        />
        <AdminStatCard
          label={tReg("stats.confirmed")}
          value={loading ? "—" : counts.confirmed}
          hint={tReg("stats.confirmedHint", { count: counts.seatCourses })}
          tone="success"
        />
        <AdminStatCard
          label={tReg("stats.cancelled")}
          value={loading ? "—" : counts.cancelled}
          hint={tReg("stats.cancelledHint")}
        />
      </div>
      {changed ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tReg("panel.changed", {
            reference: changed.reference,
            status: tReg(`status.${changed.status}`).toLowerCase(),
          })}
        </p>
      ) : null}
      {failed ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          {tReg("panel.failed", {
            reference: failed.reference,
            reason: tReg(`detail.errors.${failed.failure}`),
          })}
        </p>
      ) : null}
    </>
  );

  if (state.status === "error") {
    return (
      <section className="flex flex-col gap-5">
        {header()}
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tReg("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tReg("loadErrorText")}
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
            {tReg("retry")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <DataTable
        header={header}
        detail={(registration) => (
          <RegistrationPanel
            key={registration.reference}
            registration={registration}
            fee={fees[registration.courseCode]}
            noticeRef={noticeRef}
            onChanged={handleChanged}
            onFailedLate={(reference, failure) => setFailed({ reference, failure })}
          />
        )}
        data={visible}
        columns={columns}
        csvColumns={csvColumns}
        isLoading={loading}
        caption={tReg("caption")}
        searchPlaceholder={tReg("searchPlaceholder")}
        emptyMessage={hasFilters ? tReg("emptyFiltered") : tReg("empty")}
        exportFilename="registrations.csv"
        getRowId={(r) => r.reference}
        toolbar={
          <fieldset className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
            <legend className="sr-only">{tReg("filters.legend")}</legend>
            <div className="flex flex-wrap items-center gap-1.5">
              <FilterPill
                active={!filters.status}
                count={registrations.length}
                onClick={() => setQuery({ status: "" })}
              >
                {tReg("filters.all")}
              </FilterPill>
              {REGISTRATION_STATUSES.map((s) => (
                <FilterPill
                  key={s}
                  active={filters.status === s}
                  count={counts[s]}
                  onClick={() => setQuery({ status: filters.status === s ? "" : s })}
                >
                  {tReg(`status.${s}`)}
                </FilterPill>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={tReg("filters.course")}
                className={cn(smallControl, "max-w-44")}
                value={filters.course}
                onChange={(e) => setQuery({ course: e.target.value })}
              >
                <option value="">{tReg("filters.allCourses")}</option>
                {options.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.title ? `${c.code} · ${c.title}` : c.code}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                className="h-9 border-admin-control bg-white px-3.5 text-[13px] text-admin-ink hover:bg-admin-soft"
                aria-expanded={showDates}
                aria-controls="registration-dates"
                onClick={() => {
                  if (showDates) setQuery({ from: "", to: "" });
                  setDatesOpen(!showDates);
                }}
              >
                {showDates ? tReg("filters.clearDates") : tReg("filters.dates")}
              </Button>
            </div>
            <div
              id="registration-dates"
              hidden={!showDates}
              className="flex basis-full flex-wrap items-center gap-x-4 gap-y-2 text-[12px] font-semibold text-admin-muted [&[hidden]]:hidden"
            >
              <label className="flex items-center gap-2">
                {tReg("filters.from")}
                <input
                  type="date"
                  className={dateControl}
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(e) => setQuery({ from: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2">
                {tReg("filters.to")}
                <input
                  type="date"
                  className={dateControl}
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(e) => setQuery({ to: e.target.value })}
                />
              </label>
            </div>
          </fieldset>
        }
      />
    </section>
  );
}

function RegistrationPanel({
  registration: r,
  fee,
  noticeRef,
  onChanged,
  onFailedLate,
}: {
  registration: AdminRegistration;
  fee?: number;
  noticeRef: RefObject<HTMLElement | null>;
  onChanged: (registration: AdminRegistration) => void;
  onFailedLate: (reference: string, failure: Failure) => void;
}) {
  const tReg = useTranslations("Admin.registrations");
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{tReg("panel.title")}</h2>
        <RegistrationStatusBadge status={r.status} />
      </div>
      <p className="mt-2.5 font-mono text-[15px] font-bold">{r.reference}</p>
      <dl className="mt-3.5 border-b border-admin-line">
        <DetailRow label={tReg("columns.student")} strong>
          {r.name}
        </DetailRow>
        <DetailRow label={tReg("csv.studentId")} strong>
          <span className="font-mono">{r.studentId}</span>
        </DetailRow>
        <DetailRow label={tReg("csv.email")}>{r.email}</DetailRow>
        <DetailRow label={tReg("csv.phone")}>{r.phone}</DetailRow>
        <DetailRow label={tReg("csv.organization")}>
          {r.organization || tReg("detail.none")}
        </DetailRow>
        <DetailRow label={tReg("columns.course")}>{r.courseTitle}</DetailRow>
        <DetailRow label={tReg("panel.batch")} strong>
          <span className={cn("font-mono", CATEGORY_STYLE[r.category].text)}>{r.courseCode}</span>
        </DetailRow>
        <DetailRow label={tReg("detail.startsAt")}>{formatCourseDate(r.startsAt)}</DetailRow>
        <DetailRow label={tReg("columns.fee")} strong>
          {fee === undefined ? "—" : `$${fee}`}
        </DetailRow>
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-2 [&>:is(a,button)]:h-9 [&>:is(a,button)]:px-3 [&>:is(a,button)]:text-[13px] [&_a:nth-child(odd)]:col-span-2">
        <RegistrationActions
          compact
          registration={r}
          noticeRef={noticeRef}
          onChanged={onChanged}
          onFailedLate={onFailedLate}
        />
        <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
          <NextLink href={`/admin/registrations/${encodeURIComponent(r.reference)}`}>
            {tReg("panel.open")}
          </NextLink>
        </Button>
      </div>
    </>
  );
}
