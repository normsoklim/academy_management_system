"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { useLiveCourse, type LiveCourse } from "./CoursePrice";

const STATUS_STYLE = {
  open: "bg-status-open-soft text-status-open",
  few: "bg-status-few-soft text-status-few",
  waitlist: "bg-status-waitlist-soft text-status-waitlist",
  closed: "bg-status-closed-soft text-status-closed",
} satisfies Record<LiveCourse["status"], string>;

/** Set when the batch is past taking registrations for a reason worth naming. */
export const overStatus = ({ batchStatus }: Pick<LiveCourse, "batchStatus">) =>
  batchStatus === "running" || batchStatus === "completed" || batchStatus === "cancelled"
    ? batchStatus
    : null;

type ChipCourse = Pick<LiveCourse, "code" | "status" | "seatsLeft" | "batchStatus" | "full">;

export function StatusChip({ course }: { course: ChipCourse }) {
  const t = useTranslations("Catalog");
  const live = useLiveCourse(course);
  const { status, seatsLeft } = live;
  const over = overStatus(live);
  const label = over
    ? t(`batchStatus.${over}`)
    : live.full
      ? t("status.full")
      : status === "open" || status === "few"
        ? seatsLeft
          ? // "Few left" in words, not only in the chip colour.
            t(status === "few" && live.batchStatus ? "status.fewLeft" : "status.seatsLeft", {
              count: seatsLeft,
            })
          : t("status.seatsOpen")
        : t(`status.${status}`);
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-1 text-[11px] font-bold",
        STATUS_STYLE[status],
      )}
    >
      {label}
    </span>
  );
}

export function CourseCta({ course }: { course: LiveCourse }) {
  const t = useTranslations("Catalog");
  const { status, full } = useLiveCourse(course);
  const quiet = status === "waitlist" || status === "closed";
  return (
    <Link
      href={`/courses/${course.code}`}
      className={cn(
        "inline-flex h-10 items-center rounded-full px-[18px] text-[13px] font-bold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2",
        quiet
          ? "border border-foreground/20 bg-card text-foreground hover:bg-secondary"
          : "bg-primary text-white hover:bg-brand-deep",
      )}
    >
      {status === "closed" || full ? t("viewDetails") : quiet ? t("joinWaitlist") : t("register")}
      <span className="sr-only">: {course.code}</span>
    </Link>
  );
}
