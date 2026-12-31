import { type Course, courses } from "./data";
import { type Detail, details } from "./detail-content";

export const getCourse = (code: string) => courses.find((c) => c.code === code);

export const getDetail = (code: string): Detail => details[code] ?? {};

// Batches of one course share category, level-part (the code after "-") and title.
export const batchesOf = (course: Course) =>
  courses
    .filter(
      (c) =>
        c.category === course.category &&
        c.title === course.title &&
        c.code.split("-")[1] === course.code.split("-")[1],
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

/**
 * Other courses to look at: the same department first, then the soonest. The latest batch stands for
 * a course. The page shows the first three that are still open, so there are some to spare.
 */
export const relatedCourses = (course: Course, limit = 6) =>
  courses
    .filter(
      (c) =>
        c.mode !== "online_live" &&
        c.status !== "closed" &&
        c.title !== course.title &&
        batchesOf(c).at(-1)!.code === c.code,
    )
    .sort(
      (a, b) =>
        Number(b.category === course.category) - Number(a.category === course.category) ||
        a.startsAt.localeCompare(b.startsAt),
    )
    .slice(0, limit);

export const otherWebinars = (course: Course, limit = 6) =>
  courses
    .filter((c) => c.mode === "online_live" && c.code !== course.code)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, limit);

// "2027-01-27T12:00:00+07:00" -> "20270127T050000Z" (UTC, the calendar formats' basic form).
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const icsText = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`);

export function calendarLinks(c: Course) {
  const q = (params: Record<string, string>) => new URLSearchParams(params).toString();
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ann & Associates Academy//Courses//EN",
    "BEGIN:VEVENT",
    `UID:${c.code}@academy.example.com`,
    `DTSTAMP:${utc(c.startsAt)}`,
    `DTSTART:${utc(c.startsAt)}`,
    `DTEND:${utc(c.endsAt)}`,
    `SUMMARY:${icsText(`${c.title} (${c.code})`)}`,
    `DESCRIPTION:${icsText(c.summary)}`,
    `LOCATION:${icsText(c.venue)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return {
    google: `https://calendar.google.com/calendar/render?${q({
      action: "TEMPLATE",
      text: `${c.title} (${c.code})`,
      dates: `${utc(c.startsAt)}/${utc(c.endsAt)}`,
      details: c.summary,
      location: c.venue,
    })}`,
    outlook: `https://outlook.live.com/calendar/0/action/compose?${q({
      subject: `${c.title} (${c.code})`,
      startdt: new Date(c.startsAt).toISOString(),
      enddt: new Date(c.endsAt).toISOString(),
      body: c.summary,
      location: c.venue,
    })}`,
    ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`,
  };
}
