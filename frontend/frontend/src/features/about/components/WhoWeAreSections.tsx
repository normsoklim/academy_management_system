import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";
import { NumberedList } from "@/components/site/NumberedList";
import { cn } from "@/lib/utils";

export function PurposePanel() {
  const t = useTranslations("About.who.purpose");

  return (
    <section className="container-site pb-20 md:pb-24">
      {/* Placeholder for the academy classroom photo (T1.4). */}
      <div className="flex min-h-[24rem] items-end rounded-3xl bg-linear-to-r from-charcoal to-[#3a3f3a] p-8 text-white md:min-h-[32rem] md:p-12">
        <div className="max-w-2xl">
          <p className="eyebrow text-[0.7rem] text-white/85">{t("eyebrow")}</p>
          <p className="mt-4 text-2xl leading-tight font-bold tracking-tight md:text-[2.4rem]">
            {t("text")}
          </p>
        </div>
      </div>
    </section>
  );
}

const principles = ["people", "industry", "growth"] as const;

export function PrinciplesSection() {
  const t = useTranslations("About.who.principles");

  return (
    <section className="bg-cream py-20 md:py-24">
      <div className="container-site">
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-10">
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="max-w-[18ch] text-subtitle md:text-[2.75rem]">{t("title")}</h2>
        </div>
        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {principles.map((key, i) => {
            const dark = i === 1;
            return (
              <li
                key={key}
                className={cn(
                  "flex min-h-64 flex-col rounded-2xl p-7",
                  dark ? "bg-charcoal text-white" : "border border-border bg-card",
                )}
              >
                <span className={cn("text-xs", dark ? "text-white/80" : "text-brand-deep")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-12 text-2xl font-bold tracking-tight">{t(`${key}.title`)}</h3>
                <p
                  className={cn(
                    "mt-3 leading-relaxed",
                    dark ? "text-white/85" : "text-foreground/80",
                  )}
                >
                  {t(`${key}.text`)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function WaySection() {
  const t = useTranslations("About.who.way");

  return (
    <section className="container-site grid gap-10 py-20 md:py-24 lg:grid-cols-2 lg:gap-16">
      <div>
        <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
        <h2 className="mt-4 max-w-[14ch] text-subtitle md:text-[2.75rem]">{t("title")}</h2>
        <ArrowLink href="/#expertise" className="mt-10">
          {t("action")}
        </ArrowLink>
      </div>
      <NumberedList items={[t("items.one"), t("items.two"), t("items.three")]} />
    </section>
  );
}
