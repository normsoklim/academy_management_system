import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE: Record<StatusTone, string> = {
  neutral: "bg-admin-line text-[#4c4944]",
  success: "bg-[#e7f6ec] text-[#166534]",
  warning: "bg-admin-warn-bg text-admin-warn-text",
  danger: "bg-[#fdecec] text-[#b91c1c]",
  info: "bg-[#eef2ff] text-[#3730a3]",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] leading-none font-bold whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
