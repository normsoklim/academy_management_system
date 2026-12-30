import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { StudentsScreen } from "@/features/admin/students/StudentsScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.students") };
}

// Suspense because the screen reads the search from the URL with useSearchParams.
export default function Page() {
  return (
    <Suspense>
      <StudentsScreen />
    </Suspense>
  );
}
