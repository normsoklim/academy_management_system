import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { StudentDetail } from "@/features/admin/students/StudentDetail";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.students") };
}

export default async function Page({ params }: PageProps<"/admin/students/[studentId]">) {
  const { studentId } = await params;
  return <StudentDetail studentId={decodeURIComponent(studentId)} />;
}
