import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContactDirectory } from "@/features/contact/components/ContactDirectory";
import { ContactHero } from "@/features/contact/components/ContactHero";
import { InquirySection } from "@/features/contact/components/InquirySection";
import { LocationSection } from "@/features/contact/components/LocationSection";
import { OpeningHours } from "@/features/contact/components/OpeningHours";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contact");
  return pageMetadata(t("metaTitle"), t("hero.lead"));
}

// Sections follow the prototype (PDF pages 18 to 19); the inquiry form is added from PLAN T2.8.
export default function ContactPage() {
  return (
    <>
      <ContactHero />
      <ContactDirectory />
      <OpeningHours />
      <LocationSection />
      <InquirySection />
    </>
  );
}
