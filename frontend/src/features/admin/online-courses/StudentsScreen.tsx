"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { DataTable } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";

import { ADMIN_BTN_OUTLINE, AdminPageHeader } from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../promotions/LoadError";
import { getCourseStudents, type StudentRow } from "./api";

const columnHelper = adminTable.createAppColumnHelper<StudentRow>();

// D59: everyone who has or had one online course, and how far they got.
export function StudentsScreen({ code }: { code: string }) {
  const t = useTranslations("Admin.onlineStudents");
  const load = useLoad(code, () => getCourseStudents(code));

  const columns = columnHelper.columns([
    columnHelper.accessor((s) => `${s.name} ${s.studentId}`, {
      id: "student",
      header: t("columns.student"),
      cell: ({ row: { original: s } }) => (
        <div className="min-w-44">
          <Link
            href={`/admin/online-courses/${code}/students/${s.studentId}`}
            className="rounded-sm font-semibold text-admin-ink outline-none hover:text-admin-brand hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20"
          >
            {s.name}
          </Link>
          <p className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-admin-muted">
            {s.studentId}
          </p>
        </div>
      ),
    }),
    columnHelper.accessor((s) => (s.steps ? s.stepsDone / s.steps : 0), {
      id: "progress",
      header: t("columns.progress"),
      sortFn: "basic",
      enableGlobalFilter: false,
      cell: ({ row: { original: s } }) => (
        <div className="w-32">
          <p className="tabular-nums">{t("progress", { done: s.stepsDone, total: s.steps })}</p>
          <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-admin-line">
            <div
              className="h-full rounded-full bg-admin-ink"
              style={{ width: `${s.steps ? (s.stepsDone / s.steps) * 100 : 0}%` }}
            />
          </div>
        </div>
      ),
    }),
    // Undefined, not null, so that the table can keep empty values last both ways.
    columnHelper.accessor((s) => s.completedAt ?? undefined, {
      id: "finished",
      header: t("columns.finished"),
      sortFn: "text",
      sortUndefined: "last",
      enableGlobalFilter: false,
      cell: ({ row: { original: s } }) => (
        <span className="whitespace-nowrap">
          {s.completedAt ? formatCourseDate(s.completedAt) : t("notFinished")}
        </span>
      ),
    }),
    columnHelper.accessor((s) => s.lastActiveAt ?? undefined, {
      id: "lastActive",
      header: t("columns.lastActive"),
      sortFn: "text",
      sortUndefined: "last",
      enableGlobalFilter: false,
      cell: ({ row: { original: s } }) => (
        <span className="whitespace-nowrap">
          {s.lastActiveAt ? formatCourseDate(s.lastActiveAt) : t("notRecorded")}
        </span>
      ),
    }),
  ]);

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("title")}
        subtitle={t("subtitle", { code })}
        actions={
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <Link href={`/admin/online-courses/${code}/results`}>{t("back")}</Link>
          </Button>
        }
      />
      {load.error === 404 ? (
        <LoadError title={t("notFoundTitle")} text={t("notFoundText")} retry={t("retry")} />
      ) : load.error !== undefined ? (
        <LoadError
          title={t("loadErrorTitle")}
          text={t("loadErrorText")}
          retry={t("retry")}
          onRetry={load.retry}
        />
      ) : (
        <DataTable
          data={load.data ?? []}
          columns={columns}
          getRowId={(s) => s.studentId}
          caption={t("title")}
          searchPlaceholder={t("searchPlaceholder")}
          emptyMessage={t("empty")}
          isLoading={!load.data}
          hideExport
        />
      )}
    </section>
  );
}
