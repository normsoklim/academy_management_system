import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { QuizPage, QuizSkeleton } from "@/features/learning/components/QuizPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.quiz");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screen 7. The quiz is personal, so the browser loads it.
export default function Page() {
  return (
    <Suspense fallback={<QuizSkeleton />}>
      <QuizPage />
    </Suspense>
  );
}

// The header reads the path, and ids are only known at request time: there is no shell to prerender.
export const instant = false;
