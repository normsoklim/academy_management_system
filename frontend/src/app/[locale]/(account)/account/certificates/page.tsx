import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AccountSkeleton } from "@/features/account/components/AccountParts";
import { MyCertificates } from "@/features/account/components/MyCertificates";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.certificates");
  return pageMetadata(t("title"), t("lead"));
}

// P2.5-12: the signed-in student's certificates. The page number is in the query string.
export default function MyCertificatesPage() {
  if (!features.certificates) notFound();
  return (
    <Suspense fallback={<AccountSkeleton variant="list" />}>
      <MyCertificates />
    </Suspense>
  );
}
