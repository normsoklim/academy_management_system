"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Switch } from "@/components/ui/switch";

import { updateSettings, type SettingsResponse } from "./api";
import { CARD, failureOf, Notice, type SaveStatus } from "./parts";
import { NOTIFICATIONS, type NotificationKey } from "./schema";

export function NotificationsTab({
  data,
  onSaved,
}: {
  data: SettingsResponse;
  onSaved: (next: SettingsResponse) => void;
}) {
  const t = useTranslations("Admin.settings.emails");
  // The switches as sent, while the request runs.
  const [pending, setPending] = useState<Record<NotificationKey, boolean> | null>(null);
  const [status, setStatus] = useState<SaveStatus>(null);
  const shown = pending ?? data.settings.notifications;

  async function toggle(key: NotificationKey, on: boolean) {
    if (pending) return;
    const notifications = { ...data.settings.notifications, [key]: on };
    setPending(notifications);
    setStatus(null);
    try {
      onSaved(await updateSettings({ notifications }));
      setStatus("saved");
    } catch (e) {
      setStatus(failureOf(e));
    }
    setPending(null);
  }

  return (
    <section className={`${CARD} max-w-[910px]`}>
      <h2 className="text-lg/[normal] font-bold">{t("title")}</h2>
      <Notice status={status} />
      <ul className="mt-2.5">
        {NOTIFICATIONS.map(({ key, to }) => (
          <li
            key={key}
            className="flex items-center justify-between gap-4 border-t border-admin-line py-3.5"
          >
            <div>
              <p className="text-sm/[normal] font-semibold">{t(key)}</p>
              <p className="mt-[3px] text-[12px]/[normal] text-admin-muted">{t(`to.${to}`)}</p>
            </div>
            <Switch
              aria-label={t(key)}
              checked={shown[key]}
              onChange={(e) => void toggle(key, e.target.checked)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
