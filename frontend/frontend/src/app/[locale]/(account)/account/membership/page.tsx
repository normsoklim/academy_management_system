import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { MyMembership } from "@/features/account/components/MyMembership";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.membership");
  return pageMetadata(t("metaTitle"), t("lead"));
}

// P2.2-07: the signed-in student's membership and its payments.
export default function MyMembershipPage() {
  if (!features.membership) notFound();
  return <MyMembership />;
}
