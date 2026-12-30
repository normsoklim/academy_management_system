"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

/** Shared class strings so admin buttons read as the black/white pills in the design. */
export const ADMIN_BTN_PRIMARY =
  "bg-admin-ink text-white shadow-none hover:bg-black focus-visible:ring-admin-ink/25 focus-visible:ring-offset-0";
export const ADMIN_BTN_OUTLINE =
  "border-admin-control bg-white text-admin-ink shadow-none hover:border-[#d6d1c9] hover:bg-admin-soft focus-visible:ring-admin-ink/20 focus-visible:ring-offset-0";
/** The red main action on a board: Save, Create, Send. */
export const ADMIN_BTN_RED =
  "bg-[#d5141c] text-white shadow-none hover:bg-[#b91c1c] focus-visible:ring-[#d5141c]/25 focus-visible:ring-offset-0";
export const ADMIN_PANEL = "rounded-xl border border-admin-border bg-white";
export const ADMIN_CELL_LINK = "text-[13px] font-bold text-admin-brand hover:underline";

function initials(name: string) {
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/** Staff avatar + name pill shown at the right of every admin page header. */
export function AdminUserChip() {
  const t = useTranslations("Admin");
  const { user } = useSession();
  if (!user) return null;
  const name = user.name.trim() || user.email;
  return (
    <span className="inline-flex h-11 items-center gap-2.5 rounded-full border border-admin-control bg-white pr-4 pl-1">
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-full bg-[#fdecec] text-[13px] font-bold text-admin-brand"
      >
        {initials(name)}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="max-w-36 truncate text-[13px] font-bold text-admin-ink">{name}</span>
        <span className="text-[11px] text-admin-muted">{t(`roles.${user.role}`)}</span>
      </span>
    </span>
  );
}

/** Page title row: big title, sample-data pill, subtitle, actions and the signed-in staff chip. */
export function AdminPageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const t = useTranslations("Admin");
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[30px] leading-tight font-bold tracking-[-0.02em] text-admin-ink">
            {title}
          </h1>
          {process.env.NEXT_PUBLIC_API_MOCKING === "enabled" ? (
            <span className="rounded-full bg-admin-warn-bg px-2.5 py-1.5 text-[11px] leading-none font-bold text-admin-warn-text">
              {t("sampleData")}
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="mt-1 text-sm text-admin-muted">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full [&_[data-slot=button]]:h-11 [&_[data-slot=button]]:px-4.5 [&_[data-slot=button]]:text-[13px]">
        {actions}
        <AdminUserChip />
      </div>
    </header>
  );
}

/** Compact metric card matching the four-column stat row in the admin design. */
export function AdminStatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "warn" | "success" | "muted";
}) {
  return (
    <div className={cn(ADMIN_PANEL, "min-w-0 rounded-[18px] px-[22px] py-5")}>
      <p className="text-[13px] text-admin-muted">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-[32px] leading-tight font-bold",
          tone === "warn" && "text-admin-warn-text",
          tone === "success" && "text-[#166534]",
          tone === "muted" && "text-admin-muted",
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-[12px] leading-snug text-admin-muted">{hint}</p> : null}
    </div>
  );
}

/** Label and value line in a detail panel. */
export function DetailRow({
  label,
  strong = false,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3 border-t border-admin-line py-2.5 text-[13px]">
      <dt className="shrink-0 text-admin-muted">{label}</dt>
      <dd className={cn("min-w-0 text-right break-words", strong && "font-semibold")}>
        {children}
      </dd>
    </div>
  );
}

/** Switches one screen between two views of the same page, e.g. "Courses 20 | Batches 22". */
export function ViewSwitch<K extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: K;
  /** `count` is left out while it loads. */
  options: { key: K; label: string; count?: number }[];
  onChange: (key: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit gap-1 rounded-full bg-[#e9e6e0] p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "h-10 cursor-pointer rounded-full px-4.5 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
            value === o.key
              ? "bg-white text-admin-ink shadow-[0_2px_8px_rgb(37_36_34/0.1)]"
              : "text-admin-muted hover:text-admin-ink",
          )}
        >
          {o.label} {o.count}
        </button>
      ))}
    </div>
  );
}

/** Rounded filter pill (black when active, white outlined otherwise). */
export function FilterPill({
  active,
  count,
  children,
  onClick,
}: {
  active: boolean;
  count?: number;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
        active
          ? "border-admin-ink bg-admin-ink text-white"
          : "border-admin-control bg-white text-admin-ink hover:border-[#d6d1c9] hover:bg-admin-soft",
      )}
    >
      {children}
      {count === undefined ? null : <span className="opacity-70">{count}</span>}
    </button>
  );
}
