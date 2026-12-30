import { useFormatter, useTranslations } from "next-intl";

import { CATEGORY_STYLE } from "@/components/ui/category-badge";

import type { Course } from "../data";

export { CATEGORY_STYLE };
export { CourseCta, StatusChip } from "./LiveStatus";

export function useCourseText() {
  const t = useTranslations("Catalog");
  const format = useFormatter();
  const time = { hour: "numeric", minute: "2-digit" } as const;
  return {
    level: (c: Course) =>
      c.level === "preliminary" && c.part
        ? t("preliminaryPart", { part: c.part })
        : t(`levelName.${c.level}`),
    date: (c: Pick<Course, "startsAt" | "endsAt">) =>
      c.startsAt.slice(0, 10) === c.endsAt.slice(0, 10)
        ? format.dateTime(new Date(c.startsAt), {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : format.dateTimeRange(new Date(c.startsAt), new Date(c.endsAt), {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
    time: (c: Pick<Course, "startsAt" | "endsAt">) =>
      t("timeIct", {
        time: `${format.dateTime(new Date(c.startsAt), time)} – ${format.dateTime(new Date(c.endsAt), time)}`,
      }),
  };
}
