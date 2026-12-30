"use client";

import { ArrowLeftIcon, CheckCircle2Icon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  ADMIN_BTN_OUTLINE,
  ADMIN_CELL_LINK,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
} from "@/features/admin/components/AdminPage";
import { formatCents } from "@/lib/api/phase2";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import { getReconciliation, type Mismatch } from "./api";
import { formatDay, LoadError, NOTICE } from "./parts";
import { ResolveDialog } from "./ResolveDialog";
import { useLoad } from "./useLoad";

const amount = (cents: number | null) => (cents === null ? "—" : formatCents(cents));

export function ReconciliationDetail({ id }: { id: string }) {
  const t = useTranslations("Admin");
  const tDetail = useTranslations("Admin.finance.detail");
  const tFinance = useTranslations("Admin.finance");
  const { user } = useSession();
  const canManage = Boolean(user && can(user.role, "finance.manage"));
  const { state, retry, setData } = useLoad(id, getReconciliation);
  const [picked, setPicked] = useState<Mismatch | null>(null);
  const [resolved, setResolved] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const resolvedNow = useRef(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const listRef = useRef<HTMLHeadingElement>(null);
  const data = state.status === "ready" ? state.data : null;
  const rec = data?.reconciliation;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("sectionTabs.reconciliation")}
        subtitle={
          rec &&
          tDetail("subtitle", {
            from: formatDay(rec.from),
            to: formatDay(rec.to),
            file: rec.fileName,
          })
        }
      />
      <NextLink
        href="/admin/payments/reconciliation"
        className={cn(ADMIN_CELL_LINK, "inline-flex w-fit items-center gap-1.5")}
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {tDetail("back")}
      </NextLink>

      {state.status === "error" ? (
        state.code === 404 ? (
          <div className={cn(ADMIN_PANEL, "p-6 md:p-8")}>
            <h2 className="text-lg font-bold">{tDetail("notFoundTitle")}</h2>
            <p className="mt-1 text-sm text-admin-muted">{tDetail("notFoundText")}</p>
          </div>
        ) : (
          <LoadError onRetry={retry} />
        )
      ) : !data || !rec ? (
        <div role="status" aria-label={tFinance("loading")} className="flex flex-col gap-5">
          <div className="h-28 animate-pulse rounded-xl bg-[#ebe8e3]" />
          <div className="h-64 animate-pulse rounded-xl bg-[#ebe8e3]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-5">
            <AdminStatCard label={tDetail("matched")} value={rec.matchedCount} tone="success" />
            <AdminStatCard label={tDetail("mismatches")} value={rec.mismatchCount} />
            <AdminStatCard
              label={tDetail("open")}
              value={rec.openCount}
              tone={rec.openCount ? "warn" : "default"}
            />
            <AdminStatCard label={tDetail("ourTotal")} value={formatCents(rec.ourTotalCents)} />
            <AdminStatCard
              label={tDetail("providerTotal")}
              value={formatCents(rec.providerTotalCents)}
            />
          </div>
          <p className="text-[12px] text-admin-muted">
            {tDetail("uploadedBy", {
              name: rec.uploadedBy.name,
              date: formatDay(rec.uploadedAt),
            })}
          </p>
          {resolved && (
            <p ref={noticeRef} tabIndex={-1} role="status" className={NOTICE}>
              <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
              {tDetail("resolved", { reference: resolved })}
            </p>
          )}
          <div className={cn(ADMIN_PANEL, "p-5 md:p-6")}>
            <h2 ref={listRef} tabIndex={-1} className="text-lg font-bold text-admin-ink">
              {tDetail("listTitle")}
            </h2>
            <p className="mt-0.5 text-[12px] text-admin-muted">{tDetail("listLead")}</p>
            {data.mismatches.length === 0 ? (
              <p className="mt-4 rounded-md border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
                {tDetail("empty")}
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 lg:grid-cols-2">
                {data.mismatches.map((m) => (
                  <li key={m.id} className="rounded-xl border border-admin-border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-bold">{tDetail(`kind.${m.kind}`)}</h3>
                      <StatusBadge tone={m.resolvedAt ? "success" : "warning"}>
                        {tDetail(m.resolvedAt ? "statusResolved" : "statusOpen")}
                      </StatusBadge>
                    </div>
                    <dl className="mt-3">
                      <DetailRow label={tDetail("reference")}>
                        <span className="font-mono">{m.providerReference ?? "—"}</span>
                      </DetailRow>
                      <DetailRow label={tDetail("ourAmount")} strong>
                        {amount(m.ourAmountCents)}
                      </DetailRow>
                      <DetailRow label={tDetail("providerAmount")} strong>
                        {amount(m.providerAmountCents)}
                      </DetailRow>
                      <DetailRow label={tDetail("date")}>{formatDay(m.occurredAt)}</DetailRow>
                    </dl>
                    {m.paymentId && (
                      <NextLink
                        href={`/admin/payments/${encodeURIComponent(m.paymentId)}`}
                        className={cn(ADMIN_CELL_LINK, "mt-2 inline-block")}
                      >
                        {tDetail("payment")}
                      </NextLink>
                    )}
                    {m.resolvedAt ? (
                      <div className="mt-3 text-[13px]">
                        <p className="break-words">{m.note}</p>
                        <p className="mt-1 text-[12px] text-admin-muted">
                          {tDetail("resolvedBy", {
                            name: m.resolvedBy?.name ?? "—",
                            date: formatDay(m.resolvedAt),
                          })}
                        </p>
                      </div>
                    ) : canManage ? (
                      <Button
                        type="button"
                        variant="outline"
                        className={cn("mt-3", ADMIN_BTN_OUTLINE)}
                        aria-label={tDetail("resolveLabel", {
                          reference: m.providerReference ?? m.id,
                        })}
                        onClick={(event) => {
                          triggerRef.current = event.currentTarget;
                          resolvedNow.current = false;
                          setPicked(m);
                        }}
                      >
                        {tDetail("resolve")}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ResolveDialog
            reconciliationId={id}
            mismatch={picked}
            onClose={() => setPicked(null)}
            returnFocusRef={() => {
              if (resolvedNow.current) return noticeRef.current;
              // The Resolve button is gone if someone else resolved it first.
              return triggerRef.current?.isConnected ? triggerRef.current : listRef.current;
            }}
            onStale={() => void getReconciliation(id).then((fresh) => setData(() => fresh), retry)}
            onResolved={(updated) => {
              resolvedNow.current = true;
              setData(({ reconciliation, mismatches }) => ({
                reconciliation: { ...reconciliation, openCount: reconciliation.openCount - 1 },
                mismatches: mismatches.map((m) => (m.id === updated.id ? updated : m)),
              }));
              setResolved(updated.providerReference ?? updated.id);
              setPicked(null);
            }}
          />
        </>
      )}
    </section>
  );
}
