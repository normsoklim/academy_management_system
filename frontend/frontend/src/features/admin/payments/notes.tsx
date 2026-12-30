"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";

import { Button } from "@/components/admin/button";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";
import type { DoneKind } from "./PaymentActions";

export function ReadOnlyNote() {
  const t = useTranslations("Admin.payments");
  const role = useSession().user?.role;
  if (!role || can(role, "finance.manage")) return null;
  return <p className="text-[13px] font-semibold text-admin-muted">{t("readOnly")}</p>;
}

export function DoneNotice({
  done,
  noticeRef,
}: {
  done: { id: string; kind: DoneKind } | null;
  noticeRef: RefObject<HTMLParagraphElement | null>;
}) {
  const t = useTranslations("Admin.payments.done");
  return done ? (
    <p
      ref={noticeRef}
      tabIndex={-1}
      role="status"
      className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
    >
      <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {t(done.kind, { id: done.id })}
    </p>
  ) : null;
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("Admin.payments");
  return (
    <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6")}>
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
        className={cn("mt-4", ADMIN_BTN_OUTLINE)}
        onClick={onRetry}
      >
        <RefreshCwIcon aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}
