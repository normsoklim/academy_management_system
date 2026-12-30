"use client";

import { CheckCircle2Icon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { DataTable } from "@/components/admin/DataTable";
import { setQuery } from "@/components/admin/query";
import { adminTable } from "@/components/admin/table";
import { CATEGORY_CODES } from "@/components/ui/category-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import {
  deletePromotion,
  getPromotions,
  setPromotionEnabled,
  type Promotion,
  type PromotionState,
} from "./api";
import { LoadError } from "./LoadError";
import { PriceCheck } from "./PriceCheck";

const STATES = ["running", "scheduled", "disabled", "ended"] as const;
const TONE = {
  running: "success",
  scheduled: "info",
  disabled: "warning",
  ended: "neutral",
} as const satisfies Record<PromotionState, string>;

const columnHelper = adminTable.createAppColumnHelper<Promotion>();
const rowButton = cn(ADMIN_BTN_OUTLINE, "h-8 px-3 text-[12px]");

type Loaded = { attempt: number; promotions: Promotion[] | null };

export function AutomaticScreen() {
  const tp = useTranslations("Admin.promotions");
  const params = useSearchParams();
  const filter = STATES.find((s) => s === params.get("state"));
  const savedId = params.get("saved");
  const role = useSession().user?.role;
  const canManage = role ? can(role, "promotions.manage") : false;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  // Bumped after a change so the price check asks the API again.
  const [version, setVersion] = useState(0);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const deletedRef = useRef(false);

  useEffect(() => {
    let active = true;
    getPromotions().then(
      ({ promotions }) => active && setLoaded({ attempt, promotions }),
      (e) => active && errorStatus(e) !== 401 && setLoaded({ attempt, promotions: null }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const current = loaded?.attempt === attempt ? loaded : null;
  const all = current?.promotions ?? [];
  const loading = !current;
  const count = (state: PromotionState) => all.filter((p) => p.state === state).length;
  const saved = all.find((p) => p.id === savedId);
  const message = notice ?? (saved ? tp("notice.saved", { name: saved.name }) : null);

  useEffect(() => {
    if (message) noticeRef.current?.focus();
  }, [message]);

  // Takes a function so a slower request cannot bring back what a faster one removed.
  function replace(change: (list: Promotion[]) => Promotion[], text: string) {
    setLoaded((prev) =>
      prev?.promotions ? { ...prev, promotions: change(prev.promotions) } : prev,
    );
    setNotice(text);
    setFailed(null);
    setVersion((n) => n + 1);
  }

  async function toggle(p: Promotion) {
    setBusy(p.id);
    setFailed(null);
    try {
      const { promotion } = await setPromotionEnabled(p, !p.enabled);
      replace(
        (list) => list.map((x) => (x.id === p.id ? promotion : x)),
        tp(promotion.enabled ? "notice.resumed" : "notice.paused", { name: p.name }),
      );
    } catch (e) {
      if (errorStatus(e) !== 401) setFailed(tp("notice.failed", { name: p.name }));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteFailed(false);
    try {
      await deletePromotion(deleting.id);
      deletedRef.current = true;
      replace(
        (list) => list.filter((x) => x.id !== deleting.id),
        tp("notice.deleted", { name: deleting.name }),
      );
      setDeleting(null);
    } catch (e) {
      if (errorStatus(e) !== 401) setDeleteFailed(true);
    } finally {
      setDeletePending(false);
    }
  }

  const discount = (p: Promotion) => {
    if (p.type === "buy_one_get_one") return tp("freeCourse");
    if (p.type !== "group") return `${p.percentOff}%`;
    const percents = (p.tiers ?? []).map((tier) => tier.percentOff);
    const min = Math.min(...percents);
    const max = Math.max(...percents);
    return min === max ? `${min}%` : tp("range", { min, max });
  };
  const scope = (p: Promotion) =>
    p.categories.length === CATEGORY_CODES.length
      ? tp("allCourses")
      : [...p.categories, ...p.courseCodes].join(", ");

  const columns = columnHelper.columns([
    columnHelper.accessor((p) => `${p.name} ${tp(`type.${p.type}`)} ${scope(p)}`, {
      id: "name",
      header: tp("columns.promotion"),
      cell: ({ row: { original: p } }) => (
        <div className="max-w-60">
          <p className="text-[13px] font-bold text-admin-ink">{p.name}</p>
          <p className="mt-0.5 text-[12px] text-admin-muted">
            {tp(`type.${p.type}`)} · {scope(p)}
          </p>
        </div>
      ),
    }),
    columnHelper.accessor((p) => discount(p), {
      id: "discount",
      header: tp("columns.discount"),
      cell: (info) => (
        <span className="text-[15px] font-bold whitespace-nowrap">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor("startsAt", {
      header: tp("columns.dates"),
      enableGlobalFilter: false,
      cell: ({ row: { original: p } }) => (
        <span className="text-[#4c4944]">
          {tp("dates", { from: formatCourseDate(p.startsAt), to: formatCourseDate(p.endsAt) })}
        </span>
      ),
    }),
    columnHelper.accessor("usedCount", {
      header: tp("columns.used"),
      enableGlobalFilter: false,
      cell: ({ row: { original: p } }) => (
        <div className="min-w-20 text-[12px]">
          {p.maxUses === null
            ? tp("usedNoLimit", { used: p.usedCount })
            : tp("usedOf", { used: p.usedCount, max: p.maxUses })}
          {p.maxUses === null ? null : (
            <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-admin-line">
              <div
                className="h-full rounded-full bg-admin-ink"
                style={{ width: `${Math.min(100, (p.usedCount / p.maxUses) * 100)}%` }}
              />
            </div>
          )}
        </div>
      ),
    }),
    columnHelper.accessor("state", {
      header: tp("columns.status"),
      enableGlobalFilter: false,
      cell: (info) => (
        <StatusBadge tone={TONE[info.getValue()]}>{tp(`state.${info.getValue()}`)}</StatusBadge>
      ),
    }),
    columnHelper.accessor("id", {
      header: tp("columns.actions"),
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row: { original: p } }) =>
        canManage ? (
          <div className="flex gap-1.5">
            {p.state === "ended" && p.enabled ? null : (
              <Button
                type="button"
                variant="outline"
                className={rowButton}
                disabled={busy !== null}
                aria-label={tp(p.enabled ? "pauseName" : "resumeName", { name: p.name })}
                onClick={() => void toggle(p)}
              >
                {p.enabled ? tp("pause") : tp("resume")}
              </Button>
            )}
            <Button asChild variant="outline" className={rowButton}>
              <NextLink
                href={`/admin/promotions/${encodeURIComponent(p.id)}`}
                aria-label={tp("editName", { name: p.name })}
              >
                {tp("edit")}
              </NextLink>
            </Button>
            <Button
              type="button"
              variant="outline"
              className={cn(rowButton, "text-destructive")}
              aria-label={tp("deleteName", { name: p.name })}
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                deletedRef.current = false;
                setDeleteFailed(false);
                setDeleting(p);
              }}
            >
              {tp("delete")}
            </Button>
          </div>
        ) : null,
    }),
  ]);

  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={tp("automaticTitle")}
        subtitle={tp("subtitle")}
        actions={
          <>
            {controls}
            {canManage ? (
              <Button asChild>
                <NextLink href="/admin/promotions/new">{tp("new")}</NextLink>
              </Button>
            ) : null}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={tp("stats.running")}
          value={!current?.promotions ? "—" : count("running")}
          hint={tp("stats.runningHint")}
          tone="success"
        />
        <AdminStatCard
          label={tp("stats.scheduled")}
          value={!current?.promotions ? "—" : count("scheduled")}
          hint={tp("stats.scheduledHint")}
        />
        <AdminStatCard
          label={tp("stats.paused")}
          value={!current?.promotions ? "—" : count("disabled")}
          hint={tp("stats.pausedHint")}
          tone="warn"
        />
        <AdminStatCard
          label={tp("stats.uses")}
          value={!current?.promotions ? "—" : all.reduce((sum, p) => sum + p.usedCount, 0)}
          hint={tp("stats.usesHint")}
        />
      </div>
      {message ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {message}
        </p>
      ) : null}
      {failed ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          {failed}
        </p>
      ) : null}
    </>
  );

  if (current && !current.promotions) {
    return (
      <section className="flex flex-col gap-5">
        {header()}
        <LoadError
          title={tp("loadErrorTitle")}
          text={tp("loadErrorText")}
          retry={tp("retry")}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <DataTable
        header={header}
        data={filter ? all.filter((p) => p.state === filter) : all}
        columns={columns}
        getRowId={(p) => p.id}
        isLoading={loading}
        hideExport
        caption={tp("caption")}
        searchPlaceholder={tp("searchPlaceholder")}
        emptyMessage={filter ? tp("emptyFiltered") : tp("empty")}
        aside={<PriceCheck version={version} />}
        toolbar={
          <div role="group" aria-label={tp("filterLabel")} className="flex flex-wrap gap-1.5">
            <FilterPill active={!filter} count={all.length} onClick={() => setQuery({ state: "" })}>
              {tp("filterAll")}
            </FilterPill>
            {STATES.map((s) => (
              <FilterPill
                key={s}
                active={filter === s}
                count={count(s)}
                onClick={() => setQuery({ state: filter === s ? "" : s })}
              >
                {tp(`state.${s}`)}
              </FilterPill>
            ))}
          </div>
        }
      />
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent
          closeLabel={tp("deleteDialog.close")}
          onCloseAutoFocus={(event) => {
            // After a delete the row is gone and the notice takes focus.
            event.preventDefault();
            if (deletedRef.current) noticeRef.current?.focus();
            else triggerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{tp("deleteDialog.title")}</DialogTitle>
            <DialogDescription>
              {tp("deleteDialog.text", { name: deleting?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          {deleteFailed ? (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {tp("deleteDialog.failed")}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="cancel" autoFocus onClick={() => setDeleting(null)}>
              {tp("deleteDialog.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletePending}
              onClick={() => void remove()}
            >
              {tp("deleteDialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
