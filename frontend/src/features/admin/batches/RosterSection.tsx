"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { StatusBadge } from "@/components/ui/status-badge";
import type { AdminRegistration } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import type { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import type { DialogBase } from "./ActionDialog";
import type { AdminBatch, OtherBatch } from "./api";
import { LINK, PANEL } from "./parts";
import { CancelEnrollment, MoveEnrollment } from "./RosterDialogs";

const TONE = { confirmed: "success", pending: "warning", cancelled: "neutral" } as const;
const MOVE_TARGETS = ["open", "closed", "running"];

export function RosterSection({
  batch,
  roster,
  otherBatches,
  locked,
  noticeRef,
  onDone,
}: {
  batch: AdminBatch;
  roster: ReturnType<typeof useLoad<{ registrations: AdminRegistration[] }>>;
  otherBatches: OtherBatch[];
  locked: boolean;
  noticeRef: DialogBase["noticeRef"];
  onDone: DialogBase["onDone"];
}) {
  const t = useTranslations("Admin.batches.roster");
  const tStatus = useTranslations("Admin.registrations.status");
  const [open, setOpen] = useState<{ type: "cancel" | "move"; person: AdminRegistration } | null>(
    null,
  );
  const rows = roster.data?.registrations;
  const targets = otherBatches.filter((b) => MOVE_TARGETS.includes(b.status));
  const dialog = { noticeRef, onDone, onClose: () => setOpen(null) };
  const cell = "border-t border-admin-line px-2 py-3 align-top";
  const columns = ["name", "contact", "organization", "status", "reference"] as const;

  function exportCsv() {
    downloadCsv(
      `roster-${batch.code}.csv`,
      buildCsv(
        [...columns.map((key) => t(`columns.${key}`)), t("columns.phone")],
        (rows ?? []).map((r) => [
          r.name,
          r.email,
          r.organization,
          tStatus(r.status),
          r.reference,
          r.phone,
        ]),
      ),
    );
  }

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t("title")}</h2>
        <Button
          type="button"
          variant="outline"
          className={ADMIN_BTN_OUTLINE}
          disabled={!rows?.length}
          onClick={exportCsv}
        >
          {t("export")}
        </Button>
      </div>
      {!locked && targets.length === 0 ? (
        <p className="mt-2 text-[13px] text-admin-muted">{t("noTargets")}</p>
      ) : null}
      {roster.error !== undefined ? (
        <div className="mt-3">
          <LoadError message={t("loadError")} onRetry={roster.retry} />
        </div>
      ) : !rows ? (
        <p role="status" className="mt-3 text-sm text-admin-muted">
          {t("loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-admin-muted">{t("empty")}</p>
      ) : (
        // Focusable so the keyboard can scroll the table; relative keeps its hidden text inside.
        <div
          role="region"
          aria-label={t("title")}
          tabIndex={0}
          className="relative mt-3 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
        >
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <caption className="sr-only">{t("title")}</caption>
            <thead>
              <tr className="text-left text-[11px] tracking-[0.8px] text-admin-muted uppercase">
                {columns.map((key) => (
                  <th key={key} scope="col" className="px-2 py-2.5 font-bold">
                    {t(`columns.${key}`)}
                  </th>
                ))}
                {locked ? null : (
                  <th scope="col" className="px-2 py-2.5">
                    <span className="sr-only">{t("columns.actions")}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.reference}>
                  <td className={cn(cell, "font-semibold")}>{r.name}</td>
                  <td className={cell}>
                    {r.email}
                    <span className="block text-admin-muted">{r.phone}</span>
                  </td>
                  <td className={cell}>{r.organization || "-"}</td>
                  <td className={cell}>
                    <StatusBadge tone={TONE[r.status]}>{tStatus(r.status)}</StatusBadge>
                  </td>
                  <td className={cn(cell, "whitespace-nowrap")}>
                    <NextLink
                      href={`/admin/registrations/${encodeURIComponent(r.reference)}`}
                      className={cn(LINK, "font-mono")}
                    >
                      {r.reference}
                    </NextLink>
                  </td>
                  {locked ? null : (
                    <td className={cn(cell, "whitespace-nowrap")}>
                      {r.status === "cancelled" ? null : (
                        <span className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className={ADMIN_BTN_OUTLINE}
                            disabled={targets.length === 0}
                            aria-label={t("moveName", { name: r.name })}
                            onClick={() => setOpen({ type: "move", person: r })}
                          >
                            {t("move")}
                          </Button>
                          <Button
                            type="button"
                            variant="cancel"
                            size="sm"
                            aria-label={t("cancelName", { name: r.name })}
                            onClick={() => setOpen({ type: "cancel", person: r })}
                          >
                            {t("cancel")}
                          </Button>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open?.type === "cancel" ? <CancelEnrollment {...dialog} person={open.person} /> : null}
      {open?.type === "move" ? (
        <MoveEnrollment {...dialog} person={open.person} targets={targets} />
      ) : null}
    </div>
  );
}
