import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CertificatesPage } from "@/features/learning/components/CertificatesPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Learn.certificates");
  return pageMetadata(t("title"), t("lead"));
}

// LMS design screen 8.
export default function CertificatesRoute() {
  return <CertificatesPage />;
}
