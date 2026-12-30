import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RegisterForm } from "@/features/auth/components/AuthForms";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.register");
  return pageMetadata(t("metaTitle"));
}

export default function Page() {
  return (
    <AuthShell tab="register">
      <RegisterForm />
    </AuthShell>
  );
}
