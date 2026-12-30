import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";

export function VerifyHero() {
  const t = useTranslations("Verify");
  return (
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site pt-8 pb-10">
        <Breadcrumbs items={[{ label: t("crumb") }]} />
        <div className="mt-6 max-w-[680px]">
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h1 className="mt-3 text-title">{t("title")}</h1>
          <p className="mt-4 text-[17px] leading-[1.7] text-muted-foreground">{t("lead")}</p>
        </div>
      </div>
    </section>
  );
}
