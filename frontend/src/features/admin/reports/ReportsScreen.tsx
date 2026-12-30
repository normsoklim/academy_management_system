"use client";

import { AlertTriangleIcon, DownloadIcon, RefreshCwIcon, XIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { COURSE_CATEGORIES } from "@/features/admin/courses/code";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { setQuery } from "@/components/admin/query";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
  ViewSwitch,
} from "@/features/admin/components/AdminPage";
import { getAdminReports, type AdminReport, type AdminReportCourseRow } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { AttendanceReport } from "./AttendanceReport";
import { CertificatesReport } from "./CertificatesReport";
import { LearningReport } from "./LearningReport";
import {
  parseReportFilters,
  reportPresets,
  reportViews,
  REPORT_GROUP_BY,
  type ReportFilters,
} from "./compute";
import { MembershipsReport } from "./MembershipsReport";
import { CategoryChart, FillRateBar, formatPeriodCell, PeriodChart } from "./ReportCharts";

type LoadState =
  { key: string; status: "error" } | { key: string; status: "ready"; report: AdminReport };

const columnHelper = adminTable.createAppColumnHelper<AdminReportCourseRow>();
const smallControl = cn(controlClass, "h-9 w-auto rounded-[10px] bg-white px-3 text-[13px]");

// T5.10: basic admin reports (GET /api/admin/reports).
export function ReportsScreen() {
  const t = useTranslations("Admin");
  const tRep = useTranslations("Admin.reports");
  const tCourses = useTranslations("Admin.courses");
  const searchParams = useSearchParams();
  const filters = parseReportFilters(searchParams);
  // AdminShell renders this only once the session has loaded, so the role is already known.
  const views = reportViews(features, useSession().user?.role);
  const view = views.find((v) => v === searchParams.get("view")) ?? "registrations";
  const registrations = view === "registrations";
  const filterKey = JSON.stringify(filters);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${filterKey}#${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };

  useEffect(() => {
    if (!registrations) return;
    let active = true;
    const parsed = JSON.parse(requestKey.split("#")[0]) as ReportFilters;
    getAdminReports({
      from: parsed.from,
      to: parsed.to,
      category: parsed.category,
      groupBy: parsed.groupBy,
    }).then(
      (report) => {
        if (active) setLoaded({ key: requestKey, status: "ready", report });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep loading until then.
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey, registrations]);

  const byCategory = view !== "memberships";
  const grouped = view !== "attendance";
  const dates = registrations ? "filters" : view;
  const hasFilters = Boolean(
    filters.from ||
    filters.to ||
    (byCategory && filters.category) ||
    (grouped && filters.groupBy !== "month"),
  );

  const courseColumns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((c) => `${c.courseCode} ${c.courseTitle}`, {
          id: "course",
          header: tRep("courses.columns.course"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <NextLink
                href={`/admin/registrations?course=${encodeURIComponent(row.original.courseCode)}`}
                className="font-mono text-[12px] font-bold whitespace-nowrap text-admin-ink hover:text-admin-brand"
              >
                {row.original.courseCode}
              </NextLink>
              <p className="mt-0.5 text-[12px] text-admin-muted">{row.original.courseTitle}</p>
            </div>
          ),
        }),
        columnHelper.accessor("category", {
          header: tRep("courses.columns.category"),
          enableGlobalFilter: false,
          cell: (info) => {
            const style = CATEGORY_STYLE[info.getValue()];
            return (
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold",
                  style.soft,
                  style.text,
                )}
              >
                {info.getValue()}
              </span>
            );
          },
        }),
        columnHelper.accessor("startsAt", {
          header: tRep("courses.columns.starts"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{formatCourseDate(info.getValue())}</span>
          ),
        }),
        columnHelper.accessor("confirmedSeats", {
          header: tRep("courses.columns.seats"),
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <span className="tabular-nums whitespace-nowrap">
              {row.original.confirmedSeats} / {row.original.capacity}
            </span>
          ),
        }),
        columnHelper.accessor("fillRate", {
          header: tRep("courses.columns.fillRate"),
          enableGlobalFilter: false,
          cell: (info) => <FillRateBar fillRate={info.getValue()} />,
        }),
        columnHelper.accessor("periodTotal", {
          header: tRep("courses.columns.registrations"),
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <div className="text-sm tabular-nums whitespace-nowrap">
              <span className="font-semibold">{row.original.periodTotal}</span>
              <span className="ml-1.5 text-[11px] text-admin-muted">
                ({row.original.periodConfirmed}/{row.original.periodPending}/
                {row.original.periodCancelled})
              </span>
            </div>
          ),
        }),
      ]),
    [tRep],
  );

  const courseCsvColumns = useMemo<CsvColumn<AdminReportCourseRow>[]>(
    () => [
      { header: tRep("courses.csv.code"), value: (c) => c.courseCode },
      { header: tRep("courses.csv.title"), value: (c) => c.courseTitle },
      { header: tRep("courses.columns.category"), value: (c) => c.category },
      { header: tRep("courses.csv.status"), value: (c) => tCourses(`status.${c.courseStatus}`) },
      { header: tRep("courses.columns.starts"), value: (c) => formatCourseDate(c.startsAt) },
      { header: tRep("courses.csv.capacity"), value: (c) => c.capacity },
      { header: tRep("courses.csv.confirmedSeats"), value: (c) => c.confirmedSeats },
      { header: tRep("courses.csv.fillRate"), value: (c) => c.fillRate },
      { header: tRep("courses.csv.periodTotal"), value: (c) => c.periodTotal },
      { header: tRep("courses.csv.periodConfirmed"), value: (c) => c.periodConfirmed },
      { header: tRep("courses.csv.periodPending"), value: (c) => c.periodPending },
      { header: tRep("courses.csv.periodCancelled"), value: (c) => c.periodCancelled },
    ],
    [tRep, tCourses],
  );

  function exportPeriodCsv(report: AdminReport) {
    const headers = [
      tRep("period.columns.period"),
      tRep("period.columns.registrations"),
      tRep("period.columns.confirmed"),
      tRep("period.columns.pending"),
      tRep("period.columns.cancelled"),
      tRep("period.columns.newStudents"),
    ];
    const rows = report.byPeriod.map((r) => [
      formatPeriodCell(r.period, filters.groupBy),
      r.registrations,
      r.confirmed,
      r.pending,
      r.cancelled,
      r.newStudents,
    ]);
    downloadCsv("registrations-by-period.csv", buildCsv(headers, rows));
  }

  function exportCategoryCsv(report: AdminReport) {
    const total = report.summary.totalRegistrations;
    const headers = [
      tRep("category.columns.category"),
      tRep("category.columns.registrations"),
      tRep("category.columns.confirmed"),
      tRep("category.columns.pending"),
      tRep("category.columns.cancelled"),
      tRep("category.columns.share"),
    ];
    const rows = report.byCategory.map((r) => [
      r.category,
      r.registrations,
      r.confirmed,
      r.pending,
      r.cancelled,
      total > 0 ? `${Math.round((r.registrations / total) * 100)}%` : "0%",
    ]);
    downloadCsv("registrations-by-category.csv", buildCsv(headers, rows));
  }

  const report = state.status === "ready" ? state.report : null;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("nav.reports")} subtitle={t("sections.reports")} />

      {views.length > 1 ? (
        // The views are wider than a phone, so the switch scrolls on its own.
        <div className="max-w-full overflow-x-auto">
          <ViewSwitch
            label={tRep("views.label")}
            value={view}
            options={views.map((key) => ({ key, label: tRep(`views.${key}`) }))}
            onChange={(key) => setQuery({ view: key === "registrations" ? "" : key, q: "" })}
          />
        </div>
      ) : null}

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{tRep("filters.legend")}</legend>
        <div className="mb-1 flex w-full flex-wrap items-center gap-1.5">
          {[{ key: "allTime" as const, from: "" }, ...reportPresets()].map(({ key, from }) => (
            <FilterPill
              key={key}
              active={filters.from === from && !filters.to}
              onClick={() => setQuery({ from, to: "" })}
            >
              {tRep(`filters.presets.${key}`)}
            </FilterPill>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted">
          {tRep(`${dates}.from`)}
          <input
            type="date"
            className={smallControl}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => setQuery({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted">
          {tRep(`${dates}.to`)}
          <input
            type="date"
            className={smallControl}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => setQuery({ to: e.target.value })}
          />
        </label>
        {byCategory ? (
          <label className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted">
            {tRep("filters.category")}
            <select
              className={smallControl}
              value={filters.category}
              onChange={(e) => setQuery({ category: e.target.value })}
            >
              <option value="">{tRep("filters.allCategories")}</option>
              {COURSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {grouped ? (
          <label className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted">
            {tRep("filters.groupBy")}
            <select
              className={smallControl}
              value={filters.groupBy}
              onChange={(e) => setQuery({ groupBy: e.target.value })}
            >
              {REPORT_GROUP_BY.map((g) => (
                <option key={g} value={g}>
                  {tRep(`filters.groupByOptions.${g}`)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasFilters}
          onClick={() => setQuery({ from: "", to: "", category: "", groupBy: "" })}
          className={cn("h-9", ADMIN_BTN_OUTLINE)}
        >
          <XIcon aria-hidden="true" />
          {tRep("filters.clear")}
        </Button>
      </fieldset>

      {view === "attendance" ? (
        <AttendanceReport filters={filters} />
      ) : view === "certificates" ? (
        <CertificatesReport filters={filters} />
      ) : view === "memberships" ? (
        <MembershipsReport filters={filters} />
      ) : view === "learning" ? (
        <LearningReport filters={filters} />
      ) : state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tRep("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tRep("loadErrorText")}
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
            {tRep("retry")}
          </Button>
        </div>
      ) : state.status === "loading" || !report ? (
        <div role="status" aria-label={tRep("loading")} className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-72 animate-pulse rounded-xl bg-[#ebe8e3]" />
            <div className="h-72 animate-pulse rounded-xl bg-[#ebe8e3]" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-[#ebe8e3]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <AdminStatCard
              label={tRep("summary.total")}
              value={String(report.summary.totalRegistrations)}
              hint={tRep("summary.breakdown", {
                confirmed: report.summary.confirmedRegistrations,
                pending: report.summary.pendingRegistrations,
                cancelled: report.summary.cancelledRegistrations,
              })}
            />
            <AdminStatCard
              label={tRep("summary.confirmed")}
              value={String(report.summary.confirmedRegistrations)}
              hint={tRep("summary.confirmedHint")}
              tone="success"
            />
            <AdminStatCard
              label={tRep("summary.newStudents")}
              value={String(report.summary.newStudents)}
              hint={tRep("summary.newStudentsHint")}
            />
            <AdminStatCard
              label={tRep("summary.fillRate")}
              value={
                report.summary.averageFillRate === null ? "—" : `${report.summary.averageFillRate}%`
              }
              hint={tRep("summary.fillRateHint")}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <div className={cn(ADMIN_PANEL, "flex flex-col gap-5 p-5 md:p-6")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-admin-ink">{tRep("period.title")}</h2>
                  <p className="mt-0.5 text-[12px] text-admin-muted">{tRep("period.lead")}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={report.byPeriod.length === 0}
                  onClick={() => exportPeriodCsv(report)}
                  className={ADMIN_BTN_OUTLINE}
                >
                  <DownloadIcon aria-hidden="true" />
                  {t("table.export")}
                </Button>
              </div>
              <PeriodChart rows={report.byPeriod} groupBy={filters.groupBy} />
              {report.byPeriod.length > 0 && (
                <details className="mt-auto border-t border-admin-line pt-3">
                  <summary className="w-fit cursor-pointer rounded-sm text-[13px] font-semibold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20">
                    {tRep("showTable")}
                  </summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <caption className="sr-only">{tRep("period.tableCaption")}</caption>
                      <thead className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
                        <tr className="border-b border-admin-border">
                          <th scope="col" className="py-2 pr-3 font-bold">
                            {tRep("period.columns.period")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("period.columns.registrations")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("period.columns.confirmed")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("period.columns.pending")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("period.columns.cancelled")}
                          </th>
                          <th scope="col" className="py-2 text-right font-bold">
                            {tRep("period.columns.newStudents")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.byPeriod.map((row) => (
                          <tr key={row.period} className="border-b border-admin-line last:border-0">
                            <td className="py-2 pr-3 font-medium whitespace-nowrap">
                              {formatPeriodCell(row.period, filters.groupBy)}
                            </td>
                            <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                              {row.registrations}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">{row.confirmed}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{row.pending}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{row.cancelled}</td>
                            <td className="py-2 text-right font-semibold tabular-nums">
                              {row.newStudents}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>

            <div className={cn(ADMIN_PANEL, "flex flex-col gap-5 p-5 md:p-6")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-admin-ink">{tRep("category.title")}</h2>
                  <p className="mt-0.5 text-[12px] text-admin-muted">{tRep("category.lead")}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={report.summary.totalRegistrations === 0}
                  onClick={() => exportCategoryCsv(report)}
                  className={ADMIN_BTN_OUTLINE}
                >
                  <DownloadIcon aria-hidden="true" />
                  {t("table.export")}
                </Button>
              </div>
              <CategoryChart rows={report.byCategory} total={report.summary.totalRegistrations} />
              {report.summary.totalRegistrations > 0 && (
                <details className="mt-auto border-t border-admin-line pt-3">
                  <summary className="w-fit cursor-pointer rounded-sm text-[13px] font-semibold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20">
                    {tRep("showTable")}
                  </summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <caption className="sr-only">{tRep("category.tableCaption")}</caption>
                      <thead className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
                        <tr className="border-b border-admin-border">
                          <th scope="col" className="py-2 pr-3 font-bold">
                            {tRep("category.columns.category")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("category.columns.registrations")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("category.columns.confirmed")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("category.columns.pending")}
                          </th>
                          <th scope="col" className="py-2 pr-3 text-right font-bold">
                            {tRep("category.columns.cancelled")}
                          </th>
                          <th scope="col" className="py-2 text-right font-bold">
                            {tRep("category.columns.share")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.byCategory.map((row) => {
                          const pct = Math.round(
                            (row.registrations / report.summary.totalRegistrations) * 100,
                          );
                          return (
                            <tr
                              key={row.category}
                              className="border-b border-admin-line last:border-0"
                            >
                              <td className="py-2 pr-3 font-semibold">{row.category}</td>
                              <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                                {row.registrations}
                              </td>
                              <td className="py-2 pr-3 text-right tabular-nums">{row.confirmed}</td>
                              <td className="py-2 pr-3 text-right tabular-nums">{row.pending}</td>
                              <td className="py-2 pr-3 text-right tabular-nums">{row.cancelled}</td>
                              <td className="py-2 text-right tabular-nums">{pct}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>
          </div>

          <DataTable
            toolbar={
              <div className="max-w-xl">
                <h2 className="text-lg font-bold text-admin-ink">{tRep("courses.title")}</h2>
                <p className="mt-0.5 text-[12px] text-admin-muted">{tRep("courses.lead")}</p>
              </div>
            }
            data={report.byCourse}
            columns={courseColumns}
            csvColumns={courseCsvColumns}
            caption={tRep("courses.title")}
            searchPlaceholder={tRep("courses.searchPlaceholder")}
            emptyMessage={tRep("courses.empty")}
            exportFilename="course-fill-rates.csv"
            getRowId={(c) => c.courseCode}
          />
        </>
      )}
    </section>
  );
}
