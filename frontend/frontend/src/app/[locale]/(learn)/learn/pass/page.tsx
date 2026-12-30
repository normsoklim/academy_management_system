import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PassPage } from "@/features/learning/components/PassPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.pass");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screen 4.
export default function LearningPassPage() {
  return <PassPage />;
}
