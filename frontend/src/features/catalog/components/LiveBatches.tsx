"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import type { Course } from "../data";
import { useCourseUpdates, useLiveCourse, withLive, type LiveCourse } from "./CoursePrice";
import { StatusChip, useCourseText } from "./CourseParts";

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

/** The last day to register, while there is something to register for. */
export function Deadline({ course, text }: { course: Course; text: string }) {
  const t = useTranslations("CourseDetail");
  const format = useDate();
  const { deadline, status, full } = useLiveCourse<LiveCourse>(course);
  if (status === "closed" || full) return null;
  const date = deadline === course.deadline ? text : format(deadline);
  return (
    <p className="mt-3 text-center text-[13px] text-muted-foreground">
      {t("registerBy", { date })}
    </p>
  );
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
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-2",
          current ? "border-foreground" : "border-foreground/30",
        )}
      >
        {current && <span className="size-2 rounded-full bg-foreground" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="text-[15px] font-bold">{text.date}</span>
          <StatusChip course={batch} />
        </span>
        <span className="mt-1 block text-[13px] text-muted-foreground">{text.time}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{batch.code}</span>
        {current && <span className="sr-only"> ({t("thisBatch")})</span>}
      </span>
    </>
  );
  const box = "flex items-start gap-3 rounded-xl p-3.5";
  return current ? (
    <div aria-current="true" className={cn(box, "border-2 border-foreground")}>
      {body}
    </div>
  ) : (
    <Link
      href={`/courses/${batch.code}`}
      className={cn(box, "border border-border hover:border-foreground/40", FOCUS)}
    >
      {body}
    </Link>
  );
}

export function BatchDates({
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
  // The section links come from the built list, so what that list links to must be here.
  if (rows.length < 2 && batches.length < 2) return null;

  return (
    <section id="dates" className="scroll-mt-36 pt-12" aria-labelledby="dates-heading">
      <h2 id="dates-heading" className="text-2xl font-bold">
        {t("dates")}
      </h2>
      <ul className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card">
        {rows.map((b) => (
          <li
            key={b.code}
            className="grid gap-x-6 gap-y-2 px-5 py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto_5.5rem] sm:items-center"
          >
            <div>
              <p className="text-base font-bold">{b.text.date}</p>
              <p className="mt-1 leading-relaxed text-muted-foreground">
                {b.text.time} · {b.durationLabel}
              </p>
              <p className="leading-relaxed text-muted-foreground">
                {b.code}
                {b.status === "closed" || b.full ? null : (
                  <> · {t("registerBy", { date: b.text.deadline })}</>
                )}
              </p>
            </div>
            <div>
              <StatusChip course={b} />
            </div>
            <div className="sm:text-right">
              {b.code === course.code ? (
                <span className="text-muted-foreground">{t("thisBatch")}</span>
              ) : b.page ? (
                <Link
                  href={`/courses/${b.code}`}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-md font-bold underline underline-offset-4 hover:text-brand-deep",
                    FOCUS,
                  )}
                >
                  {t("viewBatch")}
                  <span className="sr-only">: {b.code}</span>
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
