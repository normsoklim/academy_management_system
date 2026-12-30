import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth/components/AuthForms";
import { AuthShell, FormFallback } from "@/features/auth/components/AuthShell";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.login");
  return pageMetadata(t("metaTitle"));
}

export default function Page() {
  return (
    <AuthShell tab="login">
      <Suspense fallback={<FormFallback />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
