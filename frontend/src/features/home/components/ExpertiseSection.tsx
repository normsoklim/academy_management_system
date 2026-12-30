import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";

const items = ["consultancy", "training", "coaching", "teamwork", "web", "hr"] as const;

export function ExpertiseSection() {
  const t = useTranslations("Home");

  return (
    <section className="container-site py-20 md:py-28">
      <p className="eyebrow text-brand-deep">{t("programs.eyebrow")}</p>
      <h2 className="mt-3 text-title uppercase">{t("programs.title")}</h2>
      <p className="mt-4 text-muted-foreground">{t("programs.lead")}</p>

      <h2 id="expertise" className="mt-20 text-title">
        {t("expertise.title")}
      </h2>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-10">
        <div className="flex min-h-80 items-end rounded-2xl bg-linear-to-b from-[#303a3f] to-[#121614] p-7 lg:min-h-0">
          <p className="max-w-[14ch] text-2xl leading-tight font-bold text-white md:text-[1.75rem]">
            {t("expertise.poster")}
          </p>
        </div>

        <ol className="grid gap-x-8 sm:grid-cols-2">
          {items.map((key, i) => (
            <li key={key} className="flex flex-col border-t border-border py-7">
              <span className="text-sm font-bold text-brand-deep">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 text-xl font-semibold tracking-tight">
                {t(`expertise.items.${key}.title`)}
              </h3>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
                {t(`expertise.items.${key}.text`)}
              </p>
              <ArrowLink href="/about/what-we-do" underline className="mt-5">
                {t("expertise.readMore")}
                <span className="sr-only">: {t(`expertise.items.${key}.title`)}</span>
              </ArrowLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
