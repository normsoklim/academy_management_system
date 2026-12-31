"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";

import type { VideoCourse } from "@/features/learning/data";
import { getCatalogPage, type CatalogPage } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { courses } from "../data";
import { catalogHref, type CatalogItem, type CatalogQuery } from "../query";
import { CategoryBar, EmptyState, Pagination, Toolbar } from "./Controls";
import { byCode, UpdatesProvider } from "./CoursePrice";
import { CourseCard, CourseRow } from "./CourseViews";
import { VideoCard, VideoRow } from "./VideoViews";

export type CatalogStart = {
  items: CatalogItem[];
  page: number;
  totalPages: number;
  total: number;
  categoryCounts: Partial<Record<CatalogItem["category"], number>>;
};

/** The page the API gives. shortcut: the text of scheduled courses is still static (T3.8). */
const fromApi = ({ courses: list, page, totalPages, total }: CatalogPage) => ({
  page,
  totalPages,
  total,
  items: list.flatMap((c): CatalogItem[] => {
    if (c.mode === "online_video") return [c as VideoCourse];
    const known = courses.find((k) => k.code === c.code);
    return known ? [known] : [];
  }),
});

/**
 * The course list. It starts with what the page was built with, `start`; the API then says which
 * online courses are on offer, what they cost and how many courses match.
 */
export function CatalogList({
  q,
  start,
  filters,
  sheet,
}: {
  q: CatalogQuery;
  start: CatalogStart;
  filters: ReactNode;
  sheet: ReactNode;
}) {
  const t = useTranslations("Catalog");
  const { status } = useSession();
  const [answer, setAnswer] = useState<(CatalogPage & { path: string }) | null>(null);
  const path = catalogHref(q, { page: q.page, view: "grid" });

  useEffect(() => {
    const wanted =
      features.membership || features.promotions || features.trainerPortal || features.lms;
    // Wait for the session: it renews an expired sign-in, and without it a member looks like a guest.
    if (!wanted || status === "loading") return;
    let active = true;
    getCatalogPage(path).then(
      (page) => active && setAnswer({ ...page, path }),
      // What the page was built with; the API checks again at checkout.
      () => active && setAnswer(null),
    );
    return () => {
      active = false;
    };
  }, [path, status]);

  // The last answer stays until the next one, so a new filter does not flash the built list.
  // Without counts it is not the answer of the contract: only its prices are used.
  const counts = features.lms ? answer?.categoryCounts : undefined;
  const { items, page, totalPages, total, categoryCounts } =
    answer && counts ? { ...fromApi(answer), categoryCounts: counts } : start;
  const waiting = Boolean(counts) && answer?.path !== path;
  const grid = q.view === "grid";

  return (
    <>
      <CategoryBar q={q} counts={categoryCounts} />
      <div className="container-site flex flex-col gap-7 pt-8 pb-20 lg:flex-row lg:items-start">
        <aside
          aria-label={t("filters")}
          className="hidden w-72 shrink-0 rounded-[18px] border border-border bg-card px-[22px] pt-[22px] pb-6 lg:block"
        >
          {filters}
        </aside>
        <div className="min-w-0 flex-1">
          <div className="mb-4 lg:hidden">{sheet}</div>
          <h2 className="sr-only">{t("results")}</h2>
          <Toolbar q={q} total={waiting ? null : total} />
          {items.length ? (
            <UpdatesProvider value={answer ? byCode(answer.courses) : {}}>
              <ul
                aria-label={t("results")}
                aria-busy={waiting}
                // These cards are of the last filter: not to be opened while they are replaced.
                inert={waiting}
                className={cn(
                  grid ? "grid gap-[22px] sm:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-3.5",
                  waiting && "opacity-50",
                )}
              >
                {items.map((c) => (
                  <li key={c.code}>
                    {c.mode === "online_video" ? (
                      grid ? (
                        <VideoCard course={c} />
                      ) : (
                        <VideoRow course={c} />
                      )
                    ) : grid ? (
                      <CourseCard course={c} />
                    ) : (
                      <CourseRow course={c} />
                    )}
                  </li>
                ))}
              </ul>
            </UpdatesProvider>
          ) : (
            <EmptyState />
          )}
          <Pagination q={q} page={waiting ? q.page : page} totalPages={totalPages} />
        </div>
      </div>
    </>
  );
}
