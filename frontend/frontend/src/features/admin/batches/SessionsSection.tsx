"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/admin/button";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import { formatSession } from "../trainer-portal/shared";
import { ActionDialog, type DialogBase } from "./ActionDialog";
import { deleteSession, type AdminBatch, type Session } from "./api";
import { GenerateDialog } from "./GenerateDialog";
import { PANEL } from "./parts";
import { SessionDialog } from "./SessionDialog";

type Open = { type: "add" | "generate" } | { type: "edit" | "delete"; session: Session };

export function SessionsSection({
  batch,
  sessions,
  locked,
  noticeRef,
  onDone,
}: {
  batch: AdminBatch;
  sessions: Session[];
  locked: boolean;
  noticeRef: DialogBase["noticeRef"];
  onDone: DialogBase["onDone"];
}) {
  const t = useTranslations("Admin.batches.sessions");
  const [open, setOpen] = useState<Open | null>(null);
  const dialog = { noticeRef, onDone, onClose: () => setOpen(null) };
  const place = (own: string | null, shared: string | null) =>
    own ?? (shared ? t("batchValue", { value: shared }) : t("none"));

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t("title")}</h2>
        {locked ? null : (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className={ADMIN_BTN_OUTLINE}
              onClick={() => setOpen({ type: "generate" })}
            >
              {t("generate")}
            </Button>
            <Button type="button" onClick={() => setOpen({ type: "add" })}>
              {t("add")}
            </Button>
          </div>
        )}
      </div>
      {sessions.length === 0 ? (
        <p className="mt-2 text-sm text-admin-muted">{t("empty")}</p>
      ) : (
        <ul className="mt-3">
          {sessions.map((s) => {
            const when = t("when", {
              start: formatSession(s.startsAt),
              end: formatSession(s.endsAt),
            });
            return (
              <li
                key={s.id}
                className="flex flex-wrap items-start justify-between gap-3 border-t border-admin-line py-3"
              >
                <div className="min-w-0 text-[13px] break-words">
                  <p className="text-sm font-semibold">{when}</p>
                  {s.topic ? <p>{s.topic}</p> : null}
                  <p className="text-admin-muted">
                    {t("location", { value: place(s.location, batch.venue) })}
                  </p>
                  <p className="text-admin-muted">
                    {t("link", { value: place(s.meetingUrl, batch.meetingUrl) })}
                  </p>
                  {s.attendanceTaken ? <p className="font-semibold">{t("attendance")}</p> : null}
                </div>
                {locked ? null : (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={ADMIN_BTN_OUTLINE}
                      aria-label={t("editName", { when })}
                      onClick={() => setOpen({ type: "edit", session: s })}
                    >
                      {t("edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn(ADMIN_BTN_OUTLINE, "text-destructive")}
                      aria-label={t("deleteName", { when })}
                      onClick={() => setOpen({ type: "delete", session: s })}
                    >
                      {t("delete")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {open?.type === "add" ? <SessionDialog {...dialog} batch={batch} /> : null}
      {open?.type === "edit" ? (
        <SessionDialog {...dialog} batch={batch} session={open.session} />
      ) : null}
      {open?.type === "generate" ? <GenerateDialog {...dialog} batch={batch} /> : null}
      {open?.type === "delete" ? (
        <ActionDialog
          {...dialog}
          danger
          title={t("deleteTitle")}
          description={t("deleteText", { when: formatSession(open.session.startsAt) })}
          confirmLabel={t("deleteConfirm")}
          onConfirm={async () => {
            await deleteSession(batch.id, open.session.id);
            return { message: t("deleted") };
          }}
        />
      ) : null}
    </div>
  );
}
