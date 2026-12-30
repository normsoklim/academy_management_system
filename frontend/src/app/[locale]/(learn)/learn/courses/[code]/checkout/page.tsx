import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CoursePayPage, PaySkeleton } from "@/features/learning/components/PayPages";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.pay");
  return pageMetadata(t("course.title"), t("lead"));
}

// LMS design screen 5. It pays through the checkout, so it needs the payments flag too.
export default function CheckoutPage() {
  if (!features.payments) notFound();
  return (
    <Suspense fallback={<PaySkeleton />}>
      <CoursePayPage />
    </Suspense>
  );
}

// The header reads the path, and codes are only known at request time: there is no shell to prerender.
export const instant = false;
