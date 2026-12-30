"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { Suspense, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import { getAdminRegistrations } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, AdminPageHeader, DetailRow } from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { getBatchAttendance } from "../trainer-portal/api";
import { AttendanceSection } from "../trainer-portal/AttendanceSection";
import { ResultsSection } from "../trainer-portal/ResultsSection";
import { BatchBadge, formatSession, LoadError } from "../trainer-portal/shared";
import { AttendanceSummary } from "./AttendanceSummary";
import { getBatch } from "./api";
import { DetailsForm } from "./DetailsForm";
import { CapacityBar, PANEL, Warnings, type Notice } from "./parts";
import { RosterSection } from "./RosterSection";
import { SessionsSection } from "./SessionsSection";
import { StatusActions } from "./StatusActions";
import { TrainersSection } from "./TrainersSection";

export function BatchDetailScreen({ id }: { id: string }) {
  const t = useTranslations("Admin");
  const tb = useTranslations("Admin.batches");
  const detail = useLoad(id, () => getBatch(id));
  const code = detail.data?.batch.code;
  const roster = useLoad(code ?? "", () =>
    // Waits for the code; an empty filter would list every registration.
    code ? getAdminRegistrations({ course: code }) : new Promise<never>(() => {}),
  );
  const attendance = useLoad(id, () => getBatchAttendance(id));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [changes, setChanges] = useState(0);
  const noticeRef = useRef<HTMLDivElement>(null);

  const back = (
    <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
      <NextLink href="/admin/courses?view=batches">{tb("detail.back")}</NextLink>
    </Button>
  );

  if (!detail.data) {
    return (
      <section className="flex flex-col gap-5">
        <AdminPageHeader title={t("nav.batches")} actions={back} />
        {detail.error === undefined ? (
          <p role="status" className={cn(PANEL, "text-sm text-admin-muted")}>
            {tb("loading")}
          </p>
        ) : detail.error === 404 ? (
          <p role="alert" className={cn(PANEL, "text-sm font-semibold")}>
            {tb("detail.notFound")}
          </p>
        ) : (
          <LoadError message={tb("detail.loadError")} onRetry={detail.retry} />
        )}
      </section>
    );
  }

  const { batch, sessions, otherBatches } = detail.data;
  const over = batch.status === "completed" || batch.status === "cancelled";
  const archived = batch.courseStatus === "archived";
  const locked = over || archived;
  // Staff mark for a trainer who could not. A completed batch can still be corrected.
  const markable = batch.status !== "draft" && batch.status !== "cancelled";

  const onDone = (next: Notice) => {
    setNotice(next);
    setChanges((n) => n + 1);
    detail.refresh();
    roster.refresh();
    attendance.refresh();
  };
  /** For changes made outside a dialog: the used button may be gone, so focus moves to the result. */
  const onSaved = (next: Notice) => {
    flushSync(() => onDone(next));
    noticeRef.current?.focus();
  };
  const shared = { batch, noticeRef, onDone };
  const link = (url: string) => (
    <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
      {url}
    </a>
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={batch.code}
        subtitle={batch.courseTitle}
        actions={
          <>
            {back}
            <Button asChild>
              <NextLink href={`/admin/courses/${encodeURIComponent(batch.id)}`}>
                {tb("detail.editCourse")}
              </NextLink>
            </Button>
          </>
        }
      />

      <div
        ref={noticeRef}
        tabIndex={-1}
        role="status"
        className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20 empty:-mt-5"
      >
        {notice ? (
          <>
            <p className="rounded-md bg-status-open-soft px-3.5 py-3 text-[13px] font-semibold text-status-open">
              {notice.message}
            </p>
            {notice.warnings?.length ? <Warnings warnings={notice.warnings} /> : null}
          </>
        ) : null}
      </div>

      {locked ? (
        <p className={cn(PANEL, "text-sm")}>
          {tb(
            batch.status === "cancelled"
              ? "detail.lockedCancelled"
              : batch.status === "completed"
                ? "detail.lockedCompleted"
                : "detail.lockedArchived",
          )}
        </p>
      ) : null}

      <StatusActions {...shared} onSaved={onSaved} />

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-5">
          <div className={PANEL}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{tb("detail.facts")}</h2>
              <BatchBadge status={batch.status} />
            </div>
            <CapacityBar batch={batch} className="mb-3" />
            <dl>
              <DetailRow label={tb("detail.category")}>{batch.category}</DetailRow>
              <DetailRow label={tb("detail.mode")}>
                {t(`trainerPortal.mode.${batch.mode}`)}
              </DetailRow>
              <DetailRow label={tb("detail.starts")}>{formatSession(batch.startsAt)}</DetailRow>
              <DetailRow label={tb("detail.ends")}>{formatSession(batch.endsAt)}</DetailRow>
              <DetailRow label={tb("detail.deadline")}>{formatSession(batch.deadline)}</DetailRow>
              <DetailRow label={tb("detail.venue")}>{batch.venue}</DetailRow>
              <DetailRow label={tb("detail.meetingUrl")}>
                {batch.meetingUrl ? link(batch.meetingUrl) : tb("detail.noLink")}
              </DetailRow>
            </dl>
          </div>
          <TrainersSection
            key={batch.trainers.map((tr) => tr.id).join()}
            batch={batch}
            locked={locked}
            onSaved={onSaved}
          />
        </div>
        {locked ? null : (
          <DetailsForm
            // Remounts with fresh values when the saved ones change, not on unrelated reloads.
            key={[
              batch.startsAt,
              batch.endsAt,
              batch.deadline,
              batch.capacity,
              batch.venue,
              batch.meetingUrl,
            ].join("|")}
            batch={batch}
            onSaved={onSaved}
          />
        )}
      </div>

      <SessionsSection {...shared} sessions={sessions} locked={locked} />
      {/* The key loads the names again after a change such as a move. Unsaved marks are kept. */}
      {markable && sessions.length ? (
        <Suspense key={`marks-${changes}`}>
          <AttendanceSection
            batch={batch}
            sessions={sessions}
            // No batch reload: if it failed, the page and its unsaved forms would be lost.
            onSaved={(session) => {
              detail.set((d) => ({
                ...d,
                sessions: d.sessions.map((s) => (s.id === session.id ? session : s)),
              }));
              attendance.refresh();
            }}
          />
        </Suspense>
      ) : null}
      {markable && batch.completionRules.assessment !== "none" ? (
        <ResultsSection key={`results-${changes}`} batch={batch} />
      ) : null}
      {sessions.length ? <AttendanceSummary code={batch.code} attendance={attendance} /> : null}
      <RosterSection {...shared} roster={roster} otherBatches={otherBatches} locked={locked} />
    </section>
  );
}
