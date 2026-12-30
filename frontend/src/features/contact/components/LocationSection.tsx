import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

import { officeMapUrl } from "../data";

export function LocationSection() {
  const t = useTranslations("Contact.location");
  const address = useTranslations("Footer")("address");

  return (
    <section className="container-site py-16">
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="flex min-h-[28rem] flex-col rounded-2xl bg-card p-7 shadow-[0_20px_40px_-24px_rgb(37_36_34/0.25)]">
          <p className="eyebrow text-muted-foreground">{t("eyebrow")}</p>
          <h2 className="mt-3 text-title">{t("title")}</h2>
          <address className="mt-6 not-italic text-muted-foreground">{address}</address>
          <Button asChild className="mt-auto self-start rounded-full">
            <a href={officeMapUrl} target="_blank" rel="noopener noreferrer">
              {t("openMap")}
              <ArrowUpRightIcon aria-hidden />
            </a>
          </Button>
        </div>
        <div
          role="img"
          aria-label={t("mapPlaceholder")}
          className="flex min-h-80 items-center justify-center rounded-2xl bg-foreground/8 p-6 text-center text-muted-foreground lg:min-h-0"
        >
          {t("mapPlaceholder")}
        </div>
      </div>
    </section>
  );
}
