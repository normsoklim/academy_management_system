import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { InlineScript } from "@/components/site/InlineScript";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SiteFooter } from "@/components/site/SiteFooter";
import { REFRESH_POSITION_SCRIPT } from "@/components/site/refresh-position";
import { ScrollReveal } from "@/components/site/ScrollReveal";
import { ScrollToTopOnRefresh } from "@/components/site/ScrollToTop";
import { SiteHeader } from "@/components/site/SiteHeader";
import { LearnNav } from "@/features/learning/components/LearnNav";
import { REMEMBERED_SCRIPT } from "@/features/membership/remembered";
import { routing } from "@/i18n/routing";
import { SessionProvider } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { Suspense } from "react";
import { pageMetadata, siteUrl } from "@/lib/seo";

import { fontVariables } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return {
    ...(await pageMetadata(t("title"), t("description"))),
    metadataBase: siteUrl,
    title: { default: t("title"), template: `%s | ${t("title")}` },
  };
}

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();

  return (
    <html lang={locale} suppressHydrationWarning className={`${fontVariables} h-full`}>
      <body className="flex min-h-full flex-col">
        {features.membership ? <InlineScript html={REMEMBERED_SCRIPT} /> : null}
        <NextIntlClientProvider>
          <SessionProvider>
            <SiteChrome learn={<SiteHeader nav={<LearnNav />} />}>
              <SiteHeader />
            </SiteChrome>
            <main id="main-content" className="flex flex-1 flex-col">
              {children}
            </main>
            <SiteChrome>
              <SiteFooter />
            </SiteChrome>
            <InlineScript html={REFRESH_POSITION_SCRIPT} />
            <ScrollToTopOnRefresh />
            {/* usePathname needs Suspense under cacheComponents. */}
            <Suspense>
              <ScrollReveal />
            </Suspense>
          </SessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
