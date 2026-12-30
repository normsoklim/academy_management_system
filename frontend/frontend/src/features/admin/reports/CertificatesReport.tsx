"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { cn } from "@/lib/utils";

import { getCertificateReport, type CertificateReport } from "../certificates/api";
import { AdminStatCard } from "../components/AdminPage";
import type { CourseCategory } from "../courses/code";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import type { ReportFilters } from "./compute";
import { PeriodTable, ReportLoading } from "./ReportParts";

type Row = CertificateReport["byCourse"][number];
const columnHelper = adminTable.createAppColumnHelper<Row>();

/** The Certificates view of the Reports page (P2.5-14). */
export function CertificatesReport({ filters }: { filters: ReportFilters }) {
  const t = useTranslations("Admin.reports.certificates");
  const { from, to, category, groupBy } = filters;
  const { data, error, retry } = useLoad([from, to, category, groupBy].join("|"), () =>
    getCertificateReport(filters),
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((c) => `${c.courseCode} ${c.courseTitle}`, {
          id: "course",
          header: t("columns.course"),
          cell: ({ row: { original: c } }) => (
            <div className="min-w-0">
              <p className="font-mono text-[12px] font-bold whitespace-nowrap">{c.courseCode}</p>
              <p className="mt-0.5 text-[12px] text-admin-muted">{c.courseTitle}</p>
            </div>
          ),
        }),
        columnHelper.accessor("category", {
          header: t("columns.category"),
          enableGlobalFilter: false,
          cell: (info) => {
            const style = CATEGORY_STYLE[info.getValue() as CourseCategory];
            return (
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold",
                  style?.soft,
                  style?.text,
                )}
              >
                {info.getValue()}
              </span>
            );
          },
        }),
        columnHelper.accessor("issued", {
          header: t("columns.issued"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor("revoked", {
          header: t("columns.revoked"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
      ]),
    [t],
  );
  const csvColumns = useMemo<CsvColumn<Row>[]>(
    () => [
      { header: t("csv.code"), value: (c) => c.courseCode },
      { header: t("csv.title"), value: (c) => c.courseTitle },
      { header: t("columns.category"), value: (c) => c.category },
      { header: t("columns.issued"), value: (c) => c.issued },
      { header: t("columns.revoked"), value: (c) => c.revoked },
    ],
    [t],
  );

  if (error !== undefined) return <LoadError message={t("loadError")} onRetry={retry} />;
  if (!data) return <ReportLoading label={t("loading")} />;

  const { summary, byPeriod, byCourse } = data;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={t("summary.issued")}
          value={summary.issued}
          hint={t("summary.issuedHint")}
        />
        <AdminStatCard
          label={t("summary.revoked")}
          value={summary.revoked}
          hint={t("summary.revokedHint")}
        />
        <AdminStatCard
          label={t("summary.token")}
          value={summary.lookupsByToken}
          hint={t("summary.tokenHint")}
        />
        <AdminStatCard
          label={t("summary.number")}
          value={summary.lookupsByNumber}
          hint={t("summary.numberHint")}
        />
      </div>
      {/* With nothing in the period, the course table below carries the one empty message. */}
      {byPeriod.length > 0 ? (
        <PeriodTable
          title={t("period.title")}
          lead={t("period.lead")}
          periodLabel={t("columns.period")}
          columns={[
            { key: "issued", label: t("columns.issued") },
            { key: "revoked", label: t("columns.revoked") },
          ]}
          rows={byPeriod}
          groupBy={groupBy}
          filename="certificates-by-period.csv"
        />
      ) : null}
      <DataTable
        toolbar={
          <div className="max-w-xl">
            <h2 className="text-lg font-bold text-admin-ink">{t("course.title")}</h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">{t("course.lead")}</p>
          </div>
        }
        data={byCourse}
        columns={columns}
        csvColumns={csvColumns}
        caption={t("course.title")}
        searchPlaceholder={t("searchPlaceholder")}
        emptyMessage={t("empty")}
        exportFilename="certificates-by-course.csv"
        getRowId={(c) => c.courseCode}
      />
    </>
  );
}
