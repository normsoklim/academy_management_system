"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import type { BatchStatus } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";
import type { AttendanceStatus } from "./schema";

const sessionFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Phnom_Penh",
});
export const formatSession = (iso: string) => sessionFormatter.format(new Date(iso));

const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" });
/** Cambodia calendar day as YYYY-MM-DD. */
export const khDay = (date: string | Date) => dayFormatter.format(new Date(date));

const TONE: Record<BatchStatus, StatusTone> = {
  draft: "warning",
  open: "success",
  full: "warning",
  closed: "neutral",
  running: "info",
  completed: "neutral",
  cancelled: "danger",
};
export function BatchBadge({ status }: { status: BatchStatus }) {
  const t = useTranslations("Admin.trainerPortal.status");
  return <StatusBadge tone={TONE[status]}>{t(status)}</StatusBadge>;
}

/** Loads on mount and when `key` changes. `setData` replaces the value after a save. */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${key}#${attempt}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: number } | null>(null);
  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ key: requestKey, data }),
      (e) => {
        const error = errorStatus(e);
        if (active && error !== 401) setState({ key: requestKey, error });
      },
    );
    return () => {
      active = false;
    };
    // `load` is a new function on every render; `key` says when its result changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);
  const current = state?.key === requestKey ? state : null;
  return {
    data: current?.data,
    error: current?.error,
    retry: () => setAttempt((n) => n + 1),
    setData: (data: T) => setState({ key: requestKey, data }),
  };
}

/** True when the API refused `field` as a whole, as it does for someone who left the batch. */
export const refused = (e: unknown, field: "marks" | "results") =>
  e instanceof ApiError &&
  e.status === 400 &&
  Boolean((e.body as { errors?: Record<string, string> } | null)?.errors?.[field]);

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTranslations("Admin.trainerPortal");
  return (
    <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6")}>
      <p className="flex items-start gap-3 text-sm font-semibold">
        <AlertTriangleIcon aria-hidden="true" className="size-5 shrink-0 text-destructive" />
        {message}
      </p>
      <Button
        type="button"
        variant="outline"
        className={cn("mt-4", ADMIN_BTN_OUTLINE)}
        onClick={onRetry}
      >
        <RefreshCwIcon aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}

// Browser Back fires neither the click nor the unload guard, so unsaved work is kept here per batch.
export const attendanceDrafts = new Map<
  string,
  { sessionId: string; marks: Record<string, AttendanceStatus> }
>();
export const resultDrafts = new Map<string, Record<string, string>>();
