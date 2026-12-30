import { useTranslations } from "next-intl";

export function TrainersHero() {
  const t = useTranslations("Trainers");

  return (
    <section className="px-3 pt-3 md:px-6">
      <div className="mx-auto max-w-[90rem] rounded-2xl bg-linear-to-r from-brand-section-to to-charcoal py-24 text-white md:py-32">
        <div className="container-site">
          <p className="eyebrow inline-block rounded-full border border-white/40 px-4 py-1.5">
            {t("eyebrow")}
          </p>
          <h1 className="mt-6 max-w-3xl text-display">{t("title")}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white md:text-xl">{t("lead")}</p>
        </div>
      </div>
    </section>
  );
}
