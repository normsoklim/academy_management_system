"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { ADMIN_PANEL, AdminStatCard } from "../components/AdminPage";
import { ExportButton, exportRows, PlainTable, type ReportColumn } from "../finance/ReportTable";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import { getLearningReport, type LearningReport as Report } from "./api";
import type { ReportFilters } from "./compute";
import { PeriodTable, ReportLoading } from "./ReportParts";

const percent = (value: number | null) => (value === null ? "-" : `${value}%`);

/** The Learning activity view of the Reports page (D59). */
export function LearningReport({ filters }: { filters: ReportFilters }) {
  const t = useTranslations("Admin.reports.learning");
  const { from, to, category, groupBy } = filters;
  const { data, error, retry } = useLoad([from, to, category, groupBy].join("|"), () =>
    getLearningReport(filters),
  );

  if (error !== undefined) return <LoadError message={t("loadError")} onRetry={retry} />;
  if (!data) return <ReportLoading label={t("loading")} />;

  const { summary, byPeriod, byCourse } = data;
  const count = (
    key: "activeLearners" | "lessonsFinished" | "quizTries" | "coursesFinished",
  ): ReportColumn<Report["byCourse"][number]> => ({
    header: t(`columns.${key}`),
    value: (r) => r[key],
    right: true,
  });
  const courseColumns: ReportColumn<Report["byCourse"][number]>[] = [
    {
      header: t("columns.course"),
      value: (r) => r.code,
      cell: (r) => (
        <>
          <span className="font-mono font-bold whitespace-nowrap">{r.code}</span>
          <span className="block text-[12px] text-admin-muted">{r.title}</span>
        </>
      ),
    },
    { header: t("columns.category"), value: (r) => r.category },
    count("activeLearners"),
    count("lessonsFinished"),
    count("quizTries"),
    { header: t("columns.quizPass"), value: (r) => percent(r.quizPassPercent), right: true },
    count("coursesFinished"),
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-5">
        {(
          ["activeLearners", "lessonsFinished", "quizTries", "quizPass", "coursesFinished"] as const
        ).map((key) => (
          <AdminStatCard
            key={key}
            label={t(`columns.${key}`)}
            value={key === "quizPass" ? percent(summary.quizPassPercent) : summary[key]}
            hint={t(`hints.${key}`)}
          />
        ))}
      </div>
      <PeriodTable
        title={t("period.title")}
        lead={t("period.lead")}
        empty={t("empty")}
        periodLabel={t("columns.period")}
        columns={(
          ["activeLearners", "lessonsFinished", "quizTries", "coursesFinished"] as const
        ).map((key) => ({ key, label: t(`columns.${key}`) }))}
        rows={byPeriod}
        groupBy={groupBy}
        filename="learning-by-period.csv"
      />
      <div className={cn(ADMIN_PANEL, "flex min-w-0 flex-col gap-3 p-4 md:px-6 md:py-5")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-admin-ink">{t("byCourse")}</h2>
          <ExportButton
            title={t("byCourse")}
            disabled={byCourse.length === 0}
            onClick={() =>
              exportRows(
                "learning-by-course.csv",
                [...courseColumns, { header: t("columns.title"), value: (r) => r.title }],
                byCourse,
              )
            }
          />
        </div>
        {byCourse.length === 0 ? (
          <p className="py-12 text-center text-sm text-admin-muted">{t("empty")}</p>
        ) : (
          <PlainTable
            caption={t("byCourse")}
            columns={courseColumns}
            rows={byCourse}
            rowKey={(r) => r.code}
          />
        )}
      </div>
    </>
  );
}
