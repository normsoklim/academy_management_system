import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AccountSkeleton } from "@/features/account/components/AccountParts";
import { MyPayments } from "@/features/account/components/MyPayments";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.payments");
  return pageMetadata(t("title"), t("lead"));
}

// P2.3-10: the signed-in student's payments. The page number is in the query string.
export default function MyPaymentsPage() {
  if (!features.payments) notFound();
  return (
    <Suspense fallback={<AccountSkeleton variant="list" />}>
      <MyPayments />
    </Suspense>
  );
}
