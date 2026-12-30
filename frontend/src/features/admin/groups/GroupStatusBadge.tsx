"use client";

import { useTranslations } from "next-intl";

import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";

import type { GroupStatus } from "./api";

const TONE: Record<GroupStatus, StatusTone> = {
  quote_requested: "info",
  awaiting_payment: "info",
  paid: "success",
  rejected: "danger",
  expired: "neutral",
};

export function GroupStatusBadge({ status }: { status: GroupStatus }) {
  const t = useTranslations("Admin.groups.status");
  return <StatusBadge tone={TONE[status]}>{t(status)}</StatusBadge>;
}
