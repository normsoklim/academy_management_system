"use client";

import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";

import { getPathname } from "@/i18n/navigation";

import { SORTS, type CatalogQuery } from "../query";

// A GET form that submits on change (a client-side navigation via next/form, keeping the scroll
// position); the noscript button covers the no-JS case.
export function SortSelect({
  value,
  hidden,
}: {
  value: CatalogQuery["sort"];
  hidden: [string, string][];
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  return (
    <Form
      action={getPathname({ locale, href: "/courses" })}
      scroll={false}
      className="flex items-center gap-2"
    >
      {hidden.map(([k, v]) => (
        <input key={`${k}-${v}`} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="catalog-sort" className="text-[13px] text-muted-foreground">
        {t("sort")}
      </label>
      <select
        key={value} // remount on navigation so the shown option follows the URL
        id="catalog-sort"
        name="sort"
        defaultValue={value}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-[38px] rounded-[10px] border border-[#E3DFD8] bg-card px-2.5 text-[13px] outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>
            {t(`sortOption.${s}`)}
          </option>
        ))}
      </select>
      <noscript>
        <button
          type="submit"
          className="h-[38px] rounded-[10px] border border-border px-3 text-[13px]"
        >
          {t("sort")}
        </button>
      </noscript>
    </Form>
  );
}
