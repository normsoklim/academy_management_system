import { ArrowUpRightIcon, MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { divisions } from "../data";

const linkClass =
  "group flex items-center gap-4 rounded-lg px-6 py-4 outline-none transition-colors hover:bg-cream focus-visible:ring-3 focus-visible:ring-ring";

export function ContactDirectory() {
  const t = useTranslations("Contact.directory");

  return (
    <section className="container-site py-16">
      <h2 className="text-title">{t("title")}</h2>
      <p className="mt-4 max-w-2xl text-muted-foreground">{t("lead")}</p>
      <ul className="mt-10 grid gap-6">
        {divisions.map(({ key, phone, email, mapUrl }) => {
          const rows = [
            {
              id: "phone",
              Icon: PhoneIcon,
              label: t("phone"),
              value: phone,
              href: `tel:${phone.replaceAll("-", "")}`,
              tone: "bg-brand/10 text-brand-deep",
            },
            {
              id: "email",
              Icon: MailIcon,
              label: t("email"),
              value: email,
              href: `mailto:${email}`,
              tone: "bg-brand/10 text-brand-deep",
            },
            ...(mapUrl
              ? [
                  {
                    id: "location",
                    Icon: MapPinIcon,
                    label: t("location"),
                    value: t("openLocation"),
                    href: mapUrl,
                    tone: "bg-emerald-50 text-emerald-700",
                  },
                ]
              : []),
          ];
          return (
            <li
              key={key}
              className="relative overflow-hidden rounded-2xl border-t-2 border-brand bg-card shadow-[0_20px_40px_-24px_rgb(37_36_34/0.25)]"
            >
              <span
                aria-hidden
                className="absolute -top-6 -right-6 size-20 rounded-full bg-brand/5"
              />
              <div className="relative flex items-center gap-4 p-6">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
                  <PhoneIcon aria-hidden className="size-6" />
                </span>
                <div>
                  <h3 className="text-2xl font-bold md:text-3xl">{t(`divisions.${key}`)}</h3>
                  <p className="eyebrow text-brand-deep">{t("contactInfo")}</p>
                </div>
              </div>
              <ul>
                {rows.map(({ id, Icon, label, value, href, tone }) => (
                  <li key={id} className="border-t border-border">
                    <a
                      href={href}
                      className={linkClass}
                      {...(id === "location" && { target: "_blank", rel: "noopener noreferrer" })}
                    >
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
                      >
                        <Icon aria-hidden className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{label}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {value}
                        </span>
                      </span>
                      <ArrowUpRightIcon aria-hidden className="size-4 text-muted-foreground" />
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
