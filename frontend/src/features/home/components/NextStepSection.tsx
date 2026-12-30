import { useTranslations } from "next-intl";

import { NextStep } from "@/components/site/NextStep";

export function NextStepSection() {
  const t = useTranslations("Home.nextStep");

  return (
    <NextStep
      uppercase
      eyebrow={t("eyebrow")}
      title={t("title")}
      text={t("text")}
      links={[
        { eyebrow: t("linkEyebrow"), title: t("linkTitle"), href: "/contact" },
        { eyebrow: t("membershipEyebrow"), title: t("membershipTitle"), href: "/membership" },
      ]}
    />
  );
}
