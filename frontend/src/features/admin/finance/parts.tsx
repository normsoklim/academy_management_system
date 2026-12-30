"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "@/features/admin/components/AdminPage";
import { cn } from "@/lib/utils";

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

/** Takes an ISO time or a YYYY-MM-DD day. */
export const formatDay = (value: string) => dayFormatter.format(new Date(value));

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("Admin.finance");
  return (
    <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
      <div className="flex items-start gap-3">
        <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
        <div>
          <h2 className="text-lg font-bold">{t("loadErrorTitle")}</h2>
          <p className="mt-1 text-sm text-admin-muted">{t("loadErrorText")}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className={cn("mt-5", ADMIN_BTN_OUTLINE)}
        onClick={onRetry}
      >
        <RefreshCwIcon aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}

export const NOTICE =
  "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25";
