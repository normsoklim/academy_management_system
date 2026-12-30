"use client";

import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv, type CsvValue } from "@/components/admin/csv";
import { ADMIN_BTN_OUTLINE } from "@/features/admin/components/AdminPage";
import { cn } from "@/lib/utils";

export type ReportColumn<T> = {
  header: string;
  value: (row: T) => CsvValue;
  /** What the screen shows, when it differs from the CSV value. */
  cell?: (row: T) => ReactNode;
  right?: boolean;
};

export function exportRows<T>(filename: string, columns: ReportColumn<T>[], rows: T[]) {
  downloadCsv(
    filename,
    buildCsv(
      columns.map((c) => c.header),
      rows.map((row) => columns.map((c) => c.value(row))),
    ),
  );
}

export function PlainTable<T>({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: ReportColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  return (
    // Focusable so keyboard users can scroll a wide table.
    <div tabIndex={0} role="region" aria-label={caption} className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
          <tr className="border-b border-admin-border">
            {columns.map((c) => (
              <th
                key={c.header}
                scope="col"
                className={cn("px-2 py-2 font-bold", c.right && "text-right")}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-admin-line last:border-0">
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={cn(
                    "px-2 py-2",
                    c.right && "text-right whitespace-nowrap tabular-nums",
                  )}
                >
                  {c.cell ? c.cell(row) : c.value(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ExportButton({
  title,
  disabled,
  onClick,
}: {
  title: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("Admin.finance.report.tables");
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={onClick}
      aria-label={t("exportLabel", { title })}
      className={ADMIN_BTN_OUTLINE}
    >
      <DownloadIcon aria-hidden="true" />
      {t("export")}
    </Button>
  );
}
