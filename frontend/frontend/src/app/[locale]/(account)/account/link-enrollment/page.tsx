import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LinkEnrollmentFlow } from "@/features/account/components/LinkEnrollmentFlow";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.link");
  return pageMetadata(t("metaTitle"), t("metaDescription"));
}

// T4.9: link past guest enrollments to the signed-in account with a 6-digit email OTP (D6).
export default function LinkEnrollmentPage() {
  return <LinkEnrollmentFlow />;
}
