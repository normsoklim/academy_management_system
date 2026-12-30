import { useTranslations } from "next-intl";

import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { ADMIN_PANEL } from "../../components/AdminPage";
import type { StudioCourseDetail } from "../api";

export function SaleTab({ course }: { course: StudioCourseDetail }) {
  const t = useTranslations("Admin.courseEditor.sale");
  const { sale } = course;
  const preview = course.modules.flatMap((m) => m.steps).find((s) => s.id === sale.freePreview);
  const rows = [
    ["price", formatCents(sale.priceCents)],
    ["access", t(sale.accessPeriod.unit, { count: sale.accessPeriod.count })],
    ["pass", t(sale.passEligible ? "included" : "notIncluded")],
    ["preview", preview?.title ?? sale.freePreview ?? t("none")],
  ] as const;

  return (
    <section className={cn(ADMIN_PANEL, "max-w-3xl rounded-[20px] p-4 sm:p-7")}>
      <h2 className="text-[22px] font-bold">{t("title")}</h2>
      <p className="mt-2 text-admin-muted">{t("adminOnly")}</p>
      <dl className="mt-5">
        {rows.map(([key, value]) => (
          <div
            key={key}
            className="grid gap-1 border-t border-admin-line py-4 sm:grid-cols-[240px_minmax(0,1fr)]"
          >
            <dt className="text-admin-muted">{t(key)}</dt>
            <dd className="font-bold break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
