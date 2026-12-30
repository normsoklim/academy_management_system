import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AccountMenu } from "./AccountMenu";
import { HeaderSearch } from "./HeaderSearch";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { Logo } from "./Logo";
import { MainNav } from "./MainNav";
import { MobileNav } from "./MobileNav";
import { features } from "@/lib/features";

/** `nav` replaces the main navigation on the pages of the online LMS. */
export function SiteHeader({ nav }: { nav?: ReactNode }) {
  const t = useTranslations("Nav");

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6">
      <a
        href="#main-content"
        className="sr-only rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 rounded-2xl bg-white/95 pr-2 pl-4 shadow-[0_12px_32px_-12px_rgb(37_36_34/0.18)] backdrop-blur md:pr-3 md:pl-5">
        {/* Main nav sits beside the logo; search, language and login stay on the right. */}
        <div className="flex items-center gap-6">
          <Logo />
          {/* The LMS adds a fifth item, so its header needs the wider breakpoint. */}
          <div className={features.lms ? "hidden xl:block" : "hidden lg:block"}>
            {nav ?? <MainNav />}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <HeaderSearch />
          <LocaleSwitcher compact className="hidden lg:flex" />
          <AccountMenu />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
