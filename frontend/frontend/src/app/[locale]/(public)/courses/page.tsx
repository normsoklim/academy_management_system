import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CatalogResults } from "@/features/catalog/components/CatalogResults";
import { CatalogSkeleton, HeroSearch } from "@/features/catalog/components/Controls";
import { parseCatalogQuery, type RawParams } from "@/features/catalog/query";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Catalog");
  return pageMetadata(t("metaTitle"), t("lead"));
}

async function Search({ searchParams }: { searchParams: Promise<RawParams> }) {
  return <HeroSearch q={parseCatalogQuery(await searchParams)} />;
}

export default async function CoursesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const t = await getTranslations("Catalog");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-9">
          <Breadcrumbs items={[{ label: t("crumb") }]} />
          <div className="mt-6 flex flex-wrap items-end gap-x-16 gap-y-7">
            <div className="min-w-0 grow-[999] basis-[320px] lg:basis-[520px]">
              <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
              <h1 className="mt-3 text-title">{t("title")}</h1>
              <p className="mt-4 max-w-[620px] text-[17px] leading-[1.7] text-muted-foreground">
                {t("lead")}
              </p>
            </div>
            <div className="min-w-0 grow basis-[320px] lg:basis-[400px]">
              <Suspense fallback={<div className="h-[54px] rounded-full bg-card" />}>
                <Search searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>
      {/* Wider than the rest of the site, so card text wraps less in three columns. */}
      <div className="contents [--container-site:88rem]">
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogResults searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
