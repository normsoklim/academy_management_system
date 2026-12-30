"use client";

import { useTranslations } from "next-intl";

import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_PANEL } from "../components/AdminPage";
import type { AdminBatch, TrainerOverlap } from "./api";
import { formatSession } from "../trainer-portal/shared";

export const PANEL = cn(ADMIN_PANEL, "min-w-0 p-5");
export const LINK =
  "rounded-sm font-bold text-admin-brand outline-none hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20";
export const ALERT =
  "rounded-md border border-destructive bg-destructive/10 p-3 text-sm font-semibold text-destructive";

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});
export const formatDay = (iso: string) => day.format(new Date(iso));

const API_CODES = [
  "invalid_status",
  "deadline_passed",
  "sessions_remaining",
  "capacity_below_seats",
  "sessions_outside_dates",
  "no_sessions",
  "too_many_sessions",
  "sessions_exist",
  "attendance_exists",
  "session_not_found",
  "batch_not_found",
  "course_full",
  "already_enrolled",
  "certificate_issued",
  "registration_not_found",
] as const;

/** Plain words for a failed call; null when the sign-in redirect handles it. */
export function useFailureText() {
  const t = useTranslations("Admin.batches.errors");
  return (e: unknown) => {
    if (errorStatus(e) === 401) return null;
    const body = e instanceof ApiError ? (e.body as { code?: string; seatsTaken?: number }) : null;
    const code = API_CODES.find((c) => c === body?.code);
    if (code) return t(code, { seats: body?.seatsTaken ?? 0 });
    return t(errorStatus(e) === 403 ? "forbidden" : "generic");
  };
}

export type Notice = { message: string; warnings?: TrainerOverlap[] };

export function Warnings({ warnings }: { warnings: TrainerOverlap[] }) {
  const t = useTranslations("Admin.batches.warnings");
  return (
    <div className="mt-2 rounded-md bg-admin-warn-bg p-3 text-[13px] text-admin-warn-text">
      <p className="font-bold">{t("title")}</p>
      <ul className="mt-1 list-disc pl-5">
        {warnings.map((w) => (
          <li key={`${w.trainerId}-${w.sessionId}-${w.otherBatchCode}-${w.otherStartsAt}`}>
            {t("overlap", {
              name: w.trainerName,
              when: formatSession(w.startsAt),
              code: w.otherBatchCode,
              other: formatSession(w.otherStartsAt),
            })}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CapacityBar({
  batch,
  className,
}: {
  batch: Pick<AdminBatch, "capacity" | "confirmedSeats" | "heldSeats" | "seatsLeft">;
  className?: string;
}) {
  const t = useTranslations("Admin.batches");
  const width = (seats: number) => ({
    width: `${batch.capacity ? Math.min(100, (seats / batch.capacity) * 100) : 0}%`,
  });
  return (
    <div className={className}>
      <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-admin-line">
        <span className="bg-admin-ink" style={width(batch.confirmedSeats)} />
        <span className="bg-admin-warn-text" style={width(batch.heldSeats)} />
      </div>
      <p className="mt-1.5 text-[12px] text-admin-muted">
        {t("seats", {
          confirmed: batch.confirmedSeats,
          held: batch.heldSeats,
          left: batch.seatsLeft,
          capacity: batch.capacity,
        })}
      </p>
    </div>
  );
}
