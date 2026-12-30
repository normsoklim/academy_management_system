"use client";

import { useTranslations } from "next-intl";

import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import type { AdminReportCategoryRow, AdminReportPeriodRow } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import type { ReportGroupBy } from "./compute";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Phnom_Penh",
});

export function formatPeriodLabel(period: string, groupBy: ReportGroupBy) {
  const iso = groupBy === "day" ? `${period}T00:00:00+07:00` : `${period}-01T00:00:00+07:00`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return period;
  return (groupBy === "day" ? dayFormatter : monthFormatter).format(date);
}

/** For tables and files, where a day needs its year. */
export const formatPeriodCell = (period: string, groupBy: ReportGroupBy) => {
  const label = formatPeriodLabel(period, groupBy);
  return groupBy === "day" ? `${label} ${period.slice(0, 4)}` : label;
};

/** Column chart of registrations per period; the latest period is highlighted. */
export function PeriodChart({
  rows,
  groupBy,
}: {
  rows: AdminReportPeriodRow[];
  groupBy: ReportGroupBy;
}) {
  const t = useTranslations("Admin.reports.period");

  if (rows.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
        {t("empty")}
      </p>
    );
  }

  const max = Math.max(1, ...rows.map((r) => r.registrations));

  return (
    <figure>
      <ol aria-label={t("chartLabel")} className="flex overflow-x-auto pb-1">
        {rows.map((row, index) => {
          const label = formatPeriodLabel(row.period, groupBy);
          return (
            <li
              key={row.period}
              title={t("tooltip", { period: label, count: row.registrations })}
              className="group flex min-w-13 flex-1 flex-col-reverse"
            >
              <span className="pt-2 text-center text-[12px] whitespace-nowrap text-admin-muted">
                {label}
              </span>
              <span className="flex h-50 flex-col items-center justify-end gap-1.5 border-b border-admin-control px-2">
                <span className="text-[13px] font-bold tabular-nums">{row.registrations}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-full max-w-16 rounded-t-sm group-hover:opacity-80",
                    index === rows.length - 1 ? "bg-brand" : "bg-admin-control",
                  )}
                  style={{ height: `${(row.registrations / max) * 85}%` }}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="sr-only">{t("chartCaption")}</figcaption>
    </figure>
  );
}

/** Category-colored horizontal bar chart for registrations by category. */
export function CategoryChart({ rows, total }: { rows: AdminReportCategoryRow[]; total: number }) {
  const t = useTranslations("Admin.reports.category");

  if (total === 0) {
    return (
      <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
        {t("empty")}
      </p>
    );
  }

  const max = Math.max(1, ...rows.map((r) => r.registrations));

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const style = CATEGORY_STYLE[row.category];
          const pct = Math.round((row.registrations / total) * 100);
          const width = row.registrations > 0 ? Math.max(4, (row.registrations / max) * 100) : 0;
          return (
            <div
              key={row.category}
              className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 text-sm"
            >
              <span
                className={cn(
                  "inline-flex justify-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                  style.soft,
                  style.text,
                )}
              >
                {row.category}
              </span>
              <div className="h-3 overflow-hidden rounded-full bg-[#ebe8e3]">
                <div
                  className={cn("h-full rounded-full transition-all", style.cover)}
                  style={{ width: `${width}%` }}
                />
              </div>
              <span className="min-w-16 text-right text-xs font-semibold tabular-nums text-admin-ink">
                {row.registrations} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">{t("chartCaption")}</figcaption>
    </figure>
  );
}

/** Compact seat fill-rate progress bar inside the offerings table. */
export function FillRateBar({ fillRate }: { fillRate: number }) {
  const width = Math.min(100, Math.max(0, fillRate));
  const tone = fillRate >= 100 ? "bg-brand" : fillRate >= 75 ? "bg-amber-500" : "bg-status-open";
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-[#ebe8e3]">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${width}%` }} />
      </div>
      <span className="font-semibold tabular-nums whitespace-nowrap">{fillRate}%</span>
    </div>
  );
}
