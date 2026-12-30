import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { StudentProgressScreen } from "@/features/admin/online-courses/StudentProgressScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.online-courses") };
}

export default async function Page({
  params,
}: {
  params: Promise<{ code: string; studentId: string }>;
}) {
  const { code, studentId } = await params;
  return (
    <Suspense>
      <StudentProgressScreen
        code={decodeURIComponent(code)}
        studentId={decodeURIComponent(studentId)}
      />
    </Suspense>
  );
}
