import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Breadcrumbs, type Crumb } from "./Breadcrumbs";

type PageHeroProps = {
  breadcrumbs: Crumb[];
  eyebrow: string;
  title: string;
  lead: string;
  action?: ReactNode;
  tagline: string;
};

// Inner-page hero from the prototype: huge title ending in a red dot, lead on the right,
// and a thin footer row (academy name, tagline).
export function PageHero({ breadcrumbs, eyebrow, title, lead, action, tagline }: PageHeroProps) {
  const t = useTranslations("Footer");

  return (
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site pt-8">
        <Breadcrumbs items={breadcrumbs} />
        <div className="grid gap-10 pt-14 pb-14 lg:grid-cols-[1.35fr_1fr] lg:gap-16 lg:pt-16 lg:pb-20">
          <div>
            <p className="eyebrow text-brand-deep">{eyebrow}</p>
            <h1 className="mt-4 text-mega">
              {title}
              <span className="text-brand" aria-hidden="true">
                .
              </span>
            </h1>
          </div>
          <div className="lg:pt-6">
            <p className="text-lg leading-relaxed text-foreground/80 md:text-xl">{lead}</p>
            {action && <div className="mt-6">{action}</div>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border py-4 text-xs tracking-[0.08em]">
          <span className="uppercase">{t("academyName")}</span>
          <span className="text-foreground/80">{tagline}</span>
        </div>
      </div>
    </section>
  );
}
