"use client";

import { CheckCircle2Icon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_CELL_LINK,
  AdminPageHeader,
} from "@/features/admin/components/AdminPage";
import { formatCents } from "@/lib/api/phase2";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

import { getReconciliations, type Reconciliation } from "./api";
import { formatDay, LoadError, NOTICE } from "./parts";
import { UploadDialog } from "./UploadDialog";
import { useLoad } from "./useLoad";

const columnHelper = adminTable.createAppColumnHelper<Reconciliation>();
const href = (r: Reconciliation) => `/admin/payments/reconciliation/${encodeURIComponent(r.id)}`;

export function ReconciliationScreen() {
  const t = useTranslations("Admin");
  const tList = useTranslations("Admin.finance.list");
  const { user } = useSession();
  const canManage = Boolean(user && can(user.role, "finance.manage"));
  const { state, retry, setData } = useLoad("reconciliations", getReconciliations);
  const [open, setOpen] = useState(false);
  const [uploaded, setUploaded] = useState<Reconciliation | null>(null);
  const uploadedNow = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("from", {
          header: tList("columns.period"),
          cell: ({ row }) => (
            <NextLink href={href(row.original)} className={ADMIN_CELL_LINK}>
              {formatDay(row.original.from)} – {formatDay(row.original.to)}
            </NextLink>
          ),
        }),
        columnHelper.accessor((r) => `${r.fileName} ${r.uploadedBy.name}`, {
          id: "file",
          header: tList("columns.file"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-semibold break-all">{row.original.fileName}</p>
              <p className="mt-0.5 text-[11px] text-admin-muted">
                {row.original.uploadedBy.name} · {formatDay(row.original.uploadedAt)}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("matchedCount", { header: tList("columns.matched") }),
        columnHelper.accessor("mismatchCount", { header: tList("columns.mismatches") }),
        columnHelper.accessor("openCount", {
          header: tList("columns.open"),
          cell: (info) => (
            <StatusBadge tone={info.getValue() ? "warning" : "success"}>
              {info.getValue() ? tList("open", { count: info.getValue() }) : tList("allResolved")}
            </StatusBadge>
          ),
        }),
        columnHelper.accessor("ourTotalCents", {
          header: tList("columns.ourTotal"),
          cell: (info) => <span className="tabular-nums">{formatCents(info.getValue())}</span>,
        }),
        columnHelper.accessor("providerTotalCents", {
          header: tList("columns.providerTotal"),
          cell: (info) => <span className="tabular-nums">{formatCents(info.getValue())}</span>,
        }),
      ]),
    [tList],
  );

  const csvColumns = useMemo<CsvColumn<Reconciliation>[]>(
    () => [
      { header: tList("columns.period"), value: (r) => `${r.from} - ${r.to}` },
      { header: tList("columns.file"), value: (r) => r.fileName },
      { header: tList("columns.uploaded"), value: (r) => formatDay(r.uploadedAt) },
      { header: tList("columns.matched"), value: (r) => r.matchedCount },
      { header: tList("columns.mismatches"), value: (r) => r.mismatchCount },
      { header: tList("columns.open"), value: (r) => r.openCount },
      { header: tList("columns.ourTotal"), value: (r) => r.ourTotalCents / 100 },
      { header: tList("columns.providerTotal"), value: (r) => r.providerTotalCents / 100 },
    ],
    [tList],
  );

  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("sectionTabs.reconciliation")}
        subtitle={tList("subtitle")}
        actions={
          <>
            {controls}
            {canManage && (
              <Button
                ref={buttonRef}
                type="button"
                className={ADMIN_BTN_PRIMARY}
                onClick={() => {
                  uploadedNow.current = false;
                  setOpen(true);
                }}
              >
                {tList("upload")}
              </Button>
            )}
          </>
        }
      />
      {uploaded && (
        <p ref={noticeRef} tabIndex={-1} role="status" className={NOTICE}>
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
          {tList("uploaded", {
            file: uploaded.fileName,
            matched: uploaded.matchedCount,
            mismatches: uploaded.mismatchCount,
          })}
          <NextLink href={href(uploaded)} className="underline">
            {tList("view")}
          </NextLink>
        </p>
      )}
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      {state.status === "error" ? (
        <>
          {header()}
          <LoadError onRetry={retry} />
        </>
      ) : (
        <DataTable
          header={header}
          data={state.status === "ready" ? state.data : []}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tList("caption")}
          searchPlaceholder={tList("searchPlaceholder")}
          emptyMessage={tList("empty")}
          exportFilename="reconciliations.csv"
          getRowId={(r) => r.id}
        />
      )}
      {canManage && (
        <UploadDialog
          open={open}
          onOpenChange={setOpen}
          returnFocusRef={() => (uploadedNow.current ? noticeRef : buttonRef)}
          onUploaded={(reconciliation) => {
            uploadedNow.current = true;
            setUploaded(reconciliation);
            setData((list) => [reconciliation, ...list]);
            setOpen(false);
          }}
        />
      )}
    </section>
  );
}
