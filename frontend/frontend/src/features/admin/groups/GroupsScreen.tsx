"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { setQuery } from "@/components/admin/query";
import { adminTable } from "@/components/admin/table";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminCourses } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import { getGroups, GROUP_STATUSES, type AdminGroupRegistration } from "./api";
import { GroupStatusBadge } from "./GroupStatusBadge";

type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; groups: AdminGroupRegistration[] };

const columnHelper = adminTable.createAppColumnHelper<AdminGroupRegistration>();

const href = (id: string) => `/admin/promotions/groups/${encodeURIComponent(id)}`;

export function GroupsScreen() {
  const tAdmin = useTranslations("Admin");
  const t = useTranslations("Admin.groups");
  const params = useSearchParams();
  const course = params.get("course") ?? "";
  const status = GROUP_STATUSES.find((s) => s === params.get("status")) ?? "";
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${course}#${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };
  const [courses, setCourses] = useState<{ code: string; title: string }[]>([]);

  useEffect(() => {
    let active = true;
    getGroups(course).then(
      (groups) => {
        if (active) setLoaded({ key: requestKey, status: "ready", groups });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [course, requestKey]);

  useEffect(() => {
    getAdminCourses().then(
      (body) => setCourses(body.courses.map(({ code, title }) => ({ code, title }))),
      () => undefined,
    );
  }, []);

  const groups = useMemo(
    () => (loaded?.key === requestKey && loaded.status === "ready" ? loaded.groups : []),
    [loaded, requestKey],
  );
  const visible = useMemo(
    () => groups.filter((g) => !status || g.status === status),
    [groups, status],
  );
  const count = (s: string) => groups.filter((g) => g.status === s).length;
  const options =
    course && !courses.some((c) => c.code === course)
      ? [{ code: course, title: "" }, ...courses]
      : courses;
  const loading = state.status !== "ready";

  const total = useMemo(
    () => (g: AdminGroupRegistration) => {
      if (g.totalCents !== null) return formatCents(g.totalCents);
      return g.status === "quote_requested" ? t("noPrice") : "—";
    },
    [t],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((g) => `${g.organizer.name} ${g.organizer.organization}`, {
          id: "organizer",
          header: t("columns.organizer"),
          cell: ({ row }) => (
            <button
              type="button"
              className="cursor-pointer rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
            >
              <span className="block text-[13px] font-bold text-admin-ink group-hover/row:text-admin-brand">
                {row.original.organizer.name}
              </span>
              <span className="mt-0.5 block text-[11px] text-admin-muted">
                {row.original.organizer.organization}
              </span>
            </button>
          ),
        }),
        columnHelper.accessor((g) => `${g.courseCode} ${g.courseTitle}`, {
          id: "course",
          header: t("columns.course"),
          cell: ({ row }) => (
            <div className="whitespace-nowrap" title={row.original.courseTitle}>
              <p className="font-mono text-[13px] font-bold">{row.original.courseCode}</p>
              <p className="mt-0.5 text-[12px] text-admin-muted">
                {formatCourseDate(row.original.startsAt)}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("attendeeCount", {
          header: t("columns.attendees"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor((g) => g.totalCents ?? -1, {
          id: "total",
          header: t("columns.total"),
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {total(row.original)}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: t("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <GroupStatusBadge status={info.getValue()} />,
        }),
      ]),
    [t, total],
  );

  const csvColumns = useMemo<CsvColumn<AdminGroupRegistration>[]>(
    () => [
      { header: t("columns.organizer"), value: (g) => g.organizer.name },
      { header: t("fields.organization"), value: (g) => g.organizer.organization },
      { header: t("fields.email"), value: (g) => g.organizer.email },
      { header: t("fields.phone"), value: (g) => g.organizer.phone },
      { header: t("columns.course"), value: (g) => g.courseCode },
      { header: t("columns.attendees"), value: (g) => g.attendeeCount },
      { header: t("columns.total"), value: total },
      { header: t("columns.status"), value: (g) => t(`status.${g.status}`) },
      { header: t("fields.received"), value: (g) => formatCourseDate(g.createdAt) },
    ],
    [t, total],
  );

  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={tAdmin("sectionTabs.groups")}
        subtitle={t("subtitle")}
        actions={controls}
      />
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {(["quote_requested", "awaiting_payment", "paid"] as const).map((s) => (
          <AdminStatCard
            key={s}
            label={t(`status.${s}`)}
            value={loading ? "—" : count(s)}
            hint={t(`hints.${s}`)}
            tone={s === "quote_requested" ? "warn" : s === "paid" ? "success" : "default"}
          />
        ))}
      </div>
    </>
  );

  if (state.status === "error") {
    return (
      <section className="flex flex-col gap-5">
        {header()}
        <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{t("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm text-admin-muted">{t("loadErrorText")}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={() => setAttempt((n) => n + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <DataTable
        header={header}
        detail={(g) => (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{t("panel.title")}</h2>
              <GroupStatusBadge status={g.status} />
            </div>
            <p className="mt-2.5 font-mono text-[15px] font-bold">{g.id}</p>
            <dl className="mt-3.5 border-b border-admin-line">
              <DetailRow label={t("columns.organizer")} strong>
                {g.organizer.name}
              </DetailRow>
              <DetailRow label={t("fields.organization")}>
                {g.organizer.organization || "—"}
              </DetailRow>
              <DetailRow label={t("fields.email")}>{g.organizer.email}</DetailRow>
              <DetailRow label={t("fields.phone")}>{g.organizer.phone}</DetailRow>
              <DetailRow label={t("columns.course")}>{g.courseTitle}</DetailRow>
              <DetailRow label={t("fields.batch")} strong>
                <span className="font-mono">{g.courseCode}</span>
              </DetailRow>
              <DetailRow label={t("columns.attendees")}>{g.attendeeCount}</DetailRow>
              <DetailRow label={t("columns.total")} strong>
                {total(g)}
              </DetailRow>
              <DetailRow label={t("fields.received")}>{formatCourseDate(g.createdAt)}</DetailRow>
            </dl>
            <Button asChild variant="outline" className={cn("mt-4 w-full", ADMIN_BTN_OUTLINE)}>
              <NextLink href={href(g.id)}>{t("panel.open")}</NextLink>
            </Button>
          </>
        )}
        data={visible}
        columns={columns}
        csvColumns={csvColumns}
        isLoading={loading}
        caption={t("caption")}
        searchPlaceholder={t("searchPlaceholder")}
        emptyMessage={course || status ? t("emptyFiltered") : t("empty")}
        exportFilename="group-registrations.csv"
        getRowId={(g) => g.id}
        toolbar={
          <fieldset className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
            <legend className="sr-only">{t("filters.legend")}</legend>
            <div className="flex flex-wrap items-center gap-1.5">
              <FilterPill
                active={!status}
                count={groups.length}
                onClick={() => setQuery({ status: "" })}
              >
                {t("filters.all")}
              </FilterPill>
              {GROUP_STATUSES.map((s) => (
                <FilterPill
                  key={s}
                  active={status === s}
                  count={count(s)}
                  onClick={() => setQuery({ status: status === s ? "" : s })}
                >
                  {t(`status.${s}`)}
                </FilterPill>
              ))}
            </div>
            <select
              aria-label={t("filters.course")}
              className={cn(
                controlClass,
                "h-9 w-auto max-w-56 rounded-[10px] bg-white px-3 text-[13px]",
              )}
              value={course}
              onChange={(e) => setQuery({ course: e.target.value })}
            >
              <option value="">{t("filters.allCourses")}</option>
              {options.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.title ? `${c.code} · ${c.title}` : c.code}
                </option>
              ))}
            </select>
          </fieldset>
        }
      />
    </section>
  );
}
