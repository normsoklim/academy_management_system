import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";

import { Link, getPathname } from "@/i18n/navigation";

import { trainers } from "../../trainers/data";
import {
  AUDIENCES,
  AVAILABILITY,
  DURATIONS,
  FORMATS,
  LANGUAGES,
  LEVELS,
  hiddenEntries,
  toParams,
  type CatalogQuery,
} from "../query";

const inputClass =
  "h-10 w-full rounded-[10px] border border-[#E3DFD8] bg-card px-3 text-[13px] outline-none focus-visible:ring-3 focus-visible:ring-ring";

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-border pt-[18px] pb-3.5">
      <legend className="float-left mb-3 w-full text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">
        {legend}
      </legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function Checks<T extends string>({
  name,
  values,
  selected,
  label,
  id,
}: {
  name: string;
  values: readonly T[];
  selected: T[];
  label: (v: T) => string;
  id: string;
}) {
  return (
    <ul>
      {values.map((v) => (
        <li key={v}>
          <label className="flex items-center gap-2.5 py-[5px] text-sm">
            <input
              type="checkbox"
              id={`${id}-${name}-${v}`}
              name={name}
              value={v}
              defaultChecked={selected.includes(v)}
              className="size-4 accent-brand"
            />
            {label(v)}
          </label>
        </li>
      ))}
    </ul>
  );
}

export function ResetLink() {
  const t = useTranslations("Catalog");
  return (
    <Link href="/courses" className="text-[13px] font-medium text-brand-deep hover:underline">
      {t("resetAll")}
    </Link>
  );
}

// A plain GET form: works without JavaScript. q, department, sort and view ride along as hidden inputs.
export function FilterForm({
  q,
  id,
  showHeader,
}: {
  q: CatalogQuery;
  id: string;
  showHeader: boolean;
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const date = (name: "from" | "to") => (
    <div>
      <label htmlFor={`${id}-${name}`} className="text-xs text-muted-foreground">
        {t(name)}
      </label>
      <input
        id={`${id}-${name}`}
        type="date"
        name={name}
        defaultValue={q[name]}
        className={`${inputClass} mt-1`}
      />
    </div>
  );
  const fee = (name: "minFee" | "maxFee") => (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      name={name}
      defaultValue={q[name]}
      placeholder={t(name === "minFee" ? "minFee" : "maxFee")}
      aria-label={t(name === "minFee" ? "minFeeLabel" : "maxFeeLabel")}
      className={inputClass}
    />
  );

  return (
    // next/form: a client-side navigation that keeps the scroll position. The key remounts the
    // fields when the URL changes (Reset all, chips), since they only read their default values.
    <Form
      key={toParams(q).toString()}
      action={getPathname({ locale, href: "/courses" })}
      scroll={false}
    >
      {hiddenEntries(q, [
        "format",
        "from",
        "to",
        "level",
        "duration",
        "minFee",
        "maxFee",
        "trainer",
        "lang",
        "audience",
        "avail",
      ]).map(([k, v]) => (
        <input key={`${k}-${v}`} type="hidden" name={k} value={v} />
      ))}
      {showHeader && (
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{t("filters")}</h2>
          <ResetLink />
        </div>
      )}
      <Group legend={t("group.format")}>
        <ul>
          {(["", ...FORMATS] as const).map((f) => (
            <li key={f}>
              <label className="flex items-center gap-2.5 py-[5px] text-sm">
                <input
                  type="radio"
                  name="format"
                  value={f}
                  defaultChecked={(q.format ?? "") === f}
                  className="size-4 accent-brand"
                />
                {f ? t(`format.${f}`) : t("formatAll")}
              </label>
            </li>
          ))}
        </ul>
      </Group>
      <Group legend={t("group.dateRange")}>
        <div className="flex flex-col gap-3">
          {date("from")}
          {date("to")}
        </div>
      </Group>
      <Group legend={t("group.level")}>
        <Checks
          id={id}
          name="level"
          values={LEVELS}
          selected={q.level}
          label={(v) => t(`levelOption.${v}`)}
        />
      </Group>
      <Group legend={t("group.duration")}>
        <Checks
          id={id}
          name="duration"
          values={DURATIONS}
          selected={q.duration}
          label={(v) => t(`durationOption.${v}`)}
        />
      </Group>
      <Group legend={t("group.fee")}>
        <div className="grid grid-cols-2 gap-2">
          {fee("minFee")}
          {fee("maxFee")}
        </div>
      </Group>
      <Group legend={t("group.trainer")}>
        <select
          name="trainer"
          defaultValue={q.trainer ?? ""}
          aria-label={t("group.trainer")}
          className={inputClass}
        >
          <option value="">{t("allTrainers")}</option>
          {trainers.map((tr) => (
            <option key={tr.id} value={tr.id}>
              {tr.name}
            </option>
          ))}
        </select>
      </Group>
      <Group legend={t("group.language")}>
        <Checks
          id={id}
          name="lang"
          values={LANGUAGES}
          selected={q.lang}
          label={(v) => t(`language.${v}`)}
        />
      </Group>
      <Group legend={t("group.audience")}>
        <Checks
          id={id}
          name="audience"
          values={AUDIENCES}
          selected={q.audience}
          label={(v) => t(`audience.${v}`)}
        />
      </Group>
      <Group legend={t("group.availability")}>
        <Checks
          id={id}
          name="avail"
          values={AVAILABILITY}
          selected={q.avail}
          label={(v) => t(`avail.${v}`)}
        />
      </Group>
      <button
        type="submit"
        className="mt-2 h-11 w-full rounded-full bg-ink text-sm font-semibold text-white outline-none hover:bg-foreground/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {t("apply")}
      </button>
      {!showHeader && (
        <p className="mt-4 text-center">
          <ResetLink />
        </p>
      )}
    </Form>
  );
}
