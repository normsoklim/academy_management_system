import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth/components/AuthForms";
import { AuthShell, FormFallback } from "@/features/auth/components/AuthShell";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.reset");
  // The address holds a one-time token: keep it out of Referer headers.
  return { ...(await pageMetadata(t("metaTitle"))), referrer: "no-referrer" };
}

export default function Page() {
  return (
    <AuthShell>
      <Suspense fallback={<FormFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
