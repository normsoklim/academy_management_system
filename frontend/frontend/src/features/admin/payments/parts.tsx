import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { CATEGORY_STYLE } from "@/components/ui/category-badge";
import type { PaymentStatus } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { openProof } from "./api";

const TONE: Record<PaymentStatus, StatusTone> = {
  pending: "warning",
  pending_verification: "warning",
  under_review: "warning",
  paid: "success",
  failed: "danger",
  expired: "neutral",
  refunded: "neutral",
  partially_refunded: "neutral",
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const t = useTranslations("Admin.payments.status");
  return <StatusBadge tone={TONE[status]}>{t(status)}</StatusBadge>;
}

export function CourseCode({ code }: { code: string | null }) {
  if (!code) return null;
  const prefix = code.match(/^[A-Z]+/)?.[0] ?? "";
  const style = CATEGORY_STYLE[prefix as keyof typeof CATEGORY_STYLE];
  return <span className={cn("font-mono font-bold", style?.text)}>{code}</span>;
}

export function ProofButton({
  paymentId,
  className,
  children,
}: {
  paymentId: string;
  className?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("Admin.payments");
  const [failed, setFailed] = useState(false);

  async function open() {
    setFailed(false);
    setFailed(!(await openProof(paymentId)));
  }

  return (
    <span className="block">
      <button
        type="button"
        onClick={() => void open()}
        className={cn(
          "cursor-pointer rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
          className ?? "font-bold text-admin-brand hover:underline",
        )}
      >
        {children ?? t("proof")}
        <span className="sr-only">
          {" "}
          {children ? `${t("proof")} ` : ""}
          {paymentId}
        </span>
      </button>
      <span
        role="alert"
        className="block max-w-[84px] text-[11px] font-semibold text-destructive empty:hidden"
      >
        {failed ? t("errors.proofUnavailable") : null}
      </span>
    </span>
  );
}

const inCambodia = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Asia/Phnom_Penh" });
  return (iso: string) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : format.format(date);
  };
};
const time = { hour: "2-digit", minute: "2-digit", hour12: false } as const;

export const formatWhen = inCambodia({ day: "numeric", month: "short", year: "numeric", ...time });
export const formatDay = inCambodia({ day: "numeric", month: "short" });
export const formatTime = inCambodia(time);
