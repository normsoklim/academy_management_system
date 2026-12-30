import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CourseSkeleton, OnlineCoursePage } from "@/features/learning/components/OnlineCoursePage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.course");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screen 3. The course is personal, so the browser loads it.
export default function CoursePage() {
  return (
    <Suspense fallback={<CourseSkeleton />}>
      <OnlineCoursePage />
    </Suspense>
  );
}

// The header reads the path, and codes are only known at request time: there is no shell to prerender.
export const instant = false;
