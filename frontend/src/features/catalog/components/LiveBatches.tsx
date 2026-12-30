"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import type { Course } from "../data";
import { useCourseUpdates, useLiveCourse, withLive, type LiveCourse } from "./CoursePrice";
import { CATEGORY_STYLE, StatusChip, useCourseText } from "./CourseParts";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

function useDate() {
  const format = useFormatter();
  return (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Dates as the server wrote them. Chrome has no Khmer date data, so formatting them again in the
 * browser would turn them into English and break hydration.
 */
export type BatchText = { date: string; time: string; deadline: string };
type Texts = Partial<Record<string, BatchText>>;

/** The registration deadline, on its own or in the "Registration closes" line. */
export function Deadline({
  course,
  text,
  sentence,
}: {
  course: Course;
  text: string;
  sentence?: boolean;
}) {
  const t = useTranslations("CourseDetail");
  const format = useDate();
  const { deadline } = useLiveCourse(course);
  const date = deadline === course.deadline ? text : format(deadline);
  return sentence ? t("registerBy", { date }) : date;
}

/** Cancelled batches leave the list; the page's own batch stays and says so. */
const listed = (batch: LiveCourse, current: string) =>
  batch.code === current || batch.batchStatus !== "cancelled";

export function BatchOptions({
  batches,
  current,
  texts,
}: {
  batches: Course[];
  current: string;
  texts: Texts;
}) {
  const updates = useCourseUpdates();
  return (
    <ul className="mt-4 flex flex-col gap-2.5">
      {batches
        .map((b) => withLive<LiveCourse>(b, updates))
        .filter((b) => listed(b, current))
        .map((b) => (
          <li key={b.code}>
            <BatchOption batch={b} current={b.code === current} text={texts[b.code]!} />
          </li>
        ))}
    </ul>
  );
}

function BatchOption({
  batch,
  current,
  text,
}: {
  batch: LiveCourse;
  current: boolean;
  text: BatchText;
}) {
  const t = useTranslations("CourseDetail");
  const body = (
    <>
      <span className={cn("font-mono text-[13px] font-bold", CATEGORY_STYLE[batch.category].text)}>
        {batch.code}
        {current && <span className="sr-only"> ({t("thisBatch")})</span>}
      </span>
      <span className="text-sm font-semibold">{text.date}</span>
      <span className="text-xs text-muted-foreground">{text.time}</span>
      <span className="mt-1">
        <StatusChip course={batch} />
      </span>
    </>
  );
  const box = "flex flex-col gap-0.5 rounded-[14px] p-3.5";
  return current ? (
    <div aria-current="true" className={cn(box, "border-2 border-foreground bg-cream")}>
      {body}
    </div>
  ) : (
    <Link
      href={`/courses/${batch.code}`}
      className={cn(box, "border border-border hover:bg-secondary", FOCUS)}
    >
      {body}
    </Link>
  );
}

export function BatchTable({
  course,
  batches,
  texts,
}: {
  course: Course;
  batches: Course[];
  texts: Texts;
}) {
  const t = useTranslations("CourseDetail");
  const text = useCourseText();
  const date = useDate();
  const updates = useCourseUpdates();
  const live = features.trainerPortal ? updates[course.code]?.batches : undefined;
  const built = new Set(batches.map((b) => b.code));
  const rows = [
    // The API leaves cancelled and unpublished batches out of its list.
    ...batches
      .filter((b) => !live || b.code === course.code || live.some((l) => l.code === b.code))
      .map((b) => {
        const now = withLive<LiveCourse>(b, updates);
        const built = texts[b.code]!;
        const deadline = now.deadline === b.deadline ? built.deadline : date(now.deadline);
        return { ...now, page: true, text: { ...built, deadline } };
      }),
    ...(live ?? [])
      .filter((b) => !built.has(b.code))
      .map((b) => ({
        ...b,
        full: b.batchStatus === "full",
        page: false,
        text: { date: text.date(b), time: text.time(b), deadline: date(b.deadline) },
      })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (rows.length < 2) return null;

  return (
    <section className="container-site pt-16" aria-labelledby="batches-heading">
      <p className="eyebrow text-brand-deep">{t("batches")}</p>
      <h2 id="batches-heading" className="mt-2.5 text-3xl font-bold md:text-[34px]">
        {t("batchesTitle")}
      </h2>
      <div className="mt-5 overflow-x-auto rounded-[18px] border border-border bg-card">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] tracking-[0.1em] text-muted-foreground uppercase">
              {(["code", "dates", "time", "format", "deadline", "status"] as const).map((k) => (
                <th key={k} scope="col" className="px-3 py-3.5 font-bold">
                  {t(`table.${k}`)}
                </th>
              ))}
              <th scope="col" className="px-3 py-3.5">
                <span className="sr-only">{t("table.action")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.code} className="border-t border-border">
                <td
                  className={cn(
                    "px-3 py-3.5 font-mono text-[13px] font-bold",
                    CATEGORY_STYLE[course.category].text,
                  )}
                >
                  {b.code}
                </td>
                <td className="px-3 py-3.5">{b.text.date}</td>
                <td className="px-3 py-3.5">{b.text.time}</td>
                <td className="px-3 py-3.5">{b.durationLabel}</td>
                <td className="px-3 py-3.5">{b.text.deadline}</td>
                <td className="px-3 py-3.5">
                  <StatusChip course={b} />
                </td>
                <td className="px-3 py-3.5 text-right">
                  {b.code === course.code ? (
                    <span className="text-[13px] text-muted-foreground">{t("thisBatch")}</span>
                  ) : b.page ? (
                    <Link
                      href={`/courses/${b.code}`}
                      className={cn("text-[13px] font-bold text-brand-deep hover:underline", FOCUS)}
                    >
                      {t("viewBatch")}
                      <span className="sr-only">: {b.code}</span>
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
