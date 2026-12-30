"use client";

import Image from "next/image";
import {
  ChevronDownIcon,
  ExternalLinkIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { isStaffRole, type StaffRole } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import {
  activeNavItem,
  canAccessAdminPath,
  navSections,
  visibleNavItems,
  type AdminNavGroup,
  type AdminNavItem,
} from "../nav";
import { ADMIN_BTN_PRIMARY } from "./AdminPage";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { useNavCounts } from "./useNavCounts";

// A display preference only, kept for a year so the menu stays closed after a reload.
const MENU_CLOSED = "admin_menu=closed";
const readMenuClosed = () =>
  typeof document !== "undefined" && document.cookie.split("; ").includes(MENU_CLOSED);
const saveMenuClosed = (closed: boolean) => {
  document.cookie = `${MENU_CLOSED}; path=/admin; max-age=${closed ? 31_536_000 : 0}; samesite=lax`;
};

function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-admin-bg px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-admin-border bg-white p-8 text-center">
        {children}
      </div>
    </div>
  );
}

/** Accountant and Trainer have no dashboard, so /admin sends them to their first section. */
function RedirectTo({ href }: { href: string }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  useEffect(() => router.replace(href), [router, href]);
  return (
    <p role="status" className="pt-8 text-center text-sm text-admin-muted">
      {t("loading")}
    </p>
  );
}

function SidebarContent({
  role,
  pathname,
  onNavigate,
  onChangePassword,
}: {
  role: StaffRole;
  pathname: string;
  onNavigate?: () => void;
  onChangePassword: (trigger: HTMLButtonElement) => void;
}) {
  const t = useTranslations("Admin");
  const { logout } = useSession();
  const activeItem = activeNavItem(pathname);
  const activeKey = activeItem?.parent ?? activeItem?.key;
  const counts = useNavCounts(role);
  const id = useId();
  // The category of this page is open, unless the person closed it. Others open on request.
  const [toggled, setToggled] = useState<Partial<Record<AdminNavGroup, boolean>>>({});

  const badge = (count: number | undefined) =>
    count ? (
      <span className="rounded-full bg-[#d5141c] px-2 py-0.5 text-[11px] leading-snug font-bold text-white">
        <span aria-hidden="true">{count}</span>
        <span className="sr-only">{t("navWaiting", { count })}</span>
      </span>
    ) : null;
  const link = ({ key, href, Icon, pages }: AdminNavItem) => {
    const active = activeKey === key;
    const openPage = pages?.find((page) => pathname.startsWith(page.href));
    const count = counts[key];
    return (
      <li key={key}>
        <NextLink
          href={href}
          onClick={onNavigate}
          aria-current={active && !openPage ? "page" : undefined}
          className={cn(
            "flex h-[42px] items-center justify-between gap-2 rounded-[10px] px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:ring-inset",
            active ? "bg-white/10 text-white" : "text-[#94a3b8] hover:bg-white/5 hover:text-white",
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <Icon aria-hidden="true" className="size-[18px] shrink-0" />
            <span>{t(`nav.${key}`)}</span>
          </span>
          {badge(count)}
        </NextLink>
        {active && pages ? (
          <ul className="mt-1 flex flex-col gap-0.5 pl-[30px]">
            {pages.map((page) => (
              <li key={page.key}>
                <NextLink
                  href={page.href}
                  onClick={onNavigate}
                  aria-current={openPage === page ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center rounded-[10px] px-3 text-[13px] font-semibold outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:ring-inset",
                    openPage === page ? "text-white" : "text-[#94a3b8]",
                  )}
                >
                  {t(`sectionTabs.${page.key}`)}
                </NextLink>
              </li>
            ))}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="relative flex h-full flex-col px-4 pt-7 pb-5">
      {onNavigate ? (
        <button
          type="button"
          onClick={onNavigate}
          aria-label={t("closeMenu")}
          className="absolute top-5 right-3 flex size-8 cursor-pointer items-center justify-center rounded-lg text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40"
        >
          <XIcon aria-hidden="true" className="size-4" />
        </button>
      ) : null}

      <NextLink
        href="/admin"
        onClick={onNavigate}
        aria-label={t("brandHome")}
        className="w-fit px-3 outline-none focus-visible:ring-3 focus-visible:ring-white/40"
      >
        <span className="flex items-center justify-center">
          <Image
            src="/academylogo-small.png"
            alt={t("brand")}
            width={800}
            height={147}
            priority
            sizes="(max-width: 640px) 145px, 166px"
            className="h-7 w-auto max-w-full object-contain"
          />
        </span>
      </NextLink>

      <nav aria-label={t("navLabel")} className="mt-7 flex-1 overflow-y-auto">
        <ul className="flex flex-col gap-1">
          {navSections(role).map(({ group, items }) => {
            if (!group) return items.map(link);
            const active = items.some((item) => item.key === activeKey);
            const open = toggled[group] ?? active;
            const waiting = items.reduce((sum, item) => sum + (counts[item.key] ?? 0), 0);
            return (
              <li key={group}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={open ? `${id}-${group}` : undefined}
                  onClick={() => setToggled((now) => ({ ...now, [group]: !open }))}
                  className={cn(
                    "flex h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-3 text-left text-[13px] font-bold outline-none transition-colors hover:bg-white/5 focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:ring-inset",
                    active ? "text-white" : "text-white/85",
                  )}
                >
                  {t(`navGroups.${group}`)}
                  <span className="flex items-center gap-2">
                    {open ? null : badge(waiting)}
                    <ChevronDownIcon
                      aria-hidden="true"
                      className={cn("size-4 text-white/60", !open && "-rotate-90")}
                    />
                  </span>
                </button>
                {open ? (
                  <ul
                    id={`${id}-${group}`}
                    aria-label={t(`navGroups.${group}`)}
                    className="mb-3 flex flex-col gap-1"
                  >
                    {items.map(link)}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-6 flex flex-col gap-1 border-t border-white/10 pt-4">
        <NextLink
          href="/en"
          className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold text-white/85 outline-none hover:bg-white/5 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40"
        >
          {t("viewSite")}
          <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
        </NextLink>
        <button
          type="button"
          onClick={(event) => {
            onChangePassword(event.currentTarget);
            onNavigate?.();
          }}
          className="flex w-full cursor-pointer items-center rounded-lg px-3.5 py-2 text-left text-[13px] font-semibold text-white/85 outline-none hover:bg-white/5 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40"
        >
          {t("changePassword.action")}
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            void logout();
          }}
          className="flex w-full cursor-pointer items-center rounded-lg px-3.5 py-2 text-left text-[13px] font-semibold text-white/85 outline-none hover:bg-white/5 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40"
        >
          {t("logout")}
        </button>
      </div>
    </div>
  );
}

// T5.1: admin portal frame (English only). Deep green-black sidebar, warm canvas, role-based
// navigation, and guards for students and admin-only routes.
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Admin");
  const { status, user } = useSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  // Safe to read here: the first render shows the loading text, never the menu.
  const [menuClosed, setMenuClosed] = useState(readMenuClosed);
  const openMenuRef = useRef<HTMLButtonElement>(null);
  const closeMenuRef = useRef<HTMLButtonElement>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const passwordTriggerRef = useRef<HTMLButtonElement | null>(null);

  /** Desktop menu. The used button disappears, so focus moves to the one that undoes it. */
  function toggleMenu(closed: boolean) {
    flushSync(() => setMenuClosed(closed));
    saveMenuClosed(closed);
    (closed ? openMenuRef : closeMenuRef).current?.focus();
  }

  if (status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-svh items-center justify-center bg-admin-bg text-sm text-admin-muted"
      >
        {t("loading")}
      </div>
    );
  }

  if (status === "error") {
    return (
      <CenteredCard>
        <h1 className="text-2xl font-extrabold text-admin-ink">{t("loadError.title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-admin-muted">{t("loadError.text")}</p>
        <Button className={cn("mt-6", ADMIN_BTN_PRIMARY)} onClick={() => window.location.reload()}>
          {t("loadError.retry")}
        </Button>
      </CenteredCard>
    );
  }

  if (status === "signed-out" || !user) {
    return (
      <CenteredCard>
        <h1 className="text-2xl font-extrabold text-admin-ink">{t("signedOut.title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-admin-muted">{t("signedOut.text")}</p>
        <Button asChild className={cn("mt-6", ADMIN_BTN_PRIMARY)}>
          <NextLink href="/en/login?next=%2Fadmin">{t("signedOut.action")}</NextLink>
        </Button>
      </CenteredCard>
    );
  }

  if (!isStaffRole(user.role)) {
    return (
      <CenteredCard>
        <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-admin-brand" />
        <h1 className="mt-4 text-2xl font-extrabold text-admin-ink">{t("denied.title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-admin-muted">{t("denied.text")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild className={ADMIN_BTN_PRIMARY}>
            <NextLink href="/en/account">{t("denied.account")}</NextLink>
          </Button>
          <Button asChild variant="outline">
            <NextLink href="/en">{t("denied.home")}</NextLink>
          </Button>
        </div>
      </CenteredCard>
    );
  }

  const role = user.role;
  const pathAllowed = canAccessAdminPath(role, pathname);
  const home = visibleNavItems(role)[0]?.href;

  return (
    <div className="min-h-svh bg-admin-bg">
      <a
        href="#main-content"
        className="sr-only rounded-full bg-admin-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50"
      >
        {t("skipToContent")}
      </a>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-admin-sidebar",
          !menuClosed && "lg:flex",
        )}
      >
        <button
          ref={closeMenuRef}
          type="button"
          onClick={() => toggleMenu(true)}
          aria-label={t("closeMenu")}
          title={t("closeMenu")}
          className="absolute top-7 right-2.5 z-10 flex size-7 cursor-pointer items-center justify-center rounded-lg text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40"
        >
          <PanelLeftCloseIcon aria-hidden="true" className="size-4" />
        </button>
        <SidebarContent
          role={role}
          pathname={pathname}
          onChangePassword={(trigger) => {
            passwordTriggerRef.current = trigger;
            setPasswordOpen(true);
          }}
        />
      </aside>

      <div className={cn("flex min-h-svh flex-col", !menuClosed && "lg:pl-60")}>
        <header
          className={cn(
            "sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-admin-border bg-admin-bg/95 px-4 backdrop-blur",
            !menuClosed && "lg:hidden",
          )}
        >
          <Button
            ref={openMenuRef}
            variant="ghost"
            size="icon"
            aria-label={t("openMenu")}
            title={t("openMenu")}
            className="hidden lg:inline-flex"
            onClick={() => toggleMenu(false)}
          >
            <MenuIcon className="size-5" />
          </Button>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t("openMenu")} className="lg:hidden">
                <MenuIcon className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              showCloseButton={false}
              className="w-64 gap-0 border-0 bg-admin-sidebar p-0 text-white sm:max-w-xs"
            >
              <SheetTitle className="sr-only">{t("menuTitle")}</SheetTitle>
              <SheetDescription className="sr-only">{t("navLabel")}</SheetDescription>
              <SidebarContent
                role={role}
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
                onChangePassword={(trigger) => {
                  passwordTriggerRef.current = trigger;
                  setPasswordOpen(true);
                }}
              />
            </SheetContent>
          </Sheet>
          <span className="flex items-center">
            <Image
              src="/academylogo-small.png"
              alt={t("brand")}
              width={800}
              height={147}
              priority
              sizes="120px"
              className="h-6 w-auto"
            />
          </span>
        </header>

        <main id="main-content" className="flex-1 px-4 pt-5 pb-12 md:px-8 md:pt-7 xl:px-9">
          {pathAllowed ? (
            <div className="mx-auto w-full max-w-[1400px]">{children}</div>
          ) : home && pathname === "/admin" ? (
            <RedirectTo href={home} />
          ) : (
            <div className="mx-auto w-full max-w-xl pt-8">
              <div className="rounded-2xl border border-admin-border bg-white p-8 text-center">
                <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-admin-brand" />
                <h1 className="mt-4 text-2xl font-extrabold text-admin-ink">
                  {t("pageDenied.title")}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-admin-muted">
                  {t("pageDenied.text")}
                </p>
                <Button asChild className={cn("mt-6", ADMIN_BTN_PRIMARY)}>
                  <NextLink href={home ?? "/en"}>
                    {t(home ? "pageDenied.back" : "denied.home")}
                  </NextLink>
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      <ChangePasswordDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        returnFocusRef={passwordTriggerRef}
      />
    </div>
  );
}
