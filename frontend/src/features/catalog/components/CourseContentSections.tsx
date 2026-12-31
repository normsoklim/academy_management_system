// The text of a course page, shared by the public page and the staff preview. No "use client": it
// renders on either side, and server components read the class names below.
import { AwardIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

import type { CourseContent } from "../content";
import type { Course } from "../data";
import { CATEGORY_STYLE } from "./CourseParts";

export const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";
export const LINK = cn(
  "rounded-sm font-semibold underline underline-offset-4 hover:text-brand-deep",
  FOCUS,
);
/** Clears the header and the section links. */
export const SECTION = "scroll-mt-36 pt-12";
export const H2 = "text-2xl font-bold";

// Keys are positions: staff can type the same title, skill or time twice.

export function ObjectivesSection({ items }: { items: CourseContent["objectives"] }) {
  const t = useTranslations("CourseDetail");
  if (!items.length) return null;
  return (
    <section className="pt-10" aria-labelledby="learn-heading">
      <h2 id="learn-heading" className={H2}>
        {t("learn")}
      </h2>
      <ul className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {items.map((o, i) => (
          <li key={i} className="flex gap-3">
            <CheckIcon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-status-open"
              strokeWidth={2.5}
            />
            <div>
              <h3 className="text-base leading-snug font-bold tracking-normal">{o.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{o.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SkillsSection({
  skills,
  category,
  webinar,
}: {
  skills: string[];
  category: Course["category"];
  webinar: boolean;
}) {
  const t = useTranslations("CourseDetail");
  if (!skills.length) return null;
  return (
    // Less space when nothing is above it.
    <section className="pt-12 first:pt-10" aria-labelledby="skills-heading">
      <h2 id="skills-heading" className={H2}>
        {t(webinar ? "topics" : "skills")}
      </h2>
      <ul className="mt-5 flex flex-wrap gap-2">
        {skills.map((skill, i) => (
          <li
            key={i}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-semibold",
              CATEGORY_STYLE[category].soft,
              CATEGORY_STYLE[category].text,
            )}
          >
            {skill}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ModulesSection({
  outline,
  certificate,
  category,
}: {
  outline: CourseContent["outline"];
  certificate: boolean;
  category: Course["category"];
}) {
  const t = useTranslations("CourseDetail");
  if (!outline.length) return null;
  return (
    <section id="modules" className={SECTION} aria-labelledby="modules-heading">
      <h2 id="modules-heading" className={H2}>
        {t("modulesTitle", { count: outline.length })}
      </h2>
      <div className="mt-5 rounded-2xl border border-border bg-card px-5 sm:px-7">
        <Accordion type="multiple" defaultValue={["0"]}>
          {outline.map((m, i) => (
            <AccordionItem key={i} value={String(i)} className="border-border">
              <AccordionTrigger className="items-center gap-4 py-5 hover:no-underline **:data-[slot=accordion-trigger-icon]:size-5">
                <span>
                  <span className="block text-lg leading-snug font-bold">{m.title}</span>
                  <span className="mt-1 block text-[13px] font-normal text-muted-foreground">
                    {t("moduleLine", { number: i + 1, count: m.topics.length })}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-6 text-[15px] leading-relaxed">
                <p className="max-w-[62ch] text-foreground/80">{m.text}</p>
                <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
                  {m.topics.map((topic, j) => (
                    <li key={j}>{topic}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        {certificate && (
          <div className="flex items-start gap-4 border-t border-border py-6">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-xl",
                CATEGORY_STYLE[category].soft,
                CATEGORY_STYLE[category].text,
              )}
            >
              <AwardIcon className="size-6" strokeWidth={1.75} />
            </span>
            <div>
              <h3 className="text-lg font-bold tracking-normal">{t("certTitle")}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("certText")}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function AgendaSection({ agenda }: { agenda: CourseContent["agenda"] }) {
  const t = useTranslations("CourseDetail");
  if (!agenda.length) return null;
  return (
    <section id="agenda" className={SECTION} aria-labelledby="agenda-heading">
      <h2 id="agenda-heading" className={H2}>
        {t("agenda")}
      </h2>
      <ol className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:px-7">
        {agenda.map((a, i) => (
          <li key={i} className="flex gap-5 py-5 sm:gap-8">
            <span className="w-12 shrink-0 leading-snug font-bold tabular-nums">{a.time}</span>
            <div>
              <h3 className="text-base leading-snug font-bold tracking-normal">{a.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{a.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
