"use client";

import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv, type CsvValue } from "@/components/admin/csv";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";
import type { ReportGroupBy } from "./compute";
import { formatPeriodCell } from "./ReportCharts";

/** Placeholder for four stat cards and a table. */
export function ReportLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-[#ebe8e3]" />
    </div>
  );
}

/** A plain table of counts per period. Not a DataTable: that one takes over `q` and `page`. */
export function PeriodTable<K extends string>({
  title,
  lead,
  empty,
  periodLabel,
  columns,
  rows,
  groupBy,
  filename,
}: {
  title: string;
  lead: string;
  empty?: string;
  periodLabel: string;
  columns: { key: K; label: string }[];
  rows: ({ period: string } & Record<K, number>)[];
  groupBy: ReportGroupBy;
  filename: string;
}) {
  const t = useTranslations("Admin.table");

  function exportCsv() {
    const headers = [periodLabel, ...columns.map((c) => c.label)];
    const body: CsvValue[][] = rows.map((row) => [
      formatPeriodCell(row.period, groupBy),
      ...columns.map((c) => row[c.key]),
    ]);
    downloadCsv(filename, buildCsv(headers, body));
  }

  return (
    <div className={cn(ADMIN_PANEL, "p-4 md:px-6 md:py-5")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-lg font-bold text-admin-ink">{title}</h2>
          <p className="mt-0.5 text-[12px] text-admin-muted">{lead}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={rows.length === 0}
          onClick={exportCsv}
          className={cn("h-11 px-3.5 text-[13px]", ADMIN_BTN_OUTLINE)}
        >
          <DownloadIcon aria-hidden="true" />
          {t("export")}
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-admin-muted">{empty}</p>
      ) : (
        <div className="relative mt-3.5 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <caption className="sr-only">{title}</caption>
            <thead className="border-b border-admin-border text-[11px] tracking-[0.07em] text-admin-muted uppercase">
              <tr>
                <th scope="col" className="px-2 py-3 font-bold">
                  {periodLabel}
                </th>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className="px-2 py-3 text-right font-bold">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.period} className="border-b border-admin-line last:border-0">
                  <th scope="row" className="px-2 py-3 font-medium whitespace-nowrap">
                    {formatPeriodCell(row.period, groupBy)}
                  </th>
                  {columns.map((c) => (
                    <td key={c.key} className="px-2 py-3 text-right tabular-nums">
                      {row[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
