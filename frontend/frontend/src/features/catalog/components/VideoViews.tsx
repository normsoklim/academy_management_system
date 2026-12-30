import { CirclePlayIcon, ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { VideoCourse } from "@/features/learning/data";
import { hoursMinutes } from "@/features/learning/format";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { CATEGORY_STYLE } from "./CourseParts";
import { CoursePrice } from "./CoursePrice";

// Video courses of the online LMS (Phase 3, D58), beside the scheduled courses. No date and no seats.
function useVideoText(course: VideoCourse) {
  const t = useTranslations("Catalog");
  const { hours, minutes } = hoursMinutes(course.durationSeconds);
  return {
    level: t(`levelName.${course.level}`),
    length: t(hours ? "video.hoursMinutes" : "video.minutes", { hours, minutes }),
    lessons: t("video.lessons", { count: course.lessons }),
  };
}

function VideoCta({ course }: { course: VideoCourse }) {
  const t = useTranslations("Catalog");
  return (
    <Link
      href={`/learn/courses/${course.code}`}
      className="inline-flex h-10 items-center rounded-full bg-primary px-[18px] text-[13px] font-bold whitespace-nowrap text-white outline-none hover:bg-brand-deep focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {t("video.view")}
      <span className="sr-only">: {course.code}</span>
    </Link>
  );
}

function AnyTime() {
  const t = useTranslations("Catalog");
  return (
    <span className="inline-block rounded-full bg-status-open-soft px-2.5 py-1 text-[11px] font-bold text-status-open">
      {t("video.anyTime")}
    </span>
  );
}

export function VideoCard({ course }: { course: VideoCourse }) {
  const t = useTranslations("Catalog");
  const text = useVideoText(course);
  const style = CATEGORY_STYLE[course.category];
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-card shadow-[0_14px_34px_rgba(37,36,34,0.06)]">
      <div
        className={cn(
          "relative flex h-[116px] flex-col justify-between overflow-hidden px-[18px] py-4 text-white",
          style.cover,
        )}
      >
        <CirclePlayIcon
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
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">
            {t("format.online_video")}
          </span>
        </div>
        <p className="relative text-xs font-semibold tracking-[0.08em] uppercase">
          {t(`category.${course.category}`)}
        </p>
      </div>
      <div className="flex flex-1 flex-col px-5 pt-[18px] pb-5">
        <p className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{text.level}</span>
          <span>{text.length}</span>
        </p>
        <h3 className="mt-2 text-lg leading-snug font-semibold">{course.title}</h3>
        <ul className="mt-3.5 flex flex-col gap-1.5 text-[13px] text-foreground/80">
          <li className="flex gap-2">
            <CirclePlayIcon aria-hidden="true" className="mt-0.5 size-[15px] shrink-0" />
            {text.lessons}
          </li>
          <li className="flex gap-2">
            <ClockIcon aria-hidden="true" className="mt-0.5 size-[15px] shrink-0" />
            {t("video.ownPace")}
          </li>
        </ul>
        <div className="mt-auto pt-[18px]">
          <AnyTime />
          <div className="mt-2 flex items-end justify-between gap-3">
            <CoursePrice course={course} className="text-xl font-bold" />
            <VideoCta course={course} />
          </div>
        </div>
      </div>
    </article>
  );
}

export function VideoRow({ course }: { course: VideoCourse }) {
  const t = useTranslations("Catalog");
  const text = useVideoText(course);
  const style = CATEGORY_STYLE[course.category];
  const tags = [
    t("format.online_video"),
    text.length,
    t(`language.${course.language}`),
    course.trainer.name,
  ];
  return (
    // Same layout as CourseRow, with a play icon in place of the date.
    <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[18px] border border-border bg-card p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-4 sm:px-6 sm:py-5">
      <div className="shrink-0 basis-24 border-r-2 border-border pr-3 sm:pr-[18px]">
        <CirclePlayIcon
          aria-hidden="true"
          strokeWidth={1.75}
          className={cn("size-7 sm:size-10", style.text)}
        />
        <p className="mt-1.5 max-w-20 text-xs font-bold tracking-[0.08em] uppercase">
          {t("video.short")}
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
          <span className="whitespace-nowrap">{text.level}</span>
        </p>
        <h3 className="mt-2 text-[17px] leading-snug font-semibold sm:text-[19px]">
          {course.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground sm:hidden">
          {[tags[0], tags[1], tags[3]].join(" · ")}
        </p>
        <p className="mt-1.5 hidden text-sm leading-relaxed text-foreground/80 sm:block">
          {course.description}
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
        <AnyTime />
        <div className="ml-auto sm:ml-0">
          <CoursePrice course={course} className="text-xl font-bold" />
        </div>
        <VideoCta course={course} />
      </div>
    </article>
  );
}
