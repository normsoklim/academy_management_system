import { useTranslations } from "next-intl";

import { adminNav, type AdminNavKey } from "../nav";
import { AdminPageHeader } from "./AdminPage";

// T5.1: temporary content for admin sections whose real screens arrive in later tasks.
export function AdminPlaceholder({ section }: { section: AdminNavKey }) {
  const t = useTranslations("Admin");
  const item = adminNav.find((navItem) => navItem.key === section);
  const Icon = item?.Icon;

  return (
    <section className="flex flex-col gap-6">
      <AdminPageHeader
        title={t(`nav.${section}`)}
        subtitle={t(`sections.${section}`)}
        actions={
          <span className="rounded-full bg-[#ebe8e3] px-3 py-1 text-[11px] font-bold text-[#4c4944]">
            {t("comingSoon")}
          </span>
        }
      />

      <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-admin-border bg-white p-8 text-center">
        {Icon ? (
          <span className="flex size-12 items-center justify-center rounded-full bg-admin-soft text-admin-brand">
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <p className="max-w-md text-sm text-admin-muted">{t("comingSoonText")}</p>
      </div>
    </section>
  );
}
