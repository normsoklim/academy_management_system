"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { DataTable } from "@/components/admin/DataTable";
import { setQuery } from "@/components/admin/query";
import { adminTable } from "@/components/admin/table";
import { CATEGORY_STYLE } from "@/components/ui/category-badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_CELL_LINK,
  ADMIN_PANEL,
  AdminPageHeader,
  FilterPill,
} from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { getStudioCourses, type StudioCourse, type StudioState } from "./api";
import { ReviewDialogBody, ReviewPanel, type Decision } from "./ReviewPanel";

const STATUSES: StudioState[] = ["live", "in_review", "editing"];
const STATE_TEXT: Record<StudioState, string> = {
  live: "text-[#166534]",
  in_review: "text-admin-warn-text",
  editing: "text-[#0369a1]",
};
const columnHelper = adminTable.createAppColumnHelper<StudioCourse>();
const link = cn(ADMIN_CELL_LINK, "inline-flex min-h-11 min-w-11 items-center justify-center");
// The table's headings do not wrap by themselves, and these two are long.
const wrapped = (text: string) => (
  <span className="inline-block max-w-28 text-left whitespace-normal">{text}</span>
);
const percentCell = (value: number | undefined) => (
  <span className="tabular-nums">{value === undefined ? "-" : `${value}%`}</span>
);

// P3.0-07i: the online courses, and the changes waiting for review (D42).
export function CoursesScreen() {
  const t = useTranslations("Admin.onlineCourses");
  const params = useSearchParams();
  const status = STATUSES.find((s) => s === params.get("status"));
  const list = useLoad("studio-courses", () => getStudioCourses().then((r) => r.courses));
  const courses = list.data;
  // The target stays set while the dialog fades out, so its content does not vanish first.
  const [target, setTarget] = useState<{ course: StudioCourse; decision: Decision }>();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<{
    key: "approved" | "sentBack" | "decided";
    course: string;
  }>();
  const busy = useRef(false);
  const done = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  function close(key: "approved" | "sentBack" | "decided", course: string) {
    done.current = true;
    setNotice({ key, course });
    setOpen(false);
  }

  const columns = columnHelper.columns([
    columnHelper.accessor((c) => `${c.title} ${c.code} ${c.trainer.name}`, {
      id: "course",
      header: t("columns.course"),
      cell: ({ row: { original: c } }) => (
        <div className="flex min-w-56 items-center gap-3">
          <span
            className={cn(
              "flex h-10 w-12 shrink-0 items-center justify-center rounded-[10px] text-[13px] font-bold text-white",
              CATEGORY_STYLE[c.category].cover,
            )}
          >
            {c.category}
          </span>
          <div className="min-w-0">
            <p className="font-bold">{c.title}</p>
            <p className="text-[12px] text-admin-muted">{c.trainer.name}</p>
          </div>
        </div>
      ),
    }),
    columnHelper.accessor((c) => t(`state.${c.state}`), {
      id: "status",
      header: t("columns.status"),
      cell: ({ row: { original: c } }) => (
        <div className="min-w-40">
          <p className={cn("font-semibold", STATE_TEXT[c.state])}>{t(`state.${c.state}`)}</p>
          {c.canEdit && c.sentBack ? (
            <p className="mt-0.5 max-w-64 text-[12px] break-words text-destructive">
              {t("sentBackComment", { comment: c.sentBack.comment })}
            </p>
          ) : null}
        </div>
      ),
    }),
    columnHelper.accessor("learners", { header: t("columns.learners"), enableGlobalFilter: false }),
    columnHelper.accessor("finished", { header: t("columns.finished"), enableGlobalFilter: false }),
    // Undefined, not null, so that the table can keep empty values last both ways.
    columnHelper.accessor(
      (c) => (c.learners ? Math.round((c.finished / c.learners) * 100) : undefined),
      {
        id: "completion",
        header: () => wrapped(t("columns.completion")),
        cell: (info) => percentCell(info.getValue()),
        sortFn: "basic",
        sortUndefined: "last",
        enableGlobalFilter: false,
      },
    ),
    columnHelper.accessor((c) => c.averageQuizPercent ?? undefined, {
      id: "averageQuiz",
      header: () => wrapped(t("columns.averageQuiz")),
      cell: (info) => percentCell(info.getValue()),
      sortFn: "basic",
      sortUndefined: "last",
      enableGlobalFilter: false,
    }),
    columnHelper.display({
      id: "open",
      header: () => <span className="sr-only">{t("columns.open")}</span>,
      cell: ({ row: { original: c } }) => (
        <div className="flex justify-end gap-2 whitespace-nowrap">
          <Link
            href={`/admin/online-courses/${c.code}`}
            aria-label={t("editLabel", { course: c.title })}
            className={link}
          >
            {t("edit")}
          </Link>
          <Link
            href={`/admin/online-courses/${c.code}/results`}
            aria-label={t("resultsLabel", { course: c.title })}
            className={link}
          >
            {t("results")}
          </Link>
        </div>
      ),
    }),
  ]);

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />
      {notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold break-words text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t(`notice.${notice.key}`, { course: notice.course })}
        </p>
      ) : null}

      {list.error !== undefined ? (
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
            className={cn("mt-5 h-11", ADMIN_BTN_OUTLINE)}
            onClick={list.retry}
          >
            <RefreshCwIcon aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      ) : (
        <>
          {courses
            ?.filter((c) => c.state === "in_review" && c.canReview)
            .map((course) => (
              <ReviewPanel
                key={course.code}
                course={course}
                onDecide={(decision, from) => {
                  opener.current = from;
                  done.current = false;
                  setTarget({ course, decision });
                  setOpen(true);
                }}
              />
            ))}
          <DataTable
            data={(courses ?? []).filter((c) => !status || c.state === status)}
            columns={columns}
            getRowId={(c) => c.code}
            caption={t("title")}
            searchPlaceholder={t("searchPlaceholder")}
            emptyMessage={t(status ? "emptyFiltered" : "empty")}
            isLoading={!courses}
            hideExport
            toolbar={
              <div
                role="group"
                aria-label={t("filter")}
                className="flex flex-wrap gap-1.5 [&>button]:h-11"
              >
                {([undefined, ...STATUSES] as const).map((key) => (
                  <FilterPill
                    key={key ?? "all"}
                    active={status === key}
                    count={courses?.filter((c) => !key || c.state === key).length}
                    onClick={() => setQuery({ status: key ?? "" })}
                  >
                    {t(key ? `filters.${key}` : "filters.all")}
                  </FilterPill>
                ))}
              </div>
            }
          />
        </>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy.current) setOpen(false);
        }}
      >
        <DialogContent
          closeLabel={t("close")}
          onCloseAutoFocus={(event) => {
            // Opened from state, not a DialogTrigger, so focus is put back here.
            event.preventDefault();
            (done.current ? noticeRef.current : opener.current)?.focus();
          }}
        >
          {target ? (
            <ReviewDialogBody
              course={target.course}
              decision={target.decision}
              onBusy={(value) => (busy.current = value)}
              onCancel={() => setOpen(false)}
              onDecided={(course) => {
                list.set((all) =>
                  all.map((c) => (c.code === course.code ? { ...course, changes: [] } : c)),
                );
                close(target.decision === "approve" ? "approved" : "sentBack", course.title);
              }}
              onStale={() => {
                list.refresh();
                close("decided", target.course.title);
              }}
              onFailed={list.refresh}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
