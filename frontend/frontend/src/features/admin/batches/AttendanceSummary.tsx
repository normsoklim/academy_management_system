"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";

import { ExportButton, exportRows, PlainTable, type ReportColumn } from "../finance/ReportTable";
import type { useLoad } from "../payments/useLoad";
import type { BatchAttendance } from "../trainer-portal/api";
import { formatSession, LoadError } from "../trainer-portal/shared";
import { LINK, PANEL } from "./parts";

/** Attendance per student in one batch (P2.5-03). Organization and every session's mark are in the CSV. */
export function AttendanceSummary({
  code,
  attendance: { data, error, retry },
}: {
  code: string;
  attendance: ReturnType<typeof useLoad<BatchAttendance>>;
}) {
  const t = useTranslations("Admin.batches.attendance");
  const tStatus = useTranslations("Admin.trainerPortal.attendance.status");
  type Row = BatchAttendance["rows"][number];
  const name: ReportColumn<Row> = {
    header: t("student"),
    value: (r) => r.name,
    cell: (r) => (
      <NextLink href={`/admin/students/${encodeURIComponent(r.studentId)}`} className={LINK}>
        {r.name}
      </NextLink>
    ),
  };
  const totals: ReportColumn<Row>[] = [
    { header: t("attended"), value: (r) => r.attended, right: true },
    { header: t("unmarked"), value: (r) => r.unmarked, right: true },
  ];
  const rate = (header: string): ReportColumn<Row> => ({
    header,
    value: (r) => r.attendanceRate ?? "",
    cell: (r) => <b>{r.attendanceRate === null ? "—" : `${r.attendanceRate}%`}</b>,
    right: true,
  });

  const exportCsv = ({ rows, sessions }: BatchAttendance) =>
    exportRows(
      `attendance-${code}.csv`,
      [
        { header: t("studentId"), value: (r) => r.studentId },
        name,
        { header: t("organization"), value: (r) => r.organization },
        ...sessions.map((s): ReportColumn<Row> => ({
          header: formatSession(s.startsAt),
          value: (r) => {
            const mark = r.marks[s.id];
            return mark ? tStatus(mark) : "";
          },
        })),
        ...totals,
        rate(t("ratePercent")),
      ],
      rows,
    );

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{t("title")}</h2>
          {data && data.attendanceRate !== null ? (
            <p className="mt-0.5 text-[13px] text-admin-muted">
              {t("lead", { rate: data.attendanceRate })}
            </p>
          ) : null}
        </div>
        <ExportButton
          title={t("title")}
          disabled={!data?.rows.length}
          onClick={() => data && exportCsv(data)}
        />
      </div>
      <div className="mt-3">
        {error !== undefined ? (
          <LoadError message={t("loadError")} onRetry={retry} />
        ) : !data ? (
          <p role="status" className="text-sm text-admin-muted">
            {t("loading")}
          </p>
        ) : data.rows.length === 0 ? (
          <p className="text-sm text-admin-muted">{t("empty")}</p>
        ) : data.attendanceRate === null ? (
          <p className="text-sm text-admin-muted">{t("notStarted")}</p>
        ) : (
          <PlainTable
            caption={t("title")}
            columns={[name, rate(t("rate")), ...totals]}
            rows={data.rows}
            rowKey={(r) => r.reference}
          />
        )}
      </div>
    </div>
  );
}
