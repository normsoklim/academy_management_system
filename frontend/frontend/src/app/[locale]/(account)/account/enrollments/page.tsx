import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyEnrollments } from "@/features/account/components/MyEnrollments";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.enrollments");
  return pageMetadata(t("metaTitle"), t("lead"));
}

// T4.8: the signed-in student's enrollments with status and reference.
export default function EnrollmentsPage() {
  return <MyEnrollments />;
}
