import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SettingsScreen } from "@/features/admin/settings/SettingsScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.settings") };
}

// Suspense because the screen reads the tab from the URL with useSearchParams.
export default function Page() {
  return (
    <Suspense>
      <SettingsScreen />
    </Suspense>
  );
}
