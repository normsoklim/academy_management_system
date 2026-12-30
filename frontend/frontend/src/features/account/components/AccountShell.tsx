"use client";

import {
  AwardIcon,
  ClipboardListIcon,
  GraduationCapIcon,
  Link2Icon,
  ReceiptTextIcon,
  StarIcon,
  UserRoundIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { useActiveMembership } from "@/features/membership/useMembership";
import { Link, usePathname } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { AccountError, StaffAccountCard } from "./AccountParts";
import { MemberCard } from "./MemberCard";

const TABS = [
  { href: "/account", key: "profile", Icon: UserRoundIcon },
  { href: "/account/enrollments", key: "enrollments", Icon: ClipboardListIcon },
  ...(features.lms
    ? ([{ href: "/learn", key: "learning", Icon: GraduationCapIcon }] as const)
    : []),
  ...(features.membership
    ? ([{ href: "/account/membership", key: "membership", Icon: StarIcon }] as const)
    : []),
  ...(features.payments
    ? ([{ href: "/account/payments", key: "payments", Icon: ReceiptTextIcon }] as const)
    : []),
  ...(features.certificates
    ? ([{ href: "/account/certificates", key: "certificates", Icon: AwardIcon }] as const)
    : []),
  { href: "/account/link-enrollment", key: "link", Icon: Link2Icon },
] as const;

// T4.8: shared frame for the student account pages (profile, enrollments, linking).
export function AccountShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Account");
  const pathname = usePathname();
  const { status, user } = useSession();
  const membership = useActiveMembership();
  const staff = Boolean(user && user.role !== "student");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-10">
          <Breadcrumbs items={[{ label: t("crumb") }]} />
          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[680px]">
              <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
              <h1 className="mt-3 text-title">{t("title")}</h1>
              <p className="mt-4 text-[17px] leading-[1.7] text-muted-foreground">{t("lead")}</p>
            </div>
            {user && membership ? <MemberCard name={user.name} membership={membership} /> : null}
          </div>
          {staff ? null : (
            <nav
              aria-label={t("navLabel")}
              className="mt-7 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-[#f1efea] p-1 [scrollbar-width:none]"
            >
              {TABS.map(({ href, key, Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "hover-motion inline-flex h-[42px] shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-bold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring",
                      active
                        ? "bg-card text-foreground shadow-[0_2px_8px_rgb(37_36_34/0.1)]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {t(`nav.${key}`)}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </section>
      <div className="container-site py-8 pb-20 md:pb-28">
        {status === "error" ? (
          <AccountError
            title={t("loadErrorTitle")}
            text={t("loadErrorText")}
            onRetry={() => window.location.reload()}
          />
        ) : staff ? (
          <StaffAccountCard />
        ) : (
          children
        )}
      </div>
    </>
  );
}
