import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PassPayPage, PaySkeleton } from "@/features/learning/components/PayPages";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.pay");
  return pageMetadata(t("pass.title"), t("lead"));
}

// LMS design screen 5b. It pays through the checkout, so it needs the payments flag too.
export default function CheckoutPage() {
  if (!features.payments) notFound();
  return (
    <Suspense fallback={<PaySkeleton />}>
      <PassPayPage />
    </Suspense>
  );
}
