"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { cn } from "@/lib/utils";

import { AdminStatCard } from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { BatchBadge, LoadError } from "../trainer-portal/shared";
import { getAttendanceReport, type AttendanceReport as Report } from "./api";
import type { ReportFilters } from "./compute";

type Row = Report["byBatch"][number];
const columnHelper = adminTable.createAppColumnHelper<Row>();

/** The Attendance view of the Reports page (P2.5-03). */
export function AttendanceReport({ filters }: { filters: ReportFilters }) {
  const t = useTranslations("Admin.reports.attendance");
  const tStatus = useTranslations("Admin.trainerPortal.status");
  const { from, to, category } = filters;
  const { data, error, retry } = useLoad([from, to, category].join("|"), () =>
    getAttendanceReport(filters),
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((b) => `${b.courseCode} ${b.courseTitle}`, {
          id: "batch",
          header: t("columns.batch"),
          cell: ({ row: { original: b } }) => (
            <div className="min-w-0">
              <NextLink
                href={`/admin/batches/${encodeURIComponent(b.batchId)}`}
                className="font-mono text-[12px] font-bold whitespace-nowrap text-admin-ink hover:text-admin-brand"
              >
                {b.courseCode}
              </NextLink>
              <p className="mt-0.5 text-[12px] text-admin-muted">{b.courseTitle}</p>
            </div>
          ),
        }),
        columnHelper.accessor("attendanceRate", {
          header: t("columns.rate"),
          enableGlobalFilter: false,
          cell: (info) => {
            const rate = info.getValue();
            return <b className="tabular-nums">{rate === null ? "—" : `${rate}%`}</b>;
          },
        }),
        columnHelper.accessor("category", {
          header: t("columns.category"),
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
        columnHelper.accessor("status", {
          header: t("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <BatchBadge status={info.getValue()} />,
        }),
        columnHelper.accessor("sessions", {
          header: t("columns.sessions"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor("participants", {
          header: t("columns.participants"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor("unmarked", {
          header: t("columns.unmarked"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
      ]),
    [t],
  );
  const csvColumns = useMemo<CsvColumn<Row>[]>(
    () => [
      { header: t("csv.code"), value: (b) => b.courseCode },
      { header: t("csv.title"), value: (b) => b.courseTitle },
      { header: t("columns.category"), value: (b) => b.category },
      { header: t("columns.status"), value: (b) => tStatus(b.status) },
      { header: t("columns.sessions"), value: (b) => b.sessions },
      { header: t("columns.participants"), value: (b) => b.participants },
      { header: t("columns.unmarked"), value: (b) => b.unmarked },
      { header: t("csv.rate"), value: (b) => b.attendanceRate ?? "" },
    ],
    [t, tStatus],
  );

  if (error !== undefined) return <LoadError message={t("loadError")} onRetry={retry} />;
  if (!data) {
    return (
      <div role="status" aria-label={t("loading")} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-[#ebe8e3]" />
      </div>
    );
  }

  const { summary, byBatch } = data;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={t("summary.rate")}
          value={summary.attendanceRate === null ? "—" : `${summary.attendanceRate}%`}
          hint={t("summary.rateHint", { count: summary.sessions })}
        />
        <AdminStatCard
          label={t("summary.attended")}
          value={summary.present + summary.late}
          hint={t("summary.attendedHint", { present: summary.present, late: summary.late })}
        />
        <AdminStatCard
          label={t("summary.missed")}
          value={summary.absent + summary.excused}
          hint={t("summary.missedHint", { absent: summary.absent, excused: summary.excused })}
        />
        <AdminStatCard
          label={t("summary.unmarked")}
          value={summary.unmarked}
          hint={t("summary.unmarkedHint")}
        />
      </div>
      <DataTable
        toolbar={
          <div className="max-w-xl">
            <h2 className="text-lg font-bold text-admin-ink">{t("title")}</h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">{t("lead")}</p>
          </div>
        }
        data={byBatch}
        columns={columns}
        csvColumns={csvColumns}
        caption={t("title")}
        searchPlaceholder={t("searchPlaceholder")}
        emptyMessage={t("empty")}
        exportFilename="attendance-by-batch.csv"
        getRowId={(b) => b.batchId}
      />
    </>
  );
}
