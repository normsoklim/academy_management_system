"use client";

import { XIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "@/features/admin/components/AdminPage";
import { type CourseCategory } from "@/features/admin/courses/code";
import { controlClass } from "@/features/admin/courses/CourseParts";
import { reportPresets } from "@/features/admin/reports/compute";
import { formatPeriodLabel } from "@/features/admin/reports/ReportCharts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { formatCents, getFinanceReport, type FinanceReport } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { OnlineIncome } from "./OnlineIncome";
import { formatDay, LoadError } from "./parts";
import { FINANCE_GROUP_BY, parseFinanceFilters, type FinanceFilters } from "./report";
import { ExportButton, exportRows, PlainTable, type ReportColumn } from "./ReportTable";
import { useLoad } from "./useLoad";

const smallControl = cn(
  controlClass,
  "h-9 w-auto max-w-56 rounded-[10px] bg-white px-3 text-[13px]",
);
const labelClass = "flex items-center gap-2 text-[12px] font-semibold text-admin-muted";

export function FinanceReportScreen() {
  const t = useTranslations("Admin");
  const tRep = useTranslations("Admin.finance.report");
  const tFinance = useTranslations("Admin.finance");
  // The tables already split by category, method and type, so the screen does not filter by them.
  const filters: FinanceFilters = {
    ...parseFinanceFilters(useSearchParams()),
    category: "",
    method: "",
    type: "",
  };
  const { state, retry } = useLoad(JSON.stringify(filters), (key) =>
    getFinanceReport(JSON.parse(key) as FinanceFilters),
  );
  // The unfiltered report lists every course with money, which finance may read.
  const all = useLoad("courses", () => getFinanceReport({}));
  const courses = all.state.status === "ready" ? all.state.data.byCourse : [];
  const courseOptions = courses.map((c) => ({
    value: c.courseCode,
    label: `${c.courseCode} · ${c.courseTitle}`,
  }));
  // The select must show the active filter even when the list is missing it.
  if (filters.course && !courses.some((c) => c.courseCode === filters.course)) {
    courseOptions.push({ value: filters.course, label: filters.course });
  }
  const hasFilters = Object.entries(filters).some(
    ([key, value]) => value && !(key === "groupBy" && value === "month"),
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("sectionTabs.financeReport")} subtitle={tRep("subtitle")} />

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
        <label className={labelClass}>
          {tRep("filters.from")}
          <input
            type="date"
            className={smallControl}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => setQuery({ from: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          {tRep("filters.to")}
          <input
            type="date"
            className={smallControl}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => setQuery({ to: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          {tRep("filters.course")}
          <select
            className={smallControl}
            value={filters.course}
            onChange={(e) => setQuery({ course: e.target.value })}
          >
            <option value="">{tRep("filters.all")}</option>
            {courseOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {tRep("filters.groupBy")}
          <select
            className={smallControl}
            value={filters.groupBy}
            onChange={(e) => setQuery({ groupBy: e.target.value })}
          >
            {FINANCE_GROUP_BY.map((g) => (
              <option key={g} value={g}>
                {tRep(`filters.groupByOptions.${g}`)}
              </option>
            ))}
          </select>
        </label>
        {hasFilters ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setQuery({ from: "", to: "", course: "", groupBy: "" })}
            className={cn("h-9", ADMIN_BTN_OUTLINE)}
          >
            <XIcon aria-hidden="true" />
            {tRep("filters.clear")}
          </Button>
        ) : null}
      </fieldset>

      {state.status === "error" ? (
        <LoadError
          onRetry={() => {
            retry();
            all.retry();
          }}
        />
      ) : state.status === "loading" ? (
        <div role="status" aria-label={tFinance("loading")} className="flex flex-col gap-5">
          <div className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
          <div className="h-72 animate-pulse rounded-xl bg-[#ebe8e3]" />
          <div className="h-64 animate-pulse rounded-xl bg-[#ebe8e3]" />
        </div>
      ) : (
        <ReportBody report={state.data} groupBy={filters.groupBy} />
      )}

      {features.lms ? (
        <OnlineIncome
          from={filters.from}
          to={filters.to}
          groupBy={filters.groupBy}
          filtered={Boolean(filters.course || filters.category || filters.method || filters.type)}
        />
      ) : null}
    </section>
  );
}

type Revenue = { grossCents: number; refundedCents: number; netCents: number };

function ReportBody({
  report,
  groupBy,
}: {
  report: FinanceReport;
  groupBy: FinanceFilters["groupBy"];
}) {
  const t = useTranslations("Admin.finance.report");
  const { summary } = report;

  // CSV gets plain dollar numbers so spreadsheets can add them up.
  const money = <T,>(header: string, cents: (row: T) => number): ReportColumn<T> => ({
    header,
    value: (row) => cents(row) / 100,
    cell: (row) => formatCents(cents(row)),
    right: true,
  });
  const revenue = <T extends Revenue>(): ReportColumn<T>[] => [
    money(t("columns.gross"), (r) => r.grossCents),
    money(t("columns.refunded"), (r) => r.refundedCents),
    money(t("columns.net"), (r) => r.netCents),
  ];
  const counted = <T extends Revenue & { paidCount: number }>(): ReportColumn<T>[] => [
    { header: t("columns.paid"), value: (r) => r.paidCount, right: true },
    ...revenue<T>(),
  ];

  const periodColumns: ReportColumn<FinanceReport["byPeriod"][number]>[] = [
    {
      header: t("columns.period"),
      value: (r) => r.period,
      // Day labels on the chart have no year; the table needs one.
      cell: (r) => (groupBy === "day" ? formatDay(r.period) : formatPeriodLabel(r.period, groupBy)),
    },
    ...revenue<FinanceReport["byPeriod"][number]>(),
  ];
  const courseColumns: ReportColumn<FinanceReport["byCourse"][number]>[] = [
    {
      header: t("columns.course"),
      value: (r) => r.courseCode,
      cell: (r) => (
        <>
          <span
            className={cn(
              "font-mono font-bold whitespace-nowrap",
              CATEGORY_STYLE[r.category as CourseCategory]?.text,
            )}
          >
            {r.courseCode}
          </span>
          <span className="block text-[12px] text-admin-muted">{r.courseTitle}</span>
        </>
      ),
    },
    { header: t("columns.category"), value: (r) => r.category },
    ...counted<FinanceReport["byCourse"][number]>(),
  ];
  const methodColumns: ReportColumn<FinanceReport["byMethod"][number]>[] = [
    { header: t("columns.method"), value: (r) => t(`method.${r.method}`) },
    ...counted<FinanceReport["byMethod"][number]>(),
  ];
  const typeColumns: ReportColumn<FinanceReport["byType"][number]>[] = [
    { header: t("columns.type"), value: (r) => t(`type.${r.type}`) },
    ...counted<FinanceReport["byType"][number]>(),
  ];
  const discountColumns: ReportColumn<FinanceReport["byDiscount"][number]>[] = [
    { header: t("columns.discount"), value: (r) => r.name },
    { header: t("columns.source"), value: (r) => t(`source.${r.source}`) },
    { header: t("columns.used"), value: (r) => r.usedCount, right: true },
    money(t("columns.amount"), (r) => r.discountCents),
  ];

  const max = Math.max(1, ...report.byPeriod.map((r) => r.grossCents));

  return (
    <>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-5">
        <AdminStatCard
          label={t("summary.gross")}
          value={formatCents(summary.grossCents)}
          hint={t("summary.grossHint", { count: summary.paidCount })}
        />
        <AdminStatCard
          label={t("summary.refunded")}
          value={formatCents(summary.refundedCents)}
          hint={t("summary.refundedHint", { count: summary.refundCount })}
        />
        <AdminStatCard
          label={t("summary.net")}
          value={formatCents(summary.netCents)}
          hint={t("summary.netHint")}
          tone="success"
        />
        <AdminStatCard
          label={t("summary.pending")}
          value={formatCents(summary.pendingCents)}
          hint={t("summary.pendingHint", { count: summary.pendingCount })}
          tone="warn"
        />
        <AdminStatCard
          label={t("summary.discounts")}
          value={formatCents(summary.discountCents)}
          hint={t("summary.discountsHint")}
        />
      </div>

      <div className={cn(ADMIN_PANEL, "flex min-w-0 flex-col gap-5 p-5 md:p-6")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-admin-ink">{t("period.title")}</h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">{t("period.lead")}</p>
          </div>
          <ExportButton
            title={t("period.title")}
            disabled={report.byPeriod.length === 0}
            onClick={() => exportRows("revenue-by-period.csv", periodColumns, report.byPeriod)}
          />
        </div>
        {report.byPeriod.length === 0 ? (
          <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
            {t("period.empty")}
          </p>
        ) : (
          <>
            {/* Same column chart as the registrations report. */}
            <ol
              tabIndex={0}
              aria-label={t("period.chartLabel")}
              className="flex overflow-x-auto pb-1"
            >
              {report.byPeriod.map((row, index) => {
                const label = formatPeriodLabel(row.period, groupBy);
                return (
                  <li
                    key={row.period}
                    title={t("period.tooltip", {
                      period: label,
                      amount: formatCents(row.grossCents),
                    })}
                    className="group flex min-w-20 flex-1 flex-col-reverse"
                  >
                    <span className="pt-2 text-center text-[12px] whitespace-nowrap text-admin-muted">
                      {label}
                    </span>
                    <span className="flex h-50 flex-col items-center justify-end gap-1.5 border-b border-admin-control px-2">
                      <span className="text-[13px] font-bold tabular-nums">
                        {formatCents(row.grossCents)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-full max-w-16 rounded-t-sm group-hover:opacity-80",
                          index === report.byPeriod.length - 1 ? "bg-brand" : "bg-admin-control",
                        )}
                        style={{ height: `${(row.grossCents / max) * 85}%` }}
                      />
                    </span>
                  </li>
                );
              })}
            </ol>
            <details className="border-t border-admin-line pt-3">
              <summary className="w-fit cursor-pointer rounded-sm text-[13px] font-semibold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20">
                {t("period.showTable")}
              </summary>
              <div className="mt-2">
                <PlainTable
                  caption={t("period.title")}
                  columns={periodColumns}
                  rows={report.byPeriod}
                  rowKey={(r) => r.period}
                />
              </div>
            </details>
          </>
        )}
      </div>

      <Panel
        title={t("tables.course")}
        filename="revenue-by-course.csv"
        columns={courseColumns}
        // The title sits under the code on screen; it gets its own column in the CSV.
        csvColumns={[...courseColumns, { header: t("columns.title"), value: (r) => r.courseTitle }]}
        rows={report.byCourse}
        rowKey={(r) => r.courseCode}
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel
          title={t("tables.method")}
          filename="revenue-by-method.csv"
          columns={methodColumns}
          rows={report.byMethod}
          rowKey={(r) => r.method}
        />
        <Panel
          title={t("tables.type")}
          filename="revenue-by-type.csv"
          columns={typeColumns}
          rows={report.byType}
          rowKey={(r) => r.type}
        />
      </div>
      <Panel
        title={t("tables.discount")}
        filename="discounts.csv"
        columns={discountColumns}
        rows={report.byDiscount}
        rowKey={(r) => `${r.source}:${r.promotionId}`}
      />
    </>
  );
}

function Panel<T>({
  title,
  filename,
  columns,
  csvColumns = columns,
  rows,
  rowKey,
}: {
  title: string;
  filename: string;
  columns: ReportColumn<T>[];
  csvColumns?: ReportColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  const t = useTranslations("Admin.finance.report.tables");
  return (
    <div className={cn(ADMIN_PANEL, "flex min-w-0 flex-col gap-3 p-5 md:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-admin-ink">{title}</h2>
        <ExportButton
          title={title}
          disabled={rows.length === 0}
          onClick={() => exportRows(filename, csvColumns, rows)}
        />
      </div>
      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
          {t("empty")}
        </p>
      ) : (
        <PlainTable caption={title} columns={columns} rows={rows} rowKey={rowKey} />
      )}
    </div>
  );
}
