"use client";

import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { givenName } from "../data";
import { useMemberHome } from "./MemberHome";
import { RecommendedCard } from "./RecommendedCard";

/** Holds the place of one value while it loads. */
const Waiting = ({ className }: { className: string }) => (
  <span
    aria-hidden="true"
    className={cn("inline-block max-w-full animate-pulse rounded-lg bg-ink/10", className)}
  />
);

const stats = ["upcoming", "discount", "completed"] as const;

export function MemberHero() {
  const t = useTranslations("MemberHome.hero");
  const tHome = useTranslations("Home.hero");
  const format = useFormatter();
  const { member, studentId, percent: plan, enrollments } = useMemberHome();
  const m = member?.membership;
  const percent = plan.status === "ready" ? plan.data : undefined;

  const grace = m?.status === "grace";
  const until = grace ? m?.graceUntil : m?.currentPeriodEnd;
  const untilLabel = grace ? "renewBy" : m?.status === "cancelled" ? "ends" : "renews";
  const mine = enrollments.status === "ready" ? enrollments.data : undefined;
  // A dash until the number is known, or when it could not be loaded.
  const statValues = {
    upcoming: mine?.upcoming.length ?? "–",
    discount: percent === undefined ? "–" : `${percent}%`,
    completed: mine?.completed ?? "–",
  };

  return (
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site grid items-center gap-14 pt-12 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-14 lg:pb-24">
        <div>
          <p className="eyebrow border-l border-foreground/30 pl-3">{t("eyebrow")}</p>
          <h1 className="mt-6 max-w-[14ch] text-display">
            {t.rich("title", {
              name: member ? givenName(member.name) : "",
              accent: (chunks) =>
                member ? (
                  <span className="text-brand-deep">{chunks}</span>
                ) : (
                  <Waiting className="h-[0.7em] w-[2.6em]" />
                ),
            })}
          </h1>
          <p className="mt-8 max-w-xl text-lead text-muted-foreground">
            {t("lead", { percent: percent ?? 0 })}
          </p>

          <p
            className={cn(
              "mt-7 flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-bold",
              grace ? "bg-status-few-soft text-status-few" : "bg-status-open-soft text-status-open",
            )}
          >
            {grace ? null : <CheckIcon className="size-3.5" aria-hidden="true" />}
            <span className="sr-only">{t("status.label")}: </span>
            {t(grace ? "status.grace" : "status.active")}
          </p>
          <dl className="mt-3 flex w-fit max-w-full flex-wrap items-start gap-x-8 gap-y-4 rounded-2xl border border-border bg-card px-5 py-4">
            {until || !m ? (
              <div>
                <dt className="eyebrow text-muted-foreground">{t(`status.${untilLabel}`)}</dt>
                <dd className="mt-0.5 font-bold">
                  {until ? (
                    format.dateTime(new Date(until), {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  ) : (
                    <Waiting className="h-4 w-24" />
                  )}
                </dd>
              </div>
            ) : null}
            {studentId.status !== "error" ? (
              <div>
                <dt className="eyebrow text-muted-foreground">{t("status.memberId")}</dt>
                <dd className="mt-0.5 font-mono text-sm font-bold">
                  {studentId.status === "ready" ? studentId.data : <Waiting className="h-4 w-28" />}
                </dd>
              </div>
            ) : null}
            {percent !== undefined || plan.status === "loading" ? (
              <div>
                <dt className="eyebrow text-muted-foreground">{t("status.plan")}</dt>
                <dd className="mt-0.5 font-bold">
                  {percent !== undefined ? (
                    t("status.planValue", { percent })
                  ) : (
                    <Waiting className="h-4 w-32" />
                  )}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/courses">
                {t("browse")}
                <ArrowUpRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/account/membership">{t("manage")}</Link>
            </Button>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-border pt-8">
            {stats.map((key) => (
              <div key={key} className="flex flex-col-reverse justify-end gap-3">
                <dt className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {t(`stats.${key}`)}
                </dt>
                <dd className="text-5xl font-extrabold tracking-tight md:text-6xl">
                  {statValues[key]}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative pb-10">
          <div className="relative flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[2rem] rounded-tl-[7rem] bg-linear-to-b from-charcoal-from to-charcoal p-7 text-white sm:min-h-[34rem] sm:p-9 lg:rounded-tl-[9rem]">
            <span className="absolute top-6 right-6 rounded-full bg-charcoal/90 px-3.5 py-1.5 text-[0.65rem] font-semibold tracking-[0.1em] uppercase">
              {tHome("cardBadge")}
            </span>
            <p className="eyebrow text-white/80">{tHome("cardEyebrow")}</p>
            <p className="mt-3 max-w-sm text-subtitle text-white">{tHome("cardTitle")}</p>
            <Link
              href="/about"
              aria-label={tHome("cardLink")}
              className="mt-6 mb-16 inline-flex size-11 items-center justify-center rounded-full border border-white/40 transition-colors hover:border-white hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:outline-none"
            >
              <ArrowUpRightIcon className="size-4" />
            </Link>
          </div>

          <RecommendedCard />
        </div>
      </div>
    </section>
  );
}
