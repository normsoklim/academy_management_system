"use client";

import { GlobeIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const pillClass =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none";

type Props = { className?: string; compact?: boolean; onSelect?: () => void };

// Full: every locale as a pill. Compact (header): one link to the other language.
// Keeps the query string (catalog filters). Reading it needs Suspense under cacheComponents;
// the prerendered fallback links to the bare path until the page hydrates.
export function LocaleSwitcher(props: Props) {
  if (routing.locales.length < 2) return null;
  return (
    <Suspense fallback={<LocaleLinks {...props} search="" />}>
      <LocaleLinksWithQuery {...props} />
    </Suspense>
  );
}

function LocaleLinksWithQuery(props: Props) {
  return <LocaleLinks {...props} search={useSearchParams().toString()} />;
}

function LocaleLinks({ className, compact = false, onSelect, search }: Props & { search: string }) {
  const t = useTranslations("LocaleSwitcher");
  const current = useLocale();
  const pathname = usePathname();
  const href = search ? `${pathname}?${search}` : pathname;
  const locales = compact ? routing.locales.filter((l) => l !== current) : routing.locales;

  return (
    <nav aria-label={t("label")} className={cn("flex items-center gap-1 text-sm", className)}>
      {locales.map((locale) => (
        <Link
          key={locale}
          href={href}
          locale={locale}
          lang={locale}
          hrefLang={locale}
          onClick={onSelect}
          aria-current={locale === current ? "true" : undefined}
          className={cn(
            pillClass,
            locale === current ? "bg-nav-pill text-brand" : "text-muted-foreground",
          )}
        >
          {compact && <GlobeIcon className="size-4" aria-hidden="true" />}
          {t("locale", { locale })}
        </Link>
      ))}
    </nav>
  );
}
