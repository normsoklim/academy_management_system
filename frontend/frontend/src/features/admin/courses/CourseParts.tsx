"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { StatusBadge as BaseStatusBadge } from "@/components/ui/status-badge";
import type { AdminCourseStatus } from "@/lib/api/client";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

export function formatCourseDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}

const STATUS_TONE = {
  draft: "warning",
  published: "success",
  archived: "neutral",
} as const satisfies Record<AdminCourseStatus, "warning" | "success" | "neutral">;

export function StatusBadge({ status }: { status: AdminCourseStatus }) {
  const t = useTranslations("Admin.courses.status");
  return <BaseStatusBadge tone={STATUS_TONE[status]}>{t(status)}</BaseStatusBadge>;
}

export const controlClass =
  "h-11 w-full rounded-md border border-admin-control bg-[#faf9f7] px-3.5 text-sm text-admin-ink outline-none focus-visible:border-admin-ink/40 focus-visible:ring-3 focus-visible:ring-admin-ink/10 disabled:cursor-not-allowed disabled:bg-admin-soft disabled:opacity-70 aria-invalid:border-destructive";

/** Label, control, hint and error wired together, like `Field` but for selects and textareas. */
export function ControlField({
  id,
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: (describedBy: string | undefined) => ReactNode;
}) {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[12px] font-bold text-admin-ink">
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            {" "}
            *
          </span>
        )}
      </label>
      {children(describedBy)}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12px] leading-relaxed text-admin-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
