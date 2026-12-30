import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ArrowLink } from "@/components/site/ArrowLink";
import { NextStep } from "@/components/site/NextStep";
import { PageHero } from "@/components/site/PageHero";
import { SplitIntro } from "@/components/site/SplitIntro";
import { ApproachSection, HelpSection } from "@/features/about/components/WhatWeDoSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("About.what");
  return pageMetadata(t("metaTitle"), t("lead"));
}

export default function WhatWeDoPage() {
  const t = useTranslations("About.what");
  const tNext = useTranslations("NextStep");

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: t("crumb") }]}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        tagline={t("tagline")}
        action={<ArrowLink href="#how-we-can-help">{t("action")}</ArrowLink>}
      />
      <SplitIntro eyebrow={t("beyond.eyebrow")} title={t("beyond.title")} text={t("beyond.text")} />
      <HelpSection />
      <ApproachSection />
      <NextStep
        eyebrow={tNext("eyebrow")}
        title={tNext("title")}
        text={t("nextText")}
        links={[
          { eyebrow: tNext("explore"), title: tNext("exploreTraining"), href: "/courses" },
          { eyebrow: tNext("letsTalk"), title: tNext("discussTeam"), href: "/contact" },
        ]}
      />
    </>
  );
}
