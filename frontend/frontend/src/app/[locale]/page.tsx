import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CoreCoursesSection } from "@/features/home/components/CoreCoursesSection";
import { ExpertiseSection } from "@/features/home/components/ExpertiseSection";
import { FaqSection } from "@/features/home/components/FaqSection";
import { HeroSection } from "@/features/home/components/HeroSection";
import { IntroSection } from "@/features/home/components/IntroSection";
import { NextStepSection } from "@/features/home/components/NextStepSection";
import { TrainerHighlightsSection } from "@/features/home/components/TrainerHighlightsSection";
import { UpcomingEventsSection } from "@/features/home/components/UpcomingEventsSection";
import { VoicesSection } from "@/features/home/components/VoicesSection";
import { MemberHero } from "@/features/member-home/components/MemberHero";
import { MemberHome, MemberSwitch } from "@/features/member-home/components/MemberHome";
import { MemberPrices } from "@/features/member-home/components/MemberPrices";
import { MyEnrollments } from "@/features/member-home/components/MyEnrollments";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");
  const tMeta = await getTranslations("Metadata");
  // The layout's title template skips the page at its own level, so Home builds its title in full.
  return pageMetadata(`${tMeta("title")} | ${t("metaTitle")}`, tMeta("description"));
}

// Everyone gets the public page; an active member's own sections take over once we know them.
export default function HomePage() {
  return (
    <MemberHome>
      <MemberSwitch
        member={
          <>
            <MemberHero />
            <MyEnrollments />
          </>
        }
      >
        <HeroSection />
      </MemberSwitch>
      <CoreCoursesSection />
      <MemberSwitch member={<MemberPrices />} />
      <IntroSection />
      <MemberSwitch>
        <UpcomingEventsSection />
      </MemberSwitch>
      <ExpertiseSection />
      <MemberSwitch>
        <TrainerHighlightsSection />
      </MemberSwitch>
      <VoicesSection />
      <FaqSection />
      <NextStepSection />
    </MemberHome>
  );
}
