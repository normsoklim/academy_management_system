"use client";

// The page is built with one text; these swap in what staff have saved since, when the API sends it.
// Never import features/catalog/detail here: it would send every course's text to the browser.
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import type { CourseContent } from "../content";
import {
  AgendaSection,
  LINK,
  ModulesSection,
  ObjectivesSection,
  SkillsSection,
} from "./CourseContentSections";
import { useCourseUpdates } from "./CoursePrice";
import { FactStrip } from "./FactStrip";
import { SectionNav } from "./SectionNav";

function useLive<K extends keyof CourseContent>(
  code: string,
  key: K,
  built: CourseContent[K],
): CourseContent[K] {
  return (useCourseUpdates()[code]?.[key] as CourseContent[K] | undefined) ?? built;
}

export function LiveObjectives({
  code,
  items,
}: {
  code: string;
  items: CourseContent["objectives"];
}) {
  return <ObjectivesSection items={useLive(code, "objectives", items)} />;
}

export function LiveSkills({
  code,
  skills,
  ...props
}: { code: string } & ComponentProps<typeof SkillsSection>) {
  return <SkillsSection {...props} skills={useLive(code, "skills", skills)} />;
}

export function LiveModules({
  code,
  outline,
  ...props
}: { code: string } & ComponentProps<typeof ModulesSection>) {
  return <ModulesSection {...props} outline={useLive(code, "outline", outline)} />;
}

export function LiveAgenda({ code, agenda }: { code: string; agenda: CourseContent["agenda"] }) {
  return <AgendaSection agenda={useLive(code, "agenda", agenda)} />;
}

/** The facts of a course with an outline: the number of modules takes the first place, if any. */
export function LiveFacts({
  code,
  modules,
  items,
  className,
}: { code: string; modules: number } & ComponentProps<typeof FactStrip>) {
  const t = useTranslations("CourseDetail");
  const count = useCourseUpdates()[code]?.outline?.length ?? modules;
  const first = {
    label: t("nav.modules"),
    value: t("modules", { count }),
    note: (
      <a href="#modules" className={LINK}>
        {t("seeOutline")}
      </a>
    ),
  };
  return <FactStrip className={className} items={count ? [first, ...items.slice(1)] : items} />;
}

/** A part that shows a list is linked only while its list has something in it. */
export function LiveSectionNav({
  code,
  label,
  items,
}: {
  code: string;
  label: string;
  items: { id: string; label: string; list?: "outline" | "agenda"; built?: number }[];
}) {
  const live = useCourseUpdates()[code];
  return (
    <SectionNav
      label={label}
      items={items.filter(({ list, built }) => !list || (live?.[list]?.length ?? built))}
    />
  );
}
