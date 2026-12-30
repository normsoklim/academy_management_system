import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { NextStep } from "@/components/site/NextStep";
import { MemberPercentProvider } from "@/features/membership/components/MemberPercent";
import {
  INQUIRY_HREF,
  ManageSection,
  MembershipHero,
  PricingSection,
  StepsSection,
} from "@/features/membership/components/MembershipSections";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Membership");
  return pageMetadata(t("metaTitle"), t("metaDescription"));
}

// Sections follow the prototype's Membership screen (not in the PDF). Price and Join (P2.2-06)
// need the membership flag; without it the page is benefits and terms only (T2.9).
export default function MembershipPage() {
  const t = useTranslations("Membership");
  const tNext = useTranslations("NextStep");

  return (
    <MemberPercentProvider>
      <MembershipHero />
      <StepsSection />
      <PricingSection />
      <ManageSection />
      <NextStep
        eyebrow={tNext("eyebrow")}
        title={tNext("title")}
        text={t(features.membership ? "next.textOpen" : "next.text")}
        links={[
          { eyebrow: tNext("explore"), title: tNext("exploreTraining"), href: "/courses" },
          { eyebrow: tNext("letsTalk"), title: t("next.ask"), href: INQUIRY_HREF },
        ]}
      />
    </MemberPercentProvider>
  );
}
