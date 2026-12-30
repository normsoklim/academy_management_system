"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";

import { DataTable } from "@/components/admin/DataTable";
import { setQuery } from "@/components/admin/query";
import { adminTable } from "@/components/admin/table";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { cn } from "@/lib/utils";

import { ADMIN_PANEL, AdminPageHeader, FilterPill } from "../components/AdminPage";
import { getTrainerBatches, type TrainerBatch } from "./api";
import { BatchBadge, formatSession, LoadError, useLoad } from "./shared";

const FILTERS = ["running", "upcoming", "completed", "cancelled"] as const;
const groupOf = (batch: TrainerBatch) =>
  batch.status === "running" || batch.status === "completed" || batch.status === "cancelled"
    ? batch.status
    : "upcoming";

const columnHelper = adminTable.createAppColumnHelper<TrainerBatch>();

export function MyBatchesScreen() {
  const t = useTranslations("Admin");
  const tp = useTranslations("Admin.trainerPortal");
  const picked = useSearchParams().get("status");
  const filter = FILTERS.find((f) => f === picked);
  const { data, error, retry } = useLoad("batches", getTrainerBatches);
  const batches = useMemo(() => data?.batches ?? [], [data]);
  const visible = useMemo(
    () => batches.filter((b) => !filter || groupOf(b) === filter),
    [batches, filter],
  );
  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((b) => `${b.code} ${b.courseTitle}`, {
          id: "course",
          header: tp("list.course"),
        }),
      ]),
    [tp],
  );

  const header = (controls?: ReactNode) => (
    <AdminPageHeader
      title={t("nav.my-batches")}
      subtitle={tp("list.subtitle")}
      actions={controls}
    />
  );

  if (error !== undefined) {
    return (
      <section className="flex flex-col gap-5">
        {header()}
        <LoadError message={tp("list.loadError")} onRetry={retry} />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <DataTable
        header={header}
        data={visible}
        columns={columns}
        hideExport
        isLoading={!data}
        caption={tp("list.caption")}
        searchPlaceholder={tp("list.search")}
        emptyMessage={filter ? tp("list.emptyFiltered") : tp("list.empty")}
        getRowId={(b) => b.id}
        toolbar={
          <div role="group" aria-label={tp("list.filter")} className="flex flex-wrap gap-1.5">
            <FilterPill
              active={!filter}
              count={batches.length}
              onClick={() => setQuery({ status: "" })}
            >
              {tp("list.all")}
            </FilterPill>
            {FILTERS.map((f) => (
              <FilterPill
                key={f}
                active={filter === f}
                count={batches.filter((b) => groupOf(b) === f).length}
                onClick={() => setQuery({ status: filter === f ? "" : f })}
              >
                {tp(`list.groups.${f}`)}
              </FilterPill>
            ))}
          </div>
        }
        renderCard={(b) => (
          <article className={cn(ADMIN_PANEL, "relative flex h-full flex-col gap-2 p-5")}>
            <div className="flex items-center justify-between gap-3">
              <span
                className={cn("font-mono text-[13px] font-bold", CATEGORY_STYLE[b.category].text)}
              >
                {b.code}
              </span>
              <BatchBadge status={b.status} />
            </div>
            <h2 className="text-base leading-snug font-bold">
              {/* The stretched link makes the whole card the touch target. */}
              <NextLink
                href={`/admin/my-batches/${encodeURIComponent(b.id)}`}
                className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-admin-ink/30"
              >
                {b.courseTitle}
              </NextLink>
            </h2>
            <p className="text-[13px] text-admin-muted">
              {b.nextSession
                ? tp("list.next", { when: formatSession(b.nextSession.startsAt) })
                : tp("list.noNext")}
            </p>
            <p className="text-[13px] text-admin-muted">
              {tp("list.seats", { count: b.confirmedSeats })} ·{" "}
              {tp("list.sessions", { count: b.sessionCount })}
            </p>
          </article>
        )}
      />
    </section>
  );
}
