import {
  BotIcon,
  CalculatorIcon,
  ChartLineIcon,
  CoinsIcon,
  LaptopIcon,
  LockIcon,
  type LucideIcon,
  MegaphoneIcon,
  ReceiptTextIcon,
  RocketIcon,
  ScaleIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

// Nine subject areas from the prototype, each mapped to one of the six category codes.
const subjects = [
  { key: "legal", icon: ScaleIcon, category: "LAW" },
  { key: "tax", icon: CalculatorIcon, category: "TAX" },
  { key: "it", icon: LaptopIcon, category: "IT" },
  { key: "ai", icon: BotIcon, category: "AI" },
  { key: "cyber", icon: LockIcon, category: "IT" },
  { key: "business", icon: ChartLineIcon, category: "BUS" },
  { key: "marketing", icon: MegaphoneIcon, category: "BUS" },
  { key: "finance", icon: CoinsIcon, category: "BUS" },
  { key: "taxPlanning", icon: ReceiptTextIcon, category: "TAX" },
] as const satisfies { key: string; icon: LucideIcon; category: string }[];

const audiences = [
  { key: "smes", icon: StoreIcon },
  { key: "startups", icon: RocketIcon },
  { key: "owners", icon: UsersIcon },
] as const satisfies { key: string; icon: LucideIcon }[];

export function CoreCoursesSection() {
  const t = useTranslations("Home.core");

  return (
    <section className="relative overflow-hidden bg-linear-to-br from-brand-section-from to-brand-section-to text-white">
      <div className="container-site pt-20 pb-36 md:pt-24">
        <div className="text-center">
          <p className="eyebrow text-white">{t("eyebrow")}</p>
          <h2 className="mt-3 text-title">{t("title")}</h2>
        </div>

        <ul className="mx-auto mt-14 flex max-w-6xl flex-wrap justify-center gap-y-10">
          {subjects.map(({ key, icon: Icon, category }) => (
            <li key={key} className="w-1/2 px-2 sm:w-1/3 lg:w-1/5">
              <Link
                href={`/courses?category=${category}`}
                className="group flex flex-col items-center rounded-2xl p-2 text-center focus-visible:ring-3 focus-visible:ring-white focus-visible:outline-none"
              >
                <span className="flex size-15 items-center justify-center rounded-full border-2 border-white/85 transition-colors group-hover:bg-white group-hover:text-brand-deep">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="mt-4 text-[1.05rem] font-bold">{t(`items.${key}.name`)}</span>
                <span className="mt-1 max-w-[12rem] text-sm text-white">
                  {t(`items.${key}.tagline`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mx-auto mt-16 flex max-w-3xl items-center gap-5">
          <span className="h-px flex-1 bg-white/40" />
          <h3 className="eyebrow text-sm">{t("empower")}</h3>
          <span className="h-px flex-1 bg-white/40" />
        </div>
        <ul className="mx-auto mt-8 grid max-w-4xl gap-8 sm:grid-cols-3">
          {audiences.map(({ key, icon: Icon }) => (
            <li key={key} className="flex flex-col items-center text-center">
              <Icon className="size-7" aria-hidden="true" />
              <span className="mt-3 font-bold">{t(`audiences.${key}.name`)}</span>
              <span className="mt-1 text-sm text-white">{t(`audiences.${key}.tagline`)}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Curved bottom edge into the page background */}
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-16 w-full md:h-24"
      >
        <path d="M0 120 C 480 90, 960 60, 1440 0 L1440 120 Z" fill="white" fillOpacity="0.18" />
        <path d="M0 120 C 520 112, 980 90, 1440 40 L1440 120 Z" className="fill-background" />
      </svg>
    </section>
  );
}
