import type { AdminCourse, AdminCourseInput } from "@/lib/api/client";

import { courseRequestSchema, isoToLocalInput, type BatchFormInput } from "./schema";

export type CourseState = "open" | "full" | "closed" | "draft" | "archived";

/** A table row: one batch, or in the catalog the latest batch standing for all of its course. */
export type CourseRow = AdminCourse & {
  key: string;
  batches: AdminCourse[];
  state: CourseState;
};

type Seats = Record<string, number> | null;
const DAY = 86_400_000;

// shortcut: the API has no course record, only dated runs, so runs of one course are matched by
// these fields and renaming one run splits it off. Group by a course ID once the API returns one.
export const courseKey = (c: Pick<AdminCourse, "category" | "level" | "part" | "title">) =>
  [c.category, c.level, c.part ?? "", c.title.trim().toLowerCase()].join("|");

function batchState(c: AdminCourse, seats: Seats, now: number): CourseState {
  if (c.status !== "published") return c.status;
  if (Date.parse(c.deadline) < now) return "closed";
  return (seats?.[c.code] ?? 0) >= c.capacity ? "full" : "open";
}

export function toBatchRow(c: AdminCourse, seats: Seats, now = Date.now()): CourseRow {
  return { ...c, key: courseKey(c), batches: [c], state: batchState(c, seats, now) };
}

const STATE_ORDER: CourseState[] = ["open", "full", "closed", "draft", "archived"];

/** One row per course. The state is the best one among its batches: open if any batch is open. */
export function toCatalog(courses: AdminCourse[], seats: Seats, now = Date.now()): CourseRow[] {
  const groups = new Map<string, AdminCourse[]>();
  for (const c of courses) {
    const key = courseKey(c);
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return [...groups].map(([key, batches]) => {
    const live = batches.filter((c) => c.status !== "archived");
    const latest = (live.length > 0 ? live : batches).reduce((a, b) =>
      Date.parse(b.startsAt) > Date.parse(a.startsAt) ? b : a,
    );
    const states = batches.map((c) => batchState(c, seats, now));
    return { ...latest, key, batches, state: STATE_ORDER.find((s) => states.includes(s))! };
  });
}

/** Suggested start for the next batch: four weeks after the latest one, or after today. */
export function nextStartDate(latest: AdminCourse, now = Date.now()) {
  const from = Math.max(Date.parse(latest.startsAt), now);
  return isoToLocalInput(new Date(from + 28 * DAY).toISOString()).slice(0, 10);
}

/** The course's latest batch moved to a new start day, keeping its times, length and deadline gap. */
export function batchRequest(latest: AdminCourse, form: BatchFormInput): AdminCourseInput {
  const move =
    Date.parse(form.startDate) - Date.parse(isoToLocalInput(latest.startsAt).slice(0, 10));
  const shift = (iso: string) => new Date(Date.parse(iso) + move).toISOString();
  return courseRequestSchema.parse({
    ...latest,
    startsAt: shift(latest.startsAt),
    endsAt: shift(latest.endsAt),
    deadline: shift(latest.deadline),
    capacity: form.capacity,
    trainerId: form.trainerId || null,
  });
}
