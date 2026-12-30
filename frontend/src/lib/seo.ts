import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

// T3.7: absolute URLs for Open Graph, the sitemap and robots.txt. Set per environment.
export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");

// Next.js does not copy a page's title into Open Graph, and a page's openGraph replaces the
// layout's, so every page builds its metadata here.
export async function pageMetadata(title: string, description?: string): Promise<Metadata> {
  const [current, t] = await Promise.all([getLocale(), getTranslations("Metadata")]);
  // A plain string, so the Khmer check below also compiles while Khmer is off (i18n/routing.ts).
  const locale: string = current;
  // app/[locale]/opengraph-image.tsx; named here because a page's openGraph drops inherited images.
  const image = { url: `/${locale}/opengraph-image`, width: 1200, height: 630, alt: t("title") };
  return {
    title,
    description,
    // "./" is the current page without its query string; metadataBase makes it absolute.
    alternates: { canonical: "./" },
    openGraph: {
      url: "./",
      type: "website",
      siteName: t("title"),
      locale: locale === "km" ? "km_KH" : "en_US",
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
