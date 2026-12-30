import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

export type Crumb = { label: string; href?: string };

// "Academy / Who we are". The first crumb is always the home page.
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const t = useTranslations("Breadcrumbs");
  const all: Crumb[] = [{ label: t("home"), href: "/" }, ...items];

  return (
    <nav aria-label={t("label")}>
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {all.map((crumb, i) => {
          const last = i === all.length - 1;
          return (
            <li key={`${crumb.label}-${i}`} className="flex items-center gap-2">
              {crumb.href && !last ? (
                <Link href={crumb.href} className="hover:text-brand-deep hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="text-foreground/70">
                  {crumb.label}
                </span>
              )}
              {!last && (
                <span aria-hidden="true" className="text-muted-foreground">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
