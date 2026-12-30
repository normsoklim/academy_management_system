import { getTranslations } from "next-intl/server";

import { features } from "@/lib/features";

import { catalogHref, catalogItems, paginate, parseCatalogQuery, type RawParams } from "../query";
import { CategoryBar, EmptyState, Pagination, Toolbar } from "./Controls";
import { CoursePrices, OfferedItem } from "./CoursePrice";
import { CourseCard, CourseRow } from "./CourseViews";
import { FilterForm } from "./FilterForm";
import { FilterSheet } from "./FilterSheet";
import { VideoCard, VideoRow } from "./VideoViews";

// Everything that depends on the query string. Reading searchParams must sit inside Suspense.
export async function CatalogResults({ searchParams }: { searchParams: Promise<RawParams> }) {
  const t = await getTranslations("Catalog");
  const q = parseCatalogQuery(await searchParams);
  const { items, page, totalPages, total } = paginate(catalogItems(q), q.page);
  const grid = q.view === "grid";

  return (
    <>
      <CategoryBar q={q} />
      <div className="container-site flex flex-col gap-7 pt-8 pb-20 lg:flex-row lg:items-start">
        <aside
          aria-label={t("filters")}
          className="hidden w-72 shrink-0 rounded-[18px] border border-border bg-card px-[22px] pt-[22px] pb-6 lg:block"
        >
          <FilterForm q={q} id="side" showHeader />
        </aside>
        <div className="min-w-0 flex-1">
          <div className="mb-4 lg:hidden">
            <FilterSheet>
              <FilterForm q={q} id="sheet" showHeader={false} />
            </FilterSheet>
          </div>
          <h2 className="sr-only">{t("results")}</h2>
          <Toolbar q={q} total={total} />
          {/* With video courses every page is read: an unpublished one is only known to be gone
              when it is on none of them. shortcut: the list and its count are built from the static
              catalog, load them from the API when it serves the list (T3.8). */}
          {items.length ? (
            <CoursePrices
              path={features.lms ? "/courses" : catalogHref(q, { page, view: "grid" })}
              allPages={features.lms}
            >
              <ul
                aria-label={t("results")}
                className={
                  grid ? "grid gap-[22px] sm:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-3.5"
                }
              >
                {items.map((c) =>
                  c.mode === "online_video" ? (
                    <OfferedItem key={c.code} code={c.code}>
                      {grid ? <VideoCard course={c} /> : <VideoRow course={c} />}
                    </OfferedItem>
                  ) : (
                    <li key={c.code}>
                      {grid ? <CourseCard course={c} /> : <CourseRow course={c} />}
                    </li>
                  ),
                )}
              </ul>
            </CoursePrices>
          ) : (
            <EmptyState />
          )}
          <Pagination q={q} page={page} totalPages={totalPages} />
        </div>
      </div>
    </>
  );
}
