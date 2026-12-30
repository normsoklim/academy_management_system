import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const cards = [
  { key: "who", index: "01", href: "/about", dark: false },
  { key: "what", index: "02", href: "/about/what-we-do", dark: true },
] as const;

export function IntroSection() {
  const t = useTranslations("Home.intro");

  return (
    <section className="container-site py-20 md:py-28">
      <div className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-10">
        <p className="eyebrow max-w-[16rem] text-brand-deep">{t("eyebrow")}</p>
        <h2 className="max-w-[16ch] text-title">{t("title")}</h2>
      </div>

      <div className="mt-14 grid gap-5 md:grid-cols-2">
        {cards.map((card) => (
          <article
            key={card.key}
            className={cn(
              "flex flex-col rounded-3xl p-8 md:p-12",
              card.dark ? "bg-charcoal text-white" : "border border-border bg-cream",
            )}
          >
            <div className="flex items-center justify-between">
              <p className="eyebrow text-[0.7rem]">{t(`${card.key}.label`)}</p>
              <span
                className={cn("text-sm", card.dark ? "text-white/60" : "text-muted-foreground")}
              >
                {card.index}
              </span>
            </div>
            <h3 className="mt-10 text-subtitle">{t(`${card.key}.title`)}</h3>
            <p
              className={cn(
                "mt-6 leading-relaxed",
                card.dark ? "text-white/85" : "text-foreground/80",
              )}
            >
              {t(`${card.key}.text`)}
            </p>
            <Link
              href={card.href}
              className={cn(
                "group mt-auto flex items-center justify-between pt-6 font-bold focus-visible:underline focus-visible:outline-none",
                card.dark ? "mt-12" : "mt-10 border-t border-border",
              )}
            >
              <span>
                {t("readMore")}
                <span className="sr-only">: {t(`${card.key}.title`)}</span>
              </span>
              <ArrowUpRightIcon
                className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
