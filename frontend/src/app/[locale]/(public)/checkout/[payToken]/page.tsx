import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Checkout, CheckoutSkeleton } from "@/features/checkout/components/Checkout";
import { features } from "@/lib/features";

// The address holds the pay link: keep it out of search engines, share cards and Referer headers.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Checkout");
  return {
    title: t("title"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
  };
}

// Pay links are only known at request time, and the header reads the path, so there is no shell to prerender.
export const instant = false;

export default async function CheckoutPage() {
  if (!features.payments) notFound();
  const t = await getTranslations("Checkout");
  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-9">
          <Breadcrumbs items={[{ label: t("title") }]} />
          <h1 className="mt-6 text-title">{t("title")}</h1>
        </div>
      </section>
      <div className="container-site py-8 pb-20 md:pb-28">
        <Suspense fallback={<CheckoutSkeleton />}>
          <Checkout />
        </Suspense>
      </div>
    </>
  );
}
