import { MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/lib/site-config";

import { Logo } from "./Logo";
import { FacebookIcon, LinkedinIcon } from "./SocialIcons";

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

const socialClass =
  "inline-flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/60 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:outline-none";

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  const year = await getCopyrightYear();
  const { phone, email } = siteConfig.contact;

  return (
    <footer className="bg-footer text-white/75">
      <div className="container-site flex flex-col items-start gap-7 py-9 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <Logo />

        <address className="space-y-2 text-sm not-italic">
          <p className="flex gap-2.5">
            <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("address")}
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <a
                href={`tel:${phone.replaceAll("-", "")}`}
                className="inline-flex items-center gap-2.5 hover:text-white"
              >
                <PhoneIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("phone")}: </span>
                {phone}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2.5 hover:text-white"
              >
                <MailIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("email")}: </span>
                {email}
              </a>
            </li>
          </ul>
        </address>

        <div className="flex items-center gap-3">
          <Button asChild variant="inverse">
            <Link href="/contact">{t("contactUs")}</Link>
          </Button>
          <ul aria-label={t("followUs")} className="flex gap-3">
            <li>
              <a
                href={siteConfig.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("facebook")}
                className={socialClass}
              >
                <FacebookIcon className="size-4" />
              </a>
            </li>
            <li>
              <a
                href={siteConfig.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("linkedin")}
                className={socialClass}
              >
                <LinkedinIcon className="size-4" />
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-site flex flex-col items-center gap-x-8 gap-y-3 py-4 text-xs text-white/60 md:flex-row md:justify-between">
          <p className="text-center">{t("copyright", { year, name: siteConfig.brand.name })}</p>
          <nav aria-label={t("policies")}>
            <ul className="flex flex-wrap justify-center gap-x-6">
              {(["privacy", "terms", "refunds"] as const).map((policy) => (
                <li key={policy}>
                  <Link
                    href={`/${policy}`}
                    className="inline-block rounded-sm py-1.5 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:outline-none"
                  >
                    {t(policy)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
