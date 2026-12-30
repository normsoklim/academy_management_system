"use client";

import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_STYLE, useCourseText } from "@/features/catalog/components/CourseParts";
import { getTrainer } from "@/features/trainers/data";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { useMemberHome } from "./MemberHome";
import { MemberPrice } from "./MemberPrice";

export function MemberPrices() {
  const t = useTranslations("MemberHome.prices");
  const tc = useTranslations("Catalog");
  const text = useCourseText();
  const { picks, retry } = useMemberHome();
  // The first one is the recommendation in the hero.
  const next = picks.status === "ready" ? picks.data.courses.slice(1, 4) : [];
  if (picks.status === "ready" && next.length === 0) return null;

  return (
    <section className="container-site pt-20 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="mt-3 text-title">{t("title")}</h2>
        </div>
        <ArrowLink href="/courses" underline className="gap-2">
          {t("seeAll")}
        </ArrowLink>
      </div>

      {picks.status === "loading" ? (
        <div
          role="status"
          aria-label={t("loading")}
          className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : picks.status === "error" ? (
        <div
          role="alert"
          className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6"
        >
          <p className="font-semibold">{t("error")}</p>
          <Button type="button" variant="outline" onClick={retry}>
            {t("retry")}
          </Button>
        </div>
      ) : (
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {next.map((c) => (
            <li key={c.code}>
              <Link
                href={`/courses/${c.code}`}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-[0_24px_48px_-28px_rgb(37_36_34/0.45)] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span
                  className={cn(
                    "flex h-28 flex-col items-start p-4 text-white",
                    CATEGORY_STYLE[c.category].cover,
                  )}
                >
                  <span
                    className={cn(
                      "rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold",
                      CATEGORY_STYLE[c.category].text,
                    )}
                  >
                    {c.code}
                  </span>
                  <span className="mt-auto text-sm font-semibold">{text.date(c)}</span>
                </span>
                <span className="flex flex-1 flex-col gap-2.5 p-5">
                  <span className="text-lg font-bold">{c.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {tc(`format.${c.mode}`)} ·{" "}
                    {(c.trainerId && getTrainer(c.trainerId)?.name) || tc("trainerTbc")}
                  </span>
                  <span className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
                    <MemberPrice
                      price={picks.data.updates[c.code]}
                      className="text-2xl"
                      pillClassName="ml-auto"
                    />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
