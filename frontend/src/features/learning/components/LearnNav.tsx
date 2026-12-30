"use client";

import { useTranslations } from "next-intl";

import { navActiveClass, navItemClass } from "@/components/site/MainNav";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/learn", key: "myLearning" },
  { href: "/learn/library", key: "library" },
  { href: "/learn/certificates", key: "certificates" },
] as const;

/** The pages of the online LMS: in the site header, and as a row under it below xl. */
export function LearnNav({ className }: { className?: string }) {
  const t = useTranslations("Learn.header");
  const pathname = usePathname();
  return (
    <nav aria-label={t("nav")} className={className}>
      <ul className="flex items-center gap-0.5 p-1">
        {ITEMS.map(({ href, key }) => {
          const active =
            pathname === href ||
            (key === "library" && /^\/learn\/(?:courses|pass)(?:\/|$)/.test(pathname));
          return (
            <li key={key} className="max-xl:flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  navItemClass,
                  "max-xl:h-11 max-xl:w-full max-xl:justify-center max-xl:px-2 max-xl:whitespace-nowrap",
                  active && navActiveClass,
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
