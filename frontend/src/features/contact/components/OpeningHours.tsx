import { useTranslations } from "next-intl";

const card =
  "flex items-center gap-4 rounded-2xl p-6 shadow-[0_20px_40px_-24px_rgb(37_36_34/0.25)]";

export function OpeningHours() {
  const t = useTranslations("Contact.hours");

  return (
    <section aria-label={t("label")} className="container-site">
      <div className="grid gap-6 md:grid-cols-2">
        <div className={`${card} bg-card`}>
          <span aria-hidden className="size-4 shrink-0 rounded-full bg-brand/80" />
          <dl>
            <dt className="eyebrow text-muted-foreground">{t("weekdays")}</dt>
            <dd className="text-xl font-bold">{t("weekdayHours")}</dd>
          </dl>
        </div>
        <div className={`${card} bg-footer text-white`}>
          <span aria-hidden className="size-4 shrink-0 rounded-full bg-emerald-300" />
          <dl>
            <dt className="eyebrow text-white/80">{t("weekend")}</dt>
            <dd className="text-xl font-bold">{t("closed")}</dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
