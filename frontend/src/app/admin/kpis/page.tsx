import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { KpiScreen } from "@/features/admin/kpis/KpiScreen";
import { features } from "@/lib/features";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.kpis") };
}

// Suspense because the screen reads the dates from the URL with useSearchParams.
export default function Page() {
  if (!features.kpi) notFound();
  return (
    <Suspense>
      <KpiScreen />
    </Suspense>
  );
}
