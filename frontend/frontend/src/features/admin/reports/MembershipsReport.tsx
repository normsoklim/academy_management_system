"use client";

import { useTranslations } from "next-intl";

import { AdminStatCard } from "../components/AdminPage";
import { getMembershipReport } from "../memberships/api";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import type { ReportFilters } from "./compute";
import { PeriodTable, ReportLoading } from "./ReportParts";

/** The Memberships view of the Reports page (P2.5-14). */
export function MembershipsReport({ filters }: { filters: ReportFilters }) {
  const t = useTranslations("Admin.reports.memberships");
  const { from, to, groupBy } = filters;
  const { data, error, retry } = useLoad([from, to, groupBy].join("|"), () =>
    getMembershipReport({ from, to, groupBy }),
  );

  if (error !== undefined) return <LoadError message={t("loadError")} onRetry={retry} />;
  if (!data) return <ReportLoading label={t("loading")} />;

  const { summary, byPeriod } = data;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={t("summary.active")}
          value={summary.active}
          hint={t("summary.activeHint")}
        />
        <AdminStatCard label={t("summary.new")} value={summary.new} hint={t("summary.newHint")} />
        <AdminStatCard
          label={t("summary.renewed")}
          value={summary.renewed}
          hint={t("summary.renewedHint")}
        />
        <AdminStatCard
          label={t("summary.expiring")}
          value={summary.expiringIn30Days}
          hint={t("summary.expiringHint")}
        />
      </div>
      <PeriodTable
        title={t("period.title")}
        lead={t("period.lead")}
        empty={t("empty")}
        periodLabel={t("columns.period")}
        columns={[
          { key: "new", label: t("columns.new") },
          { key: "renewed", label: t("columns.renewed") },
          { key: "cancelled", label: t("columns.cancelled") },
          { key: "expired", label: t("columns.expired") },
        ]}
        rows={byPeriod}
        groupBy={groupBy}
        filename="memberships-by-period.csv"
      />
    </>
  );
}
