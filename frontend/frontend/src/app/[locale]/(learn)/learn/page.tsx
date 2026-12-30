import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { MyLearning, MyLearningSkeleton } from "@/features/learning/components/MyLearning";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn");
  return pageMetadata(t("header.myLearning"), t("home.lead"));
}

// LMS design screen 1. The course filter (?show=) is in the query string.
export default function MyLearningPage() {
  return (
    <Suspense fallback={<MyLearningSkeleton />}>
      <MyLearning />
    </Suspense>
  );
}
