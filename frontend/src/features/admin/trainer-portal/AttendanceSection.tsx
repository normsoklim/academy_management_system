"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLeaveGuard } from "../components/useLeaveGuard";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL, DetailRow } from "../components/AdminPage";
import { getAttendance, saveAttendance, type Session, type MarkableBatch } from "./api";
import { ATTENDANCE_STATUSES, marksSchema, type AttendanceStatus } from "./schema";
import { attendanceDrafts, formatSession, khDay, LoadError, refused, useLoad } from "./shared";

const ACTIVE: Record<AttendanceStatus, string> = {
  present: "border-[#166534] bg-[#166534] text-white",
  late: "border-admin-warn-text bg-admin-warn-text text-white",
  absent: "border-[#b91c1c] bg-[#b91c1c] text-white",
  excused: "border-[#3730a3] bg-[#3730a3] text-white",
};

/** Today's current or next session (else its last), else the latest past one, else the first. */
export function defaultSession(sessions: Session[], now = new Date()) {
  const today = khDay(now);
  const todays = sessions.filter((s) => khDay(s.startsAt) === today);
  return (
    todays.find((s) => new Date(s.endsAt) > now) ??
    todays.at(-1) ??
    sessions.findLast((s) => khDay(s.startsAt) < today) ??
    sessions[0]
  );
}

type Failure = "rosterChanged" | "notStarted" | "invalidStatus" | "forbidden" | "generic";

export function AttendanceSection({
  batch,
  sessions,
  onSaved,
}: {
  batch: MarkableBatch;
  sessions: Session[];
  onSaved: (session: Session) => void;
}) {
  const tp = useTranslations("Admin.trainerPortal");
  const picked = useSearchParams().get("session");
  const draft = attendanceDrafts.get(batch.id);
  const unsaved = draft && Object.keys(draft.marks).length ? draft.sessionId : null;
  const session =
    sessions.find((s) => s.id === picked) ??
    sessions.find((s) => s.id === unsaved) ??
    defaultSession(sessions);

  return (
    <div className={cn(ADMIN_PANEL, "p-4 sm:p-5")}>
      <h2 className="text-lg font-bold">{tp("attendance.title")}</h2>
      {session ? (
        <Marking batch={batch} sessions={sessions} session={session} onSaved={onSaved} />
      ) : (
        <p className="mt-2 text-sm text-admin-muted">{tp("attendance.noSessions")}</p>
      )}
    </div>
  );
}

function Marking({
  batch,
  sessions,
  session,
  onSaved,
}: {
  batch: MarkableBatch;
  sessions: Session[];
  session: Session;
  onSaved: (session: Session) => void;
}) {
  const tp = useTranslations("Admin.trainerPortal");
  const { data, error, retry, setData } = useLoad(session.id, () =>
    getAttendance(batch.id, session.id),
  );
  // Tied to its session, so unsaved marks can never be saved against another one.
  const [draft, setDraft] = useState(
    () => attendanceDrafts.get(batch.id) ?? { sessionId: session.id, marks: {} },
  );
  const mine = draft.sessionId === session.id ? draft.marks : {};
  // Staff can cancel or move someone while marks are unsaved; the API refuses marks for them.
  const marks = data
    ? Object.fromEntries(
        Object.entries(mine).filter(([ref]) => data.rows.some((r) => r.reference === ref)),
      )
    : mine;
  const count = Object.keys(marks).length;
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const countRef = useRef<HTMLParagraphElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const pickedRef = useRef<HTMLButtonElement | null>(null);
  useLeaveGuard(count > 0, tp("leave"));

  useEffect(() => {
    if (saved) noticeRef.current?.focus();
  }, [saved]);

  // On a phone the sessions are one scrolling row; bring the current one into view.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('[aria-pressed="true"]');
    if (!list || !current) return;
    list.scrollLeft += current.getBoundingClientRect().left - list.getBoundingClientRect().left - 4;
  }, [session.id]);

  const locked =
    batch.status === "cancelled"
      ? "invalidStatus"
      : khDay(session.startsAt) > khDay(new Date())
        ? "notStarted"
        : null;

  /** Holds the marks and pins their session in the URL, so the default cannot move under them. */
  function keep(sessionId: string, next: Record<string, AttendanceStatus>) {
    const value = { sessionId, marks: next };
    setDraft(value);
    attendanceDrafts.set(batch.id, value);
    setQuery({ session: sessionId });
  }

  function open(sessionId: string) {
    keep(sessionId, {});
    setFailure(null);
    setSaved(false);
  }

  function mark(entries: { reference: string; status: AttendanceStatus }[]) {
    const next = { ...marks };
    for (const { reference, status } of entries) {
      // Picking the saved value again is not a change.
      if (data?.rows.find((r) => r.reference === reference)?.status === status) {
        delete next[reference];
      } else next[reference] = status;
    }
    keep(session.id, next);
    setFailure(null);
    setSaved(false);
  }

  async function save() {
    const input = marksSchema.safeParse({
      marks: Object.entries(marks).map(([reference, status]) => ({ reference, status })),
    });
    if (!input.success || saving) return;
    setSaving(true);
    setFailure(null);
    try {
      const result = await saveAttendance(batch.id, session.id, input.data);
      setData(result);
      keep(session.id, {});
      setSaved(true);
      onSaved(result.session);
    } catch (e) {
      if (errorStatus(e) === 401) return;
      if (refused(e, "marks")) {
        // The new rows drop the marks of whoever left, so the next save can work.
        const next = await getAttendance(batch.id, session.id).catch(() => null);
        if (next && Object.keys(marks).some((ref) => !next.rows.some((r) => r.reference === ref))) {
          setData(next);
          setFailure("rosterChanged");
          return;
        }
      }
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : null;
      setFailure(
        code === "session_not_started"
          ? "notStarted"
          : code === "invalid_status"
            ? "invalidStatus"
            : errorStatus(e) === 403
              ? "forbidden"
              : "generic",
      );
    } finally {
      setSaving(false);
    }
  }

  const rows = data?.rows ?? [];
  const meetingUrl = session.meetingUrl ?? batch.meetingUrl;
  const unmarked = rows.filter((r) => !(marks[r.reference] ?? r.status)).length;

  return (
    <>
      <ul
        ref={listRef}
        aria-label={tp("attendance.sessions")}
        className="-mx-1 mt-2 flex gap-2 overflow-x-auto p-1 sm:flex-wrap sm:overflow-visible"
      >
        {sessions.map((s) => (
          <li key={s.id} className="shrink-0">
            <button
              type="button"
              aria-pressed={s.id === session.id}
              disabled={saving}
              onClick={(event) => {
                if (s.id === session.id) return;
                pickedRef.current = event.currentTarget;
                if (count) setPending(s.id);
                else open(s.id);
              }}
              className={cn(
                "flex min-h-12 w-full cursor-pointer flex-col justify-center rounded-xl border px-4 py-2 text-left text-[13px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25 disabled:opacity-60",
                s.id === session.id
                  ? "border-admin-ink bg-admin-ink text-white"
                  : "border-admin-control bg-white hover:bg-admin-soft",
              )}
            >
              {formatSession(s.startsAt)}
              <span className="text-[11px] font-semibold opacity-75">
                {s.attendanceTaken ? tp("attendance.taken") : tp("attendance.notTaken")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {session.topic ? <p className="mt-3 text-sm font-semibold">{session.topic}</p> : null}
      <dl className="mt-2">
        <DetailRow label={tp("detail.venue")}>{session.location ?? batch.venue}</DetailRow>
        {meetingUrl ? (
          <DetailRow label={tp("detail.meeting")}>
            <a
              href={meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="break-all underline underline-offset-2"
            >
              {meetingUrl}
            </a>
          </DetailRow>
        ) : null}
      </dl>

      {locked ? (
        <p className="mt-3 rounded-md bg-admin-warn-bg px-4 py-3 text-sm font-semibold text-admin-warn-text">
          {tp(`attendance.errors.${locked}`)}
        </p>
      ) : null}

      {error !== undefined ? (
        <div className="mt-3">
          <LoadError message={tp("attendance.loadError")} onRetry={retry} />
        </div>
      ) : !data ? (
        <p role="status" className="mt-3 text-sm text-admin-muted">
          {tp("loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-admin-muted">{tp("roster.empty")}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-admin-muted">
              {tp("attendance.unmarked", { count: unmarked })}
            </p>
            <Button
              type="button"
              variant="outline"
              className={cn("h-12 max-sm:w-full", ADMIN_BTN_OUTLINE)}
              disabled={saving || locked !== null}
              onClick={() =>
                mark(rows.map(({ reference }) => ({ reference, status: "present" as const })))
              }
            >
              {tp("attendance.allPresent")}
            </Button>
          </div>
          <ul className="mt-2">
            {rows.map((row) => {
              const current = marks[row.reference] ?? row.status;
              return (
                <li
                  key={row.reference}
                  className="flex flex-col gap-2 border-t border-admin-line py-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold break-words">
                      {row.name}
                      {row.reference in marks ? (
                        <span className="ml-2 text-[11px] text-admin-warn-text">
                          {tp("attendance.changed")}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[12px] break-words text-admin-muted">
                      {row.organization || "—"}
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={row.name}
                    className="grid shrink-0 grid-cols-4 gap-1.5 md:w-96"
                  >
                    {ATTENDANCE_STATUSES.map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={current === status}
                        disabled={saving || locked !== null}
                        onClick={() => mark([{ reference: row.reference, status }])}
                        className={cn(
                          "h-12 cursor-pointer rounded-lg border text-[13px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/30 disabled:cursor-not-allowed disabled:opacity-50",
                          current === status
                            ? ACTIVE[status]
                            : "border-admin-control bg-white hover:bg-admin-soft",
                        )}
                      >
                        {tp(`attendance.status.${status}`)}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          {saved ? (
            <p
              ref={noticeRef}
              tabIndex={-1}
              role="status"
              className="mt-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
            >
              {tp("attendance.saved")}
            </p>
          ) : null}
          <div className="sticky bottom-0 -mx-4 mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-admin-border bg-white px-4 py-3 sm:-mx-5 sm:px-5">
            {failure ? (
              <p
                role="alert"
                className="w-full rounded-md border border-destructive bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive"
              >
                {tp(`attendance.errors.${failure}`)}
              </p>
            ) : null}
            <p
              ref={countRef}
              tabIndex={-1}
              role="status"
              className={cn(
                "rounded-sm text-[13px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25",
                count ? "text-admin-warn-text" : "text-admin-muted",
              )}
            >
              {tp("unsaved", { count })}
            </p>
            <div className="flex gap-2 max-sm:w-full">
              {count ? (
                <Button
                  type="button"
                  variant="cancel"
                  className="h-12"
                  disabled={saving}
                  onClick={() => {
                    keep(session.id, {});
                    setFailure(null);
                    countRef.current?.focus();
                  }}
                >
                  {tp("discard")}
                </Button>
              ) : null}
              <Button
                type="button"
                className="h-12 min-w-32 max-sm:flex-1"
                disabled={!count || saving || locked !== null}
                onClick={() => void save()}
              >
                {saving ? tp("saving") : tp("attendance.save")}
              </Button>
            </div>
          </div>
        </>
      )}

      <Dialog open={pending !== null} onOpenChange={(next) => !next && setPending(null)}>
        <DialogContent
          closeLabel={tp("switch.keep")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            pickedRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{tp("switch.title")}</DialogTitle>
            <DialogDescription>{tp("switch.text", { count })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={() => setPending(null)}>
              {tp("switch.keep")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (pending) open(pending);
                setPending(null);
              }}
            >
              {tp("discard")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
