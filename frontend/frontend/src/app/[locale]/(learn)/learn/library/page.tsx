import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Library, LibrarySkeleton } from "@/features/learning/components/Library";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.library");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screen 2. Search and filters (?q, category, access) are in the query string.
export default function LibraryPage() {
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <Library />
    </Suspense>
  );
}
