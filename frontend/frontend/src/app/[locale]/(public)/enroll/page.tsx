import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { EnrollmentFlow } from "@/features/enrollment/components/EnrollmentForm";
import { EnrollmentSkeleton } from "@/features/enrollment/components/EnrollmentSkeleton";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Enroll");
  return pageMetadata(t("metaTitle"), t("lead"));
}

// T4.6: guest and student enrollment. Reads ?course=<code> (or ?course= for a web batch) on the
// client so the page stays static and the selected batch lives in the URL like the catalog.
export default async function EnrollPage() {
  const t = await getTranslations("Enroll");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-9">
          <Breadcrumbs items={[{ label: t("crumb") }]} />
          <p className="eyebrow mt-6 text-brand-deep">{t("eyebrow")}</p>
          <h1 className="mt-3 text-title">{t("title")}</h1>
          <p className="mt-4 max-w-[620px] text-[17px] leading-[1.7] text-muted-foreground">
            {t("lead")}
          </p>
        </div>
      </section>
      <Suspense fallback={<EnrollmentSkeleton />}>
        <EnrollmentFlow />
      </Suspense>
    </>
  );
}
