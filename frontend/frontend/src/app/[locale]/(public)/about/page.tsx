import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ArrowLink } from "@/components/site/ArrowLink";
import { NextStep } from "@/components/site/NextStep";
import { PageHero } from "@/components/site/PageHero";
import { SplitIntro } from "@/components/site/SplitIntro";
import {
  PrinciplesSection,
  PurposePanel,
  WaySection,
} from "@/features/about/components/WhoWeAreSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("About.who");
  return pageMetadata(t("metaTitle"), t("lead"));
}

export default function WhoWeArePage() {
  const t = useTranslations("About.who");
  const tNext = useTranslations("NextStep");

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: t("crumb") }]}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        tagline={t("tagline")}
        action={<ArrowLink href="#our-academy">{t("action")}</ArrowLink>}
      />
      <SplitIntro
        id="our-academy"
        eyebrow={t("academy.eyebrow")}
        title={t("academy.title")}
        text={t("academy.text")}
        action={<ArrowLink href="/about/what-we-do">{t("academy.action")}</ArrowLink>}
      />
      <PurposePanel />
      <PrinciplesSection />
      <WaySection />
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
