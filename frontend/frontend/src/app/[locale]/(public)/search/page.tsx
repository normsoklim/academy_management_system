import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import {
  readQuery,
  SearchForm,
  SearchResults,
  SearchSkeleton,
  type RawParams,
} from "@/features/search/components/SearchResults";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Search");
  // Result pages are thin and endless; keep them out of search engines.
  return { ...(await pageMetadata(t("metaTitle"), t("lead"))), robots: { index: false } };
}

async function Form({ searchParams }: { searchParams: Promise<RawParams> }) {
  return <SearchForm query={readQuery(await searchParams)} />;
}

async function Results({ searchParams }: { searchParams: Promise<RawParams> }) {
  return <SearchResults query={readQuery(await searchParams)} />;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const t = await getTranslations("Search");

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
                <Form searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>
      <div className="container-site pt-10 pb-20">
        <Suspense fallback={<SearchSkeleton />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
