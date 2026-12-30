import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

// Prototype Auth screen: form card with a Log in / Create account switch, and a dark
// "With an account" panel. Other auth pages use the card alone (no `tab`).
export function AuthShell({ tab, children }: { tab?: "login" | "register"; children: ReactNode }) {
  const t = useTranslations("Auth");

  return (
    <div className="-mt-19 flex-1 bg-background px-4 pt-19 md:px-6">
      <div
        className={cn(
          "mx-auto flex flex-wrap items-stretch gap-6 py-10 md:gap-10 md:py-14 md:pb-24",
          tab ? "max-w-[1120px]" : "max-w-[560px]",
        )}
      >
        <section className="min-w-0 flex-[1_1_520px] rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-11">
          {tab && (
            <nav
              aria-label={t("tabsLabel")}
              className="flex w-fit gap-1 rounded-full bg-[#f1efea] p-1"
            >
              {(["login", "register"] as const).map((k) => (
                <Link
                  key={k}
                  href={`/${k}`}
                  aria-current={tab === k ? "page" : undefined}
                  className={cn(
                    "flex h-[42px] items-center rounded-full px-5 text-sm font-bold sm:px-[22px]",
                    FOCUS,
                    tab === k
                      ? "bg-card text-foreground shadow-[0_2px_8px_rgb(37_36_34/0.1)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(`${k}Tab`)}
                </Link>
              ))}
            </nav>
          )}
          {children}
        </section>

        {tab && (
          <aside className="flex min-w-0 flex-[1_1_380px] flex-col gap-5 self-start">
            <div className="rounded-[28px] bg-[#1f1d1b] p-8 text-white sm:p-10">
              <p className="text-[11px] font-bold tracking-[0.15em] text-[#ff8a8e] uppercase">
                {t("aside.eyebrow")}
              </p>
              <h2 className="mt-3.5 text-[32px] leading-[1.15] font-bold tracking-[-0.02em]">
                {t("aside.title")}
              </h2>
              <ul className="mt-6 flex flex-col gap-4">
                {(["prefill", "history", "link"] as const).map((k) => (
                  <li key={k} className="flex gap-3 text-[15px] leading-normal text-[#e7e5e1]">
                    <CheckIcon
                      aria-hidden
                      className="mt-0.5 size-5 flex-none stroke-[2.6] text-[#86efac]"
                    />
                    {t(`aside.benefits.${k}`)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-border bg-card px-7 py-6">
              <h2 className="text-lg font-bold">{t("aside.guestTitle")}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t("aside.guestText")}
              </p>
              <Link
                href="/courses"
                className={cn(
                  "mt-3.5 inline-flex items-center gap-2.5 rounded text-sm font-bold hover:text-brand",
                  FOCUS,
                )}
              >
                {t("aside.guestLink")}
                <ArrowUpRightIcon aria-hidden className="size-3.5" />
              </Link>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

export function AuthHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <>
      <h1 className="mt-8 text-[clamp(2rem,1.5rem+2vw,2.75rem)] leading-[1.1] font-bold tracking-[-0.03em] first:mt-0">
        {title}
      </h1>
      {lead && <p className="mt-2 text-[15px] text-muted-foreground">{lead}</p>}
    </>
  );
}

/** Success or notice state that takes focus so screen readers announce it. */
export function AuthNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="mt-8 space-y-3 first:mt-0">
      <h1
        ref={(el) => el?.focus()}
        tabIndex={-1}
        className="text-[28px] leading-tight font-bold outline-none"
      >
        {title}
      </h1>
      {children}
    </div>
  );
}

/** Placeholder while a form that reads the query string loads on the client. */
export function FormFallback() {
  return <div aria-hidden className="mt-8 h-80 animate-pulse rounded-2xl bg-muted/50" />;
}
