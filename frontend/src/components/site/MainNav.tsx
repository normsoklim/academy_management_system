"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { currentLink, isActive, isGroup, mainNav } from "./nav-items";

// Hover: a soft pill grows out from the centre behind the label (off with reduced motion).
export const navItemClass =
  "relative isolate inline-flex h-10 items-center rounded-full px-4 text-[0.95rem] font-semibold text-foreground transition-colors before:absolute before:inset-0 before:-z-10 before:scale-x-50 before:scale-y-75 before:rounded-full before:bg-foreground/[0.06] before:opacity-0 before:transition-all before:duration-300 before:ease-out hover:bg-transparent hover:before:scale-100 hover:before:opacity-100 focus:bg-transparent focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none motion-reduce:before:transition-none";
export const navActiveClass = "bg-white text-brand shadow-[0_2px_8px_-2px_rgb(37_36_34/0.12)]";

// Desktop navigation (lg and up). Dropdowns follow the prototype's Training menu.
export function MainNav() {
  return (
    <Suspense fallback={<MainNavLinks search="" />}>
      <MainNavWithQuery />
    </Suspense>
  );
}

// Reading the query string needs Suspense under cacheComponents (see LocaleSwitcher).
function MainNavWithQuery() {
  return <MainNavLinks search={useSearchParams().toString()} />;
}

function MainNavLinks({ search }: { search: string }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <NavigationMenu viewport={false} aria-label={t("mainNav")}>
      <NavigationMenuList className="gap-0.5 rounded-full p-1">
        {mainNav.map((entry) => {
          if (!isGroup(entry)) {
            const active = isActive(pathname, [entry.href]);
            return (
              <NavigationMenuItem key={entry.key}>
                <NavigationMenuLink asChild>
                  <Link
                    href={entry.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(navItemClass, active && navActiveClass)}
                  >
                    {t(entry.key)}
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            );
          }
          const current = currentLink(entry.links, pathname, search);
          return (
            <NavigationMenuItem key={entry.key}>
              <NavigationMenuTrigger
                className={cn(
                  navItemClass,
                  "w-auto gap-0.5 bg-transparent data-open:bg-transparent data-open:text-brand data-open:before:scale-100 data-open:before:opacity-100 data-open:hover:bg-transparent data-open:focus:bg-transparent",
                  isActive(pathname, entry.activePrefixes) && navActiveClass,
                )}
              >
                {t(entry.key)}
              </NavigationMenuTrigger>
              <NavigationMenuContent className="mt-3! min-w-60 rounded-2xl! border border-border/60 bg-card p-2! shadow-[0_24px_48px_-16px_rgb(37_36_34/0.25)]! ring-0!">
                <ul className="flex flex-col">
                  {entry.links.map((link) => (
                    <li key={link.key}>
                      <NavigationMenuLink asChild>
                        <Link
                          href={link.href}
                          aria-current={link === current ? "page" : undefined}
                          className="block rounded-xl px-4 py-2.5 text-[0.95rem] font-semibold text-foreground hover:bg-cream focus:bg-cream"
                        >
                          {t(link.key)}
                        </Link>
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          );
        })}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
