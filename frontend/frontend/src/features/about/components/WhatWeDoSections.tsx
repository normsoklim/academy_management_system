import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";
import { NumberedList } from "@/components/site/NumberedList";

const services = [
  { key: "training", href: "/courses" },
  { key: "events", href: "/events" },
  { key: "organization", href: "/contact" },
] as const;

export function HelpSection() {
  const t = useTranslations("About.what.help");

  return (
    <section id="how-we-can-help" className="bg-cream py-20 md:py-28">
      <div className="container-site">
        <div className="text-center">
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="mx-auto mt-4 max-w-[16ch] text-subtitle md:text-[2.75rem]">
            {t("title")}
          </h2>
        </div>
        <ol className="mt-14 border-t border-border">
          {services.map(({ key, href }, i) => (
            <li
              key={key}
              className="grid gap-4 border-b border-border py-10 last:border-b-0 md:grid-cols-[4rem_1fr_1fr] md:gap-8"
            >
              <span className="text-sm text-brand-deep md:pt-3">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="text-2xl font-bold tracking-tight md:text-[2rem]">
                {t(`${key}.title`)}
              </h3>
              <div>
                <p className="leading-relaxed text-foreground/80">{t(`${key}.text`)}</p>
                <ArrowLink href={href} className="mt-5">
                  {t(`${key}.action`)}
                </ArrowLink>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ApproachSection() {
  const t = useTranslations("About.what.approach");

  return (
    <section className="container-site grid items-start gap-10 py-20 md:py-24 lg:grid-cols-2 lg:gap-16">
      {/* Placeholder for the academy classroom photo (T1.4). */}
      <div className="flex min-h-72 items-end rounded-2xl bg-charcoal-from p-6 md:min-h-[26rem]">
        <p className="eyebrow text-[0.7rem] text-white">{t("caption")}</p>
      </div>
      <div>
        <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
        <h2 className="mt-4 mb-8 max-w-[14ch] text-subtitle md:text-[2.75rem]">{t("title")}</h2>
        <NumberedList items={[t("items.one"), t("items.two"), t("items.three")]} />
        <ArrowLink href="/about" className="mt-8">
          {t("action")}
        </ArrowLink>
      </div>
    </section>
  );
}
