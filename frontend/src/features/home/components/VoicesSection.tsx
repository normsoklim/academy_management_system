import { QuoteIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const voices = ["sme", "young", "corporate"] as const;

export function VoicesSection() {
  const t = useTranslations("Home.voices");

  return (
    <section className="bg-cream py-20 md:py-24">
      <div className="container-site">
        <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
        <h2 className="mt-3 text-title">{t("title")}</h2>

        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {voices.map((key, i) => {
            const dark = i === 0;
            return (
              <li key={key}>
                <figure
                  className={cn(
                    "flex h-full flex-col rounded-2xl p-8",
                    dark ? "bg-ink text-white" : "border border-border bg-card",
                  )}
                >
                  <QuoteIcon className="size-7 fill-brand text-brand" aria-hidden="true" />
                  <blockquote
                    className={cn(
                      "mt-6 text-[1.05rem] leading-relaxed",
                      !dark && "text-foreground/90",
                    )}
                  >
                    {t(`items.${key}.quote`)}
                  </blockquote>
                  <figcaption className="mt-auto pt-8">
                    <span className="block font-bold">{t(`items.${key}.name`)}</span>
                    <span
                      className={cn("text-sm", dark ? "text-white/70" : "text-muted-foreground")}
                    >
                      {t(`items.${key}.role`)}
                    </span>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
