"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { errorStatus } from "@/features/auth/components/FormParts";
import { cn } from "@/lib/utils";

import { AuditLogPanel } from "../audit-log/AuditLogPanel";
import { ADMIN_BTN_OUTLINE, AdminPageHeader, FilterPill } from "../components/AdminPage";
import { useLeaveGuard } from "../components/useLeaveGuard";
import { getSettings, type SettingsResponse } from "./api";
import { GeneralTab } from "./GeneralTab";
import { NotificationsTab } from "./NotificationsTab";
import { CARD, SMALL_BTN } from "./parts";
import { PricingTab } from "./PricingTab";
import { RoleMatrix } from "./RoleMatrix";

const TABS = ["general", "roles", "pricing", "notifications", "audit"] as const;

/** Forms mark themselves while they hold unsaved edits. */
const hasUnsaved = () => !!document.querySelector('[data-unsaved="true"]');

export function SettingsScreen() {
  const t = useTranslations("Admin");
  const tSettings = useTranslations("Admin.settings");
  const raw = useSearchParams().get("tab");
  const tab = TABS.find((key) => key === raw) ?? "general";
  const [data, setData] = useState<SettingsResponse | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getSettings().then(
      (body) => active && setData(body),
      (e) => active && errorStatus(e) !== 401 && setData("error"),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  useLeaveGuard(hasUnsaved, tSettings("leaveUnsaved"));

  const needsSettings = tab === "general" || tab === "pricing" || tab === "notifications";
  const ready = data && data !== "error" ? data : null;

  return (
    <section>
      <AdminPageHeader title={t("nav.settings")} subtitle={tSettings("subtitle")} />
      <nav aria-label={tSettings("tabsLabel")} className="mt-6 flex flex-wrap gap-1.5">
        {TABS.map((key) => (
          <FilterPill key={key} active={tab === key} onClick={() => setQuery({ tab: key })}>
            {tSettings(`tabs.${key}`)}
          </FilterPill>
        ))}
      </nav>

      <div className="mt-4">
        {needsSettings && data === null ? (
          <p role="status" className={cn(CARD, "max-w-[910px] text-sm text-admin-muted")}>
            {tSettings("loading")}
          </p>
        ) : null}
        {needsSettings && data === "error" ? (
          <div role="alert" className={cn(CARD, "max-w-[910px] border-destructive/40")}>
            <p className="text-sm font-semibold">{tSettings("loadError")}</p>
            <Button
              type="button"
              variant="outline"
              className={cn("mt-4", SMALL_BTN, ADMIN_BTN_OUTLINE)}
              onClick={() => {
                setData(null);
                setAttempt((n) => n + 1);
              }}
            >
              {tSettings("retry")}
            </Button>
          </div>
        ) : null}
        {/* Hidden, not unmounted, so unsaved edits survive a change of tab. */}
        {ready ? (
          <>
            <div hidden={tab !== "general"}>
              <GeneralTab data={ready} onSaved={setData} />
            </div>
            <div hidden={tab !== "pricing"}>
              <PricingTab data={ready} onSaved={setData} />
            </div>
            <div hidden={tab !== "notifications"}>
              <NotificationsTab data={ready} onSaved={setData} />
            </div>
          </>
        ) : null}
        {tab === "roles" ? <RoleMatrix /> : null}
        {tab === "audit" ? <AuditLogPanel /> : null}
      </div>
    </section>
  );
}
