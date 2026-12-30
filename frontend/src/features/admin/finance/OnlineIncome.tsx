"use client";

import { useTranslations } from "next-intl";

import { ADMIN_PANEL } from "@/features/admin/components/AdminPage";
import { formatPeriodLabel } from "@/features/admin/reports/ReportCharts";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { getOnlineIncome, type IncomeRow, type OnlineIncome as Income } from "./api";
import { formatDay, LoadError } from "./parts";
import type { FinanceFilters } from "./report";
import { ExportButton, exportRows, PlainTable, type ReportColumn } from "./ReportTable";
import { useLoad } from "./useLoad";

type Props = Pick<FinanceFilters, "from" | "to" | "groupBy"> & { filtered: boolean };

/** Single online courses against the learning pass (D59). It loads apart from the main report. */
export function OnlineIncome({ from, to, groupBy, filtered }: Props) {
  const t = useTranslations("Admin.finance.online");
  const tFinance = useTranslations("Admin.finance");
  const { state, retry } = useLoad([from, to, groupBy].join("|"), () =>
    getOnlineIncome({ from, to, groupBy }),
  );

  return (
    <section aria-labelledby="online-income" className="flex min-w-0 flex-col gap-5">
      <div>
        <h2 id="online-income" className="text-lg font-bold text-admin-ink">
          {t("title")}
        </h2>
        <p className="mt-0.5 text-[12px] text-admin-muted">{t("lead")}</p>
        {filtered ? (
          <p className="mt-1 text-[12px] font-semibold text-admin-ink">{t("filterNote")}</p>
        ) : null}
      </div>
      {state.status === "error" ? (
        <LoadError onRetry={retry} />
      ) : state.status === "loading" ? (
        <div
          role="status"
          aria-label={tFinance("loading")}
          className="h-48 animate-pulse rounded-xl bg-[#ebe8e3]"
        />
      ) : state.data.byPeriod.length === 0 ? (
        <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
          {t("empty")}
        </p>
      ) : (
        <IncomeBody income={state.data} groupBy={groupBy} />
      )}
    </section>
  );
}

function IncomeBody({ income, groupBy }: { income: Income; groupBy: FinanceFilters["groupBy"] }) {
  const t = useTranslations("Admin.finance.online");
  const tCol = useTranslations("Admin.finance.report.columns");
  const { single, pass } = income;

  // CSV gets plain dollar numbers so spreadsheets can add them up.
  const money = <T,>(header: string, cents: (row: T) => number): ReportColumn<T> => ({
    header,
    value: (row) => cents(row) / 100,
    cell: (row) => formatCents(cents(row)),
    right: true,
  });

  type Product = IncomeRow & { name: string };
  const products: Product[] = [
    { ...single, name: t("single") },
    { ...pass, name: t("pass") },
    {
      name: t("total"),
      sold: single.sold + pass.sold,
      paidCents: single.paidCents + pass.paidCents,
      refundedCents: single.refundedCents + pass.refundedCents,
      netCents: single.netCents + pass.netCents,
      sharePercent: single.sharePercent === null ? null : 100,
    },
  ];
  const productColumns: ReportColumn<Product>[] = [
    { header: t("columns.product"), value: (r) => r.name },
    { header: t("columns.sold"), value: (r) => r.sold, right: true },
    money(t("columns.paid"), (r) => r.paidCents),
    money(tCol("refunded"), (r) => r.refundedCents),
    money(tCol("net"), (r) => r.netCents),
    {
      header: t("columns.share"),
      value: (r) => (r.sharePercent === null ? "-" : `${r.sharePercent}%`),
      right: true,
    },
  ];
  const periodColumns: ReportColumn<Income["byPeriod"][number]>[] = [
    {
      header: tCol("period"),
      value: (r) => r.period,
      cell: (r) => (groupBy === "day" ? formatDay(r.period) : formatPeriodLabel(r.period, groupBy)),
    },
    money(t("single"), (r) => r.singleNetCents),
    money(t("pass"), (r) => r.passNetCents),
  ];
  const courseColumns: ReportColumn<Income["byCourse"][number]>[] = [
    {
      header: tCol("course"),
      value: (r) => r.code,
      cell: (r) => (
        <>
          <span className="font-mono font-bold whitespace-nowrap">{r.code}</span>
          <span className="block text-[12px] text-admin-muted">{r.title}</span>
        </>
      ),
    },
    { header: t("columns.sold"), value: (r) => r.sold, right: true },
    money(tCol("net"), (r) => r.netCents),
  ];

  return (
    <>
      <Panel
        title={t("comparison")}
        filename="online-income.csv"
        columns={productColumns}
        rows={products}
        rowKey={(r) => r.name}
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel
          title={t("byPeriod")}
          filename="online-income-by-period.csv"
          columns={periodColumns}
          rows={income.byPeriod}
          rowKey={(r) => r.period}
        />
        <Panel
          title={t("byCourse")}
          empty={t("noCourses")}
          filename="online-income-by-course.csv"
          columns={courseColumns}
          csvColumns={[...courseColumns, { header: tCol("title"), value: (r) => r.title }]}
          rows={income.byCourse}
          rowKey={(r) => r.code}
        />
      </div>
    </>
  );
}

function Panel<T>({
  title,
  empty,
  filename,
  columns,
  csvColumns = columns,
  rows,
  rowKey,
}: {
  title: string;
  empty?: string;
  filename: string;
  columns: ReportColumn<T>[];
  csvColumns?: ReportColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  return (
    <div className={cn(ADMIN_PANEL, "flex min-w-0 flex-col gap-3 p-5 md:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-admin-ink">{title}</h3>
        <ExportButton
          title={title}
          disabled={rows.length === 0}
          onClick={() => exportRows(filename, csvColumns, rows)}
        />
      </div>
      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
          {empty}
        </p>
      ) : (
        <PlainTable caption={title} columns={columns} rows={rows} rowKey={rowKey} />
      )}
    </div>
  );
}
