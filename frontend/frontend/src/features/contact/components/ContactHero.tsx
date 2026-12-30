import { ClockIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { useTranslations } from "next-intl";

export function ContactHero() {
  const t = useTranslations("Contact");
  const chips = [
    { Icon: PhoneIcon, text: t("hero.support") },
    { Icon: ClockIcon, text: t("hero.hours") },
    { Icon: MapPinIcon, text: t("hero.location") },
  ];

  return (
    <section className="px-3 pt-3 md:px-6">
      <div className="mx-auto max-w-[90rem] rounded-2xl bg-footer bg-[radial-gradient(ellipse_at_40%_40%,rgb(52_84_58/0.45),transparent_60%)] text-white">
        <div className="container-site py-20 md:py-28">
          <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-1.5 text-white">
            <span aria-hidden className="size-1.5 rounded-full bg-white" />
            {t("hero.eyebrow")}
          </p>
          <h1 className="mt-6 max-w-3xl text-display text-white">{t("hero.title")}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/90 md:text-xl">
            {t("hero.lead")}
          </p>
          <ul className="mt-8 flex flex-wrap gap-3">
            {chips.map(({ Icon, text }) => (
              <li
                key={text}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm text-white"
              >
                <Icon aria-hidden className="size-4" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
