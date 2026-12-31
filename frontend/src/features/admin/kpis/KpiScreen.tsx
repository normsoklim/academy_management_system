"use client";

import { ArrowDownIcon, ArrowUpIcon, DownloadIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { setQuery } from "@/components/admin/query";
import { formatCents } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_CELL_LINK,
  ADMIN_PANEL,
  AdminPageHeader,
  FilterPill,
} from "../components/AdminPage";
import { controlClass } from "../courses/CourseParts";
import { formatDay } from "../finance/parts";
import { reportPresets } from "../reports/compute";
import { ReportLoading } from "../reports/ReportParts";
import { LoadError, useLoad } from "../trainer-portal/shared";
import { getKpiReports } from "./api";
import { buildKpis, change, parseRange, rangeBefore, type Kpi, type Measure } from "./compute";

const smallControl = cn(controlClass, "h-11 w-auto rounded-[10px] bg-white px-3 text-[13px]");

/** The KPI dashboard (P4.1, D63): read-only, from the numbers of the existing reports. */
export function KpiScreen() {
  const t = useTranslations("Admin");
  const tKpi = useTranslations("Admin.kpis");
  const tPresets = useTranslations("Admin.reports.filters.presets");
  const searchParams = useSearchParams();
  const range = parseRange(searchParams);
  const before = rangeBefore(range);
  const { data, error, retry } = useLoad(`${range.from}|${range.to}`, async () => {
    const [now, earlier] = await Promise.all([
      getKpiReports(range, features),
      getKpiReports(before, features),
    ]);
    return buildKpis(now, earlier, range);
  });

  function exportCsv(kpis: Kpi[]) {
    const plain = (value: number | null | undefined, unit: Measure["unit"]) =>
      value === null || value === undefined ? "" : unit === "cents" ? value / 100 : value;
    downloadCsv(
      `kpis-${range.from}-${range.to}.csv`,
      buildCsv(
        [
          tKpi("csv.kpi"),
          tKpi("csv.measure"),
          tKpi("csv.unit"),
          `${range.from} - ${range.to}`,
          `${tKpi("csv.before")}: ${before.from} - ${before.to}`,
        ],
        kpis.flatMap((kpi) =>
          kpi.measures.map((m) => [
            tKpi(`titles.${kpi.key}`),
            tKpi(`measures.${m.key}` as "measures.net"),
            tKpi(`units.${m.unit}`),
            plain(m.now, m.unit),
            plain(m.before, m.unit),
          ]),
        ),
      ),
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.kpis")}
        subtitle={t("sections.kpis")}
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={!data}
            onClick={() => data && exportCsv(data)}
            className={ADMIN_BTN_OUTLINE}
          >
            <DownloadIcon aria-hidden="true" />
            {tKpi("export")}
          </Button>
        }
      />

      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <legend className="sr-only">{tKpi("filters.legend")}</legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {reportPresets().map(({ key, from }) => (
            <FilterPill
              key={key}
              active={range.from === from && !searchParams.get("to")}
              onClick={() => setQuery({ from, to: "" })}
            >
              {tPresets(key)}
            </FilterPill>
          ))}
        </div>
        {(["from", "to"] as const).map((key) => (
          <label
            key={key}
            className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted"
          >
            {tKpi(`filters.${key}`)}
            <input
              type="date"
              className={smallControl}
              // The URL first: a year that is still being typed must stay in the field.
              value={searchParams.get(key) || range[key]}
              min={key === "to" ? range.from : undefined}
              max={key === "from" ? range.to : undefined}
              onChange={(e) => setQuery({ [key]: e.target.value })}
            />
          </label>
        ))}
      </fieldset>
      <p role="status" className="text-[13px] text-admin-muted">
        {tKpi("range", {
          from: formatDay(range.from),
          to: formatDay(range.to),
          beforeFrom: formatDay(before.from),
          beforeTo: formatDay(before.to),
        })}
      </p>

      {error !== undefined ? (
        <LoadError message={tKpi("loadError")} onRetry={retry} />
      ) : !data ? (
        <ReportLoading label={tKpi("loading")} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {data.map((kpi) => (
            <KpiCard key={kpi.key} kpi={kpi} />
          ))}
        </ul>
      )}
    </section>
  );
}

function KpiCard({ kpi }: { kpi: Kpi }) {
  const t = useTranslations("Admin.kpis");
  const title = t(`titles.${kpi.key}`);
  const [headline, ...details] = kpi.measures;
  const format = (value: number | null, unit: Measure["unit"]) => {
    if (value === null) return t("noData");
    if (unit === "cents") return formatCents(value);
    return unit === "percent" ? `${value}%` : value.toLocaleString("en-US");
  };
  const moved = change(headline);
  const size = (value: number) =>
    headline.unit === "percent" ? t("points", { value }) : `${value.toLocaleString("en-US")}%`;

  return (
    <li className={cn(ADMIN_PANEL, "flex min-w-0 flex-col rounded-[18px] px-[22px] py-5")}>
      <h2 className="text-[14px] font-bold text-admin-ink">{title}</h2>
      <p className="mt-1.5 text-[32px] leading-tight font-bold text-admin-ink">
        {format(headline.now, headline.unit)}
      </p>
      {headline.before === undefined ? null : (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-admin-muted">
          {moved === null ? null : (
            <span className="inline-flex items-center gap-1 font-semibold text-admin-ink">
              {moved > 0 ? <ArrowUpIcon aria-hidden="true" className="size-3.5" /> : null}
              {moved < 0 ? <ArrowDownIcon aria-hidden="true" className="size-3.5" /> : null}
              {moved === 0
                ? t("same")
                : t(moved > 0 ? "up" : "down", { change: size(Math.abs(moved)) })}
            </span>
          )}
          <span>{t("before", { value: format(headline.before, headline.unit) })}</span>
        </p>
      )}
      <p className="mt-1 text-[12px] leading-snug text-admin-muted">{t(`hints.${kpi.key}`)}</p>
      {details.length > 0 ? (
        <dl className="mt-3 border-t border-admin-line pt-2">
          {details.map((m) => (
            <div key={m.key} className="flex justify-between gap-3 py-1 text-[13px]">
              <dt className="text-admin-muted">{t(`measures.${m.key}` as "measures.net")}</dt>
              <dd className="font-semibold text-admin-ink tabular-nums">{format(m.now, m.unit)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {kpi.href ? (
        <NextLink
          href={kpi.href}
          aria-label={t("openLabel", { kpi: title })}
          className={cn(ADMIN_CELL_LINK, "mt-auto w-fit pt-3")}
        >
          {t("open")}
        </NextLink>
      ) : null}
    </li>
  );
}
