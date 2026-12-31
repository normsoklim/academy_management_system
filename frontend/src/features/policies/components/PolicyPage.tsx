import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ArrowLink } from "@/components/site/ArrowLink";
import { PageHero } from "@/components/site/PageHero";
import { pageMetadata } from "@/lib/seo";

type Policy = "privacy" | "terms" | "refunds";

// The text is a placeholder. With the approved text: remove the draft notice and `robots` here, and
// add the pages to app/sitemap.ts and the site search (SearchResults.tsx).
export async function policyMetadata(policy: Policy): Promise<Metadata> {
  const t = await getTranslations("Policies");
  return {
    ...(await pageMetadata(t(`${policy}.title`), t(`${policy}.lead`))),
    robots: { index: false },
  };
}

export function PolicyPage({ policy }: { policy: Policy }) {
  const t = useTranslations("Policies");
  const sections = t.raw(`${policy}.sections`) as { title: string; text: string }[];

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: t(`${policy}.title`) }]}
        eyebrow={t("eyebrow")}
        title={t(`${policy}.title`)}
        lead={t(`${policy}.lead`)}
        tagline={t("tagline")}
      />
      <div className="container-site py-16 md:py-20">
        <div className="max-w-3xl">
          <div role="note" className="rounded-2xl border border-border bg-cream p-6">
            <p className="font-bold">{t("draftTitle")}</p>
            <p className="mt-2 leading-relaxed text-foreground/80">{t("draftText")}</p>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">{t("updated")}</p>
          <ol className="mt-4 border-t border-border">
            {sections.map(({ title, text }, i) => (
              <li key={title} className="border-b border-border py-8">
                <h2 className="flex gap-3 text-xl font-bold tracking-tight md:text-2xl">
                  <span aria-hidden="true" className="text-brand-deep">
                    {i + 1}.
                  </span>
                  {title}
                </h2>
                <p className="mt-3 leading-relaxed text-foreground/80">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 font-bold">{t("question")}</p>
          <ArrowLink href="/contact" className="mt-3">
            {t("contact")}
          </ArrowLink>
        </div>
      </div>
    </>
  );
}
