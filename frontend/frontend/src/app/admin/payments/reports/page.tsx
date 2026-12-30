import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FinanceReportScreen } from "@/features/admin/finance/FinanceReportScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("sectionTabs.financeReport") };
}

export default function Page() {
  return (
    <Suspense>
      <FinanceReportScreen />
    </Suspense>
  );
}
