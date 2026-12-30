import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ProfileForm } from "@/features/account/components/ProfileForm";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account.profile");
  return pageMetadata(t("metaTitle"), t("lead"));
}

// T4.8: profile edit for signed-in students.
export default function AccountPage() {
  return <ProfileForm />;
}
