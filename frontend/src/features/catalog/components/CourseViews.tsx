import { CalendarIcon, MapPinIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { getTrainer } from "../../trainers/data";
import type { Course } from "../data";
import { CATEGORY_STYLE, CourseCta, StatusChip, useCourseText } from "./CourseParts";
import { CoursePrice, PromoBadge } from "./CoursePrice";

export function CourseCard({ course }: { course: Course }) {
  const t = useTranslations("Catalog");
  const text = useCourseText();
  const style = CATEGORY_STYLE[course.category];
  const live = course.mode === "online_live";

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-card shadow-[0_14px_34px_rgba(37,36,34,0.06)]">
      <div
        className={cn(
          "relative flex h-[116px] flex-col justify-between overflow-hidden px-[18px] py-4 text-white",
          live ? "bg-charcoal" : style.cover,
        )}
      >
        <style.Icon
          aria-hidden="true"
          strokeWidth={1.5}
          className="absolute -right-3.5 -bottom-5 h-[130px] w-[150px] opacity-[0.16]"
        />
        <div className="relative flex items-start justify-between gap-2">
          <span
            className={cn(
              "rounded-lg bg-white px-2.5 py-1 font-mono text-[13px] font-bold",
              style.text,
            )}
          >
            {course.code}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold",
              live ? "bg-primary" : "border border-white/35 bg-black/30",
            )}
          >
            {t(`format.${course.mode}`)}
          </span>
        </div>
        <p className="relative text-xs font-semibold tracking-[0.08em] uppercase">
          {t(`category.${course.category}`)}
        </p>
      </div>
      <div className="flex flex-1 flex-col px-5 pt-[18px] pb-5">
        <p className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{text.level(course)}</span>
          <span>{course.durationLabel}</span>
        </p>
        <h3 className="mt-2 text-lg leading-snug font-semibold">{course.title}</h3>
        <ul className="mt-3.5 flex flex-col gap-1.5 text-[13px] text-foreground/80">
          {/* Node and browsers put different spaces in dates: keep the text of the server. */}
          <li className="flex gap-2" suppressHydrationWarning>
            <CalendarIcon aria-hidden="true" className="mt-0.5 size-[15px] shrink-0" />
            {text.date(course)} · {text.time(course)}
          </li>
          <li className="flex gap-2">
            <MapPinIcon aria-hidden="true" className="mt-0.5 size-[15px] shrink-0" />
            {course.venue}
          </li>
        </ul>
        <div className="mt-auto pt-[18px]">
          {/* The badges have the full width of the card, so each stays on one line. */}
          <div className="flex flex-wrap items-center gap-1.5 *:whitespace-nowrap">
            <StatusChip course={course} />
            <PromoBadge code={course.code} />
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <CoursePrice course={course} className="text-xl font-bold" badged />
            <CourseCta course={course} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function CourseRow({ course }: { course: Course }) {
  const t = useTranslations("Catalog");
  const format = useFormatter();
  const text = useCourseText();
  const style = CATEGORY_STYLE[course.category];
  const start = new Date(course.startsAt);
  const tags = [
    t(`format.${course.mode}`),
    course.durationLabel,
    t(`language.${course.language}`),
    (course.trainerId && getTrainer(course.trainerId)?.name) || t("trainerTbc"),
  ];

  return (
    // Phones: a compact row (date beside the title, no summary or tags) so a screen shows several
    // courses; the grid already gives the full card. From sm up: the wide row.
    <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[18px] border border-border bg-card p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-4 sm:px-6 sm:py-5">
      <div className="shrink-0 basis-24 border-r-2 border-border pr-3 sm:pr-[18px]">
        <p className="text-[28px] leading-none font-bold sm:text-[40px]">
          {format.dateTime(start, { day: "numeric" })}
        </p>
        <p className="mt-1 text-xs font-bold tracking-[0.08em] uppercase">
          {format.dateTime(start, { month: "short", year: "numeric" })}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground" suppressHydrationWarning>
          {format.dateTime(start, { hour: "numeric", minute: "2-digit" })}
        </p>
      </div>
      <div className="min-w-0 grow basis-72">
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn("rounded-[7px] px-2 py-1 font-mono font-bold", style.soft, style.text)}
          >
            {course.code}
          </span>
          {t(`category.${course.category}`)} ·{" "}
          <span className="whitespace-nowrap">{text.level(course)}</span>
        </p>
        <h3 className="mt-2 text-[17px] leading-snug font-semibold sm:text-[19px]">
          {course.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground sm:hidden">
          {[tags[0], tags[1], tags[3]].join(" · ")}
        </p>
        <p className="mt-1.5 hidden text-sm leading-relaxed text-foreground/80 sm:block">
          {course.summary}
        </p>
        <ul className="mt-3 hidden flex-wrap gap-2 text-xs sm:flex">
          {tags.map((tag) => (
            <li key={tag} className="rounded-full bg-cream px-2.5 py-1">
              {tag}
            </li>
          ))}
        </ul>
      </div>
      <div className="col-span-2 flex grow basis-40 flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 sm:flex-col sm:flex-nowrap sm:items-end sm:border-0 sm:pt-0">
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          <StatusChip course={course} />
          <PromoBadge code={course.code} />
        </div>
        <div className="ml-auto sm:ml-0">
          <CoursePrice course={course} className="text-xl font-bold" badged />
        </div>
        <CourseCta course={course} />
      </div>
    </article>
  );
}
