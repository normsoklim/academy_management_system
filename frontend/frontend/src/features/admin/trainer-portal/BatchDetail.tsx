"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { Button } from "@/components/admin/button";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  DetailRow,
} from "../components/AdminPage";
import { getTrainerBatch } from "./api";
import { AttendanceSection } from "./AttendanceSection";
import { ResultsSection } from "./ResultsSection";
import { BatchBadge, formatSession, LoadError, useLoad } from "./shared";

export function BatchDetail({ id }: { id: string }) {
  const t = useTranslations("Admin");
  const tp = useTranslations("Admin.trainerPortal");
  const { data, error, retry, setData } = useLoad(id, () => getTrainerBatch(id));

  const back = (
    <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
      <NextLink href="/admin/my-batches">{tp("detail.back")}</NextLink>
    </Button>
  );

  if (!data) {
    return (
      <section className="flex flex-col gap-5">
        <AdminPageHeader title={t("nav.my-batches")} actions={back} />
        {error === undefined ? (
          <p role="status" className={cn(ADMIN_PANEL, "p-6 text-sm text-admin-muted")}>
            {tp("loading")}
          </p>
        ) : error === 404 ? (
          <p role="alert" className={cn(ADMIN_PANEL, "p-6 text-sm font-semibold")}>
            {tp("detail.notFound")}
          </p>
        ) : (
          <LoadError message={tp("detail.loadError")} onRetry={retry} />
        )}
      </section>
    );
  }

  const { batch, sessions, roster } = data;
  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={batch.code} subtitle={batch.courseTitle} actions={back} />

      <div className={cn(ADMIN_PANEL, "p-5")}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className={cn("font-mono font-bold", CATEGORY_STYLE[batch.category].text)}>
            {batch.category}
          </span>
          <BatchBadge status={batch.status} />
        </div>
        <dl>
          <DetailRow label={tp("detail.starts")}>{formatSession(batch.startsAt)}</DetailRow>
          <DetailRow label={tp("detail.ends")}>{formatSession(batch.endsAt)}</DetailRow>
          <DetailRow label={tp("detail.mode")}>{tp(`mode.${batch.mode}`)}</DetailRow>
          <DetailRow label={tp("detail.venue")}>{batch.venue}</DetailRow>
          {batch.meetingUrl ? (
            <DetailRow label={tp("detail.meeting")}>
              <a
                href={batch.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                {batch.meetingUrl}
              </a>
            </DetailRow>
          ) : null}
          <DetailRow label={tp("detail.seats")} strong>
            {batch.confirmedSeats}
          </DetailRow>
        </dl>
      </div>

      {/* Suspense because the attendance section reads the picked session from the URL. */}
      <Suspense>
        <AttendanceSection
          batch={batch}
          sessions={sessions}
          onSaved={(session) =>
            setData({ ...data, sessions: sessions.map((s) => (s.id === session.id ? session : s)) })
          }
        />
      </Suspense>

      {batch.assessment === "none" ? null : <ResultsSection batch={batch} />}

      <div className={cn(ADMIN_PANEL, "p-5")}>
        <h2 className="text-lg font-bold">{tp("roster.title")}</h2>
        {roster.length === 0 ? (
          <p className="mt-2 text-sm text-admin-muted">{tp("roster.empty")}</p>
        ) : (
          <ul className="mt-2">
            {roster.map((person) => (
              <li key={person.reference} className="border-t border-admin-line py-2.5">
                <p className="text-sm font-semibold break-words">{person.name}</p>
                <p className="text-[12px] break-words text-admin-muted">
                  {person.organization || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
