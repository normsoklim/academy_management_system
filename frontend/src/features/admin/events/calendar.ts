import {
  trainerName,
  type AdminCourse,
  type AdminEvent,
  type AdminTrainer,
} from "@/lib/api/client";

import type { CourseCategory } from "../courses/code";

export type CalendarStatus = "open" | "draft" | "completed";
export type ReadyCheck = { key: "speaker" | "place" | "published"; ok: boolean };

/** One row of the schedule: an academy event, or a live webinar with its batch code. */
export type CalendarItem = {
  code: string;
  title: string;
  category: CourseCategory;
  /** Null for webinars; the screen supplies the words. */
  type: string | null;
  startsAt: string;
  endsAt: string;
  place: string;
  /** Undefined when the record has no speaker field (events). Null when nobody is assigned. */
  speaker?: string | null;
  /** Dollars (Phase 1 field). Undefined when the record has no fee. */
  fee?: number;
  /** Seat limit. Undefined when the record has none (events). */
  capacity?: number;
  status: CalendarStatus;
  checks: ReadyCheck[];
  editHref: string;
  /** Null while the record is hidden from the site. */
  publicHref: string | null;
};

const TIME_ZONE = "Asia/Phnom_Penh";
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const weekdayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, weekday: "short" });
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/** YYYY-MM-DD in Cambodia time. */
export const dayKey = (date: Date | string) => dayKeyFormat.format(new Date(date));
export const formatDay = (iso: string) =>
  `${weekdayFormat.format(new Date(iso))} ${dateFormat.format(new Date(iso))}`;
/** "12:00 PM". Newer ICU puts a narrow no-break space before AM/PM. */
export const formatTime = (iso: string) => timeFormat.format(new Date(iso)).replace(/\s/g, " ");
/** "12:00 – 1:00 PM": the first AM/PM is left out when both ends share it. */
export function formatTimeRange(startsAt: string, endsAt: string) {
  const start = formatTime(startsAt);
  const end = formatTime(endsAt);
  if (dayKey(startsAt) !== dayKey(endsAt)) return `${start} – ${formatDay(endsAt)}, ${end}`;
  return `${start.slice(-2) === end.slice(-2) ? start.slice(0, -3) : start} – ${end}`;
}

export function buildItems(
  events: AdminEvent[],
  courses: AdminCourse[],
  trainers: Pick<AdminTrainer, "id" | "firstName" | "lastName">[],
  now = Date.now(),
): CalendarItem[] {
  const past = (endsAt: string) => Date.parse(endsAt) < now;
  const fromEvents = events.map((e): CalendarItem => {
    return {
      code: e.id.toUpperCase(),
      title: e.title,
      category: e.category,
      type: e.type,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      place: e.venue,
      // The API has no draft events: every saved event is on the site.
      status: past(e.endsAt) ? "completed" : "open",
      checks: [
        { key: "place", ok: Boolean(e.venue) },
        { key: "published", ok: true },
      ],
      editHref: `/admin/events/${encodeURIComponent(e.id)}`,
      publicHref: `/en/events/${encodeURIComponent(e.slug)}`,
    };
  });
  const webinars = courses
    .filter((c) => c.mode === "online_live" && c.status !== "archived")
    .map((c): CalendarItem => {
      const trainer = trainers.find((tr) => tr.id === c.trainerId);
      const speaker = trainer ? trainerName(trainer) : null;
      const published = c.status === "published";
      return {
        code: c.code,
        title: c.title.replace(/^Live webinar:\s*/i, ""),
        category: c.category,
        type: null,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        place: c.venue,
        speaker,
        fee: c.fee,
        capacity: c.capacity,
        status: !published ? "draft" : past(c.endsAt) ? "completed" : "open",
        checks: [
          { key: "speaker", ok: speaker !== null },
          { key: "place", ok: Boolean(c.venue) },
          { key: "published", ok: published },
        ],
        editHref: `/admin/courses/${encodeURIComponent(c.id)}`,
        publicHref: published ? `/en/courses/${encodeURIComponent(c.code)}` : null,
      };
    });
  return [...fromEvents, ...webinars].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
}

export const isUpcoming = (item: CalendarItem, now = Date.now()) => Date.parse(item.endsAt) >= now;
export const isReady = (item: CalendarItem) => item.checks.every((check) => check.ok);

/** `month` is YYYY-MM. */
export function shiftMonth(month: string, by: number) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Whole weeks, Monday first, as YYYY-MM-DD keys. */
export function monthCells(month: string) {
  const [year, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) =>
    new Date(Date.UTC(year, m - 1, i - lead + 1)).toISOString().slice(0, 10),
  );
}
