import { useTranslations } from "next-intl";
import { InquiryForm } from "./InquiryForm";

export function InquirySection() {
  const t = useTranslations("Contact.form");
  return (
    <section id="inquiry" className="bg-cream py-16 md:py-24">
      <div className="container-site grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="text-title mt-3">{t("title")}</h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="rounded-2xl bg-card p-6 md:p-8">
          <InquiryForm />
        </div>
      </div>
    </section>
  );
}
