import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/lib/site-config";

const questions = ["who", "language", "certificate", "cost"] as const;

export function FaqSection() {
  const t = useTranslations("Home.faq");
  const tFooter = useTranslations("Footer");
  const { email, phone } = siteConfig.contact;

  return (
    <section className="container-site grid gap-12 py-20 md:py-28 lg:grid-cols-[1fr_22rem] lg:gap-16">
      <div>
        <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
        <h2 className="mt-3 text-title uppercase">{t("title")}</h2>

        <Accordion type="single" collapsible className="mt-10 border-y border-border">
          {questions.map((key) => (
            <AccordionItem key={key} value={key} className="border-border">
              <AccordionTrigger className="items-center rounded-none py-6 text-base font-semibold hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden">
                {t(`items.${key}.q`)}
                <PlusIcon
                  className="size-4 shrink-0 text-brand transition-transform duration-200 group-aria-expanded/accordion-trigger:rotate-45"
                  aria-hidden="true"
                />
              </AccordionTrigger>
              <AccordionContent className="max-w-2xl pb-6 text-base leading-relaxed text-muted-foreground">
                {t(`items.${key}.a`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <aside className="h-fit rounded-2xl bg-cream p-8">
        <h3 className="text-2xl font-bold">{t("asideTitle")}</h3>
        <p className="mt-3 leading-relaxed text-muted-foreground">{t("asideText")}</p>
        <dl className="mt-8 space-y-5">
          <div>
            <dt className="eyebrow text-[0.7rem] text-brand-deep">{t("emailLabel")}</dt>
            <dd className="mt-1">
              <a href={`mailto:${email}`} className="hover:underline">
                {email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-[0.7rem] text-brand-deep">{t("phoneLabel")}</dt>
            <dd className="mt-1">
              <a href={`tel:${phone.replaceAll("-", "")}`} className="hover:underline">
                {phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-[0.7rem] text-brand-deep">{t("visitLabel")}</dt>
            <dd className="mt-1 leading-relaxed">{tFooter("address")}</dd>
          </div>
        </dl>
        <Button asChild variant="secondary" size="lg" className="mt-8">
          <Link href="/contact">{t("contactButton")}</Link>
        </Button>
      </aside>
    </section>
  );
}
