import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { EnrollmentSkeleton } from "@/features/enrollment/components/EnrollmentSkeleton";
import { GroupFlow } from "@/features/group-registration/components/GroupForm";
import { groupsOpen } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("GroupEnroll");
  return pageMetadata(t("title"), t("lead"));
}

// P2.4-06: one organizer registers a group. Reads ?course=<code> on the client, as /enroll does.
export default async function GroupEnrollPage() {
  if (!groupsOpen) notFound();
  const t = await getTranslations("GroupEnroll");
  const tEnroll = await getTranslations("Enroll");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-9">
          <Breadcrumbs
            items={[{ label: tEnroll("crumb"), href: "/enroll" }, { label: t("crumb") }]}
          />
          <p className="eyebrow mt-6 text-brand-deep">{t("eyebrow")}</p>
          <h1 className="mt-3 text-title">{t("title")}</h1>
          <p className="mt-4 max-w-[620px] text-[17px] leading-[1.7] text-muted-foreground">
            {t("lead")}
          </p>
        </div>
      </section>
      <Suspense fallback={<EnrollmentSkeleton />}>
        <GroupFlow />
      </Suspense>
    </>
  );
}
