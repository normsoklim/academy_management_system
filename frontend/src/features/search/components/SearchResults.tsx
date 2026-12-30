import { SearchIcon } from "lucide-react";
import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";

import { Link, getPathname } from "@/i18n/navigation";

import { matchesAll, searchContent } from "../match";

export type RawParams = Record<string, string | string[] | undefined>;

export const readQuery = (p: RawParams) =>
  ((Array.isArray(p.q) ? p.q[0] : p.q) ?? "").trim().slice(0, 100);

// Static pages are found by the same title and lead their metadata uses.
const PAGES = [
  { href: "/about", title: "About.who.metaTitle", text: "About.who.lead" },
  { href: "/about/what-we-do", title: "About.what.metaTitle", text: "About.what.lead" },
  { href: "/courses", title: "Catalog.metaTitle", text: "Catalog.lead" },
  { href: "/events", title: "Events.metaTitle", text: "Events.lead" },
  { href: "/trainers", title: "Trainers.metaTitle", text: "Trainers.lead" },
  { href: "/membership", title: "Membership.metaTitle", text: "Membership.metaDescription" },
  { href: "/contact", title: "Contact.metaTitle", text: "Contact.hero.lead" },
] as const;

const COURSE_LIMIT = 6;
const focus = "focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none";

type Item = { key: string; href: string; eyebrow: string; title: string; text: string };

export function SearchForm({ query }: { query: string }) {
  const t = useTranslations("Search");
  const locale = useLocale();
  return (
    <Form
      key={query} // remount so the box shows the URL's query after a client-side navigation
      action={getPathname({ locale, href: "/search" })}
      role="search"
      className="relative"
    >
      <label htmlFor="site-q" className="sr-only">
        {t("label")}
      </label>
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-[18px] size-[18px] -translate-y-1/2 text-muted-foreground"
      />
      <input
        id="site-q"
        type="search"
        name="q"
        defaultValue={query}
        placeholder={t("placeholder")}
        className="h-[54px] w-full rounded-full border border-[#DDD8D0] bg-card pr-5 pl-12 text-[15px] outline-none focus-visible:ring-3 focus-visible:ring-ring"
      />
      <button type="submit" className="sr-only">
        {t("button")}
      </button>
    </Form>
  );
}

export async function SearchResults({ query }: { query: string }) {
  const [t, tAll, format] = await Promise.all([
    getTranslations("Search"),
    getTranslations(),
    getFormatter(),
  ]);

  if (!query) return <p className="text-muted-foreground">{t("prompt")}</p>;

  const found = searchContent(query);
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });
  const pages = PAGES.map((p) => ({ ...p, title: tAll(p.title), text: tAll(p.text) })).filter(
    (p) => matchesAll(`${p.title} ${p.text}`, query),
  );

  const groups: { id: "courses" | "events" | "trainers" | "pages"; count: number; items: Item[] }[] =
    [
      {
        id: "courses",
        count: found.courses.length,
        items: found.courses.slice(0, COURSE_LIMIT).map((c) => ({
          key: c.code,
          href: `/courses/${c.code}`,
          eyebrow: `${c.code} · ${date(c.startsAt)}`,
          title: c.title,
          text: c.summary,
        })),
      },
      {
        id: "events",
        count: found.events.length,
        items: found.events.map((e) => ({
          key: e.slug,
          href: `/events/${e.slug}`,
          eyebrow: `${e.category} · ${e.type} · ${date(e.startsAt)}`,
          title: e.title,
          text: e.summary,
        })),
      },
      {
        id: "trainers",
        count: found.trainers.length,
        items: found.trainers.map((tr) => ({
          key: tr.id,
          href: `/trainers/${tr.id}`,
          eyebrow: tr.role,
          title: tr.name,
          text: tr.headline,
        })),
      },
      {
        id: "pages",
        count: pages.length,
        items: pages.map((p) => ({
          key: p.href,
          href: p.href,
          eyebrow: t("page"),
          title: p.title,
          text: p.text,
        })),
      },
    ];
  const total = groups.reduce((sum, g) => sum + g.count, 0);

  if (total === 0) {
    return (
      <div className="rounded-[18px] border border-dashed border-[#DDD8D0] bg-card p-10 text-center">
        <h2 className="text-xl font-bold">{t("empty", { query })}</h2>
        <p className="mt-2 text-muted-foreground">{t("emptyText")}</p>
        <ul className="mt-5 flex flex-wrap justify-center gap-2">
          {(["courses", "events", "trainers"] as const).map((g) => (
            <li key={g}>
              <Link
                href={`/${g}`}
                className={`inline-flex h-10 items-center rounded-full border border-[#DDD8D0] bg-card px-4 text-sm font-semibold hover:bg-secondary ${focus}`}
              >
                {t(`groups.${g}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <p role="status" className="text-muted-foreground">
        {t("summary", { count: total, query })}
      </p>
      {groups
        .filter((g) => g.count > 0)
        .map((g) => (
          <section key={g.id} aria-labelledby={`search-${g.id}`}>
            <h2 id={`search-${g.id}`} className="text-xl font-bold">
              {t(`groups.${g.id}`)}{" "}
              <span className="font-normal text-muted-foreground">({g.count})</span>
            </h2>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {g.items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className={`flex h-full flex-col gap-1.5 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-ink/30 ${focus}`}
                  >
                    <span className="text-xs font-semibold tracking-wide text-brand-deep uppercase">
                      {item.eyebrow}
                    </span>
                    <span className="text-lg font-bold">{item.title}</span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">{item.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {g.count > g.items.length && (
              <Link
                href={`/courses?q=${encodeURIComponent(query)}`}
                className={`mt-4 inline-block rounded-sm text-sm font-semibold text-brand-deep hover:underline ${focus}`}
              >
                {t("seeAllCourses", { count: g.count })}
              </Link>
            )}
          </section>
        ))}
    </div>
  );
}

export function SearchSkeleton() {
  const t = useTranslations("Search");
  return (
    <div role="status" aria-label={t("loading")} className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}
