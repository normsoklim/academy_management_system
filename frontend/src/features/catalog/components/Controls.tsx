import { SearchIcon } from "lucide-react";
import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";

import { Link, getPathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { CATEGORIES, catalogHref, hiddenEntries, type CatalogQuery } from "../query";
import { CATEGORY_STYLE } from "./CourseParts";
import { SortSelect } from "./SortSelect";

const focus =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

export function Hidden({ q, omit }: { q: CatalogQuery; omit: string[] }) {
  return hiddenEntries(q, omit).map(([k, v]) => (
    <input key={`${k}-${v}`} type="hidden" name={k} value={v} />
  ));
}

// Search box (hero, right column).
export function HeroSearch({ q }: { q: CatalogQuery }) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  return (
    <Form
      key={q.q} // remount so the box shows the URL's query after a client-side navigation
      action={getPathname({ locale, href: "/courses" })}
      role="search"
      className="relative"
    >
      <Hidden q={q} omit={["q"]} />
      <label htmlFor="catalog-q" className="sr-only">
        {t("searchLabel")}
      </label>
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-[18px] size-[18px] -translate-y-1/2 text-muted-foreground"
      />
      <input
        id="catalog-q"
        type="search"
        name="q"
        defaultValue={q.q}
        placeholder={t("searchPlaceholder")}
        className="h-[54px] w-full rounded-full border border-[#DDD8D0] bg-card pr-5 pl-12 text-[15px] outline-none focus-visible:ring-3 focus-visible:ring-ring"
      />
      <button type="submit" className="sr-only">
        {t("searchButton")}
      </button>
    </Form>
  );
}

// Department chips with counts (every filter applied except the department itself).
export function CategoryBar({
  q,
  counts,
}: {
  q: CatalogQuery;
  counts: Partial<Record<(typeof CATEGORIES)[number], number>>;
}) {
  const t = useTranslations("Catalog");
  const all = CATEGORIES.reduce((sum, c) => sum + (counts[c] ?? 0), 0);
  const chips = [undefined, ...CATEGORIES] as const;
  return (
    <div className="border-b border-border bg-card">
      <div
        role="group"
        aria-label={t("departments")}
        // One row: it fits on desktop and scrolls sideways on narrow screens instead of wrapping.
        className="container-site flex gap-1.5 overflow-x-auto py-3.5 [scrollbar-width:none]"
      >
        {chips.map((c) => {
          const on = q.category === c;
          const count = c ? (counts[c] ?? 0) : all;
          return (
            <Link
              key={c ?? "all"}
              href={catalogHref(q, { category: c })}
              aria-current={on ? "true" : undefined}
              className={cn(
                "inline-flex h-[38px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap",
                focus,
                on
                  ? cn("border-transparent text-white", c ? CATEGORY_STYLE[c].cover : "bg-ink")
                  : "border-[#E3DFD8] bg-card hover:bg-secondary",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-[9px] rounded-full",
                  on ? "bg-white" : c ? CATEGORY_STYLE[c].dot : "bg-ink",
                )}
              />
              {c ? t(`category.${c}`) : t("allDepartments")}
              <span className="text-xs opacity-80">{count}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** `total` is null while a new filter loads. */
export function Toolbar({ q, total }: { q: CatalogQuery; total: number | null }) {
  const t = useTranslations("Catalog");
  const scope = q.category ? t("scopeIn", { dept: q.category }) : t("scopeAll");
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-[15px] text-foreground/80">
        <strong className="font-bold text-foreground">
          {total === null ? t("loading") : t("count", { count: total })}
        </strong>{" "}
        {scope}
        {q.format && ` · ${t(`format.${q.format}`)}`}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <SortSelect value={q.sort} hidden={hiddenEntries(q, ["sort"])} />
        <div role="group" aria-label={t("view")} className="flex rounded-full bg-[#F1EFEA] p-1">
          {(["grid", "list"] as const).map((v) => (
            <Link
              key={v}
              href={catalogHref(q, { view: v, page: q.page })}
              aria-current={q.view === v ? "true" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-semibold",
                focus,
                q.view === v
                  ? "bg-card text-foreground shadow-[0_1px_4px_rgba(0,0,0,0.08)]"
                  : "text-muted-foreground",
              )}
            >
              {t(v)}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Pagination({
  q,
  page,
  totalPages,
}: {
  q: CatalogQuery;
  page: number;
  totalPages: number;
}) {
  const t = useTranslations("Catalog");
  if (totalPages < 2) return null;
  const item =
    "hover-motion inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-semibold";
  return (
    <nav aria-label={t("pagination")} className="mt-10">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {page > 1 && (
          <li>
            <Link
              href={catalogHref(q, { page: page - 1 })}
              rel="prev"
              className={cn(item, focus, "border-border bg-card hover:bg-secondary")}
            >
              {t("previous")}
            </Link>
          </li>
        )}
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={catalogHref(q, { page: n })}
              aria-current={n === page ? "page" : undefined}
              aria-label={t("page", { page: n })}
              className={cn(
                item,
                focus,
                n === page
                  ? "border-ink bg-ink text-white"
                  : "border-border bg-card hover:bg-secondary",
              )}
            >
              {n}
            </Link>
          </li>
        ))}
        {page < totalPages && (
          <li>
            <Link
              href={catalogHref(q, { page: page + 1 })}
              rel="next"
              className={cn(item, focus, "border-border bg-card hover:bg-secondary")}
            >
              {t("next")}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}

export function EmptyState() {
  const t = useTranslations("Catalog");
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-[#DDD8D0] bg-card p-12 text-center text-muted-foreground">
      <p>{t("emptyTitle")}</p>
      <Link href="/courses" className="font-semibold text-brand-deep underline underline-offset-4">
        {t("emptyReset")}
      </Link>
    </div>
  );
}

export function CatalogSkeleton() {
  const t = useTranslations("Catalog");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="container-site grid animate-pulse gap-5 py-8 sm:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[360px] rounded-[20px] border border-border bg-card" />
      ))}
    </div>
  );
}
