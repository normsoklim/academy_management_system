import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LessonPage, LessonSkeleton } from "@/features/learning/components/LessonPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.lesson");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screens 6 and 9. The lesson is personal, so the browser loads it.
export default function Page() {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <LessonPage />
    </Suspense>
  );
}

// The header reads the path, and ids are only known at request time: there is no shell to prerender.
export const instant = false;
