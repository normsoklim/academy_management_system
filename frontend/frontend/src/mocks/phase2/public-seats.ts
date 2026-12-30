import type { CourseBatch, CourseSeats } from "@/lib/api/phase2";

import type { StoredAdminCourse } from "../admin-courses";
import { view, type Batches } from "./batches-store";

// The catalog fixtures call 6 and 4 seats "few" and 10 or more "open".
export const FEW_SEATS = 6;

/** What a visitor may know about a batch's seats. Never the meeting link. */
export function publicSeatFields(ctx: Batches, course: StoredAdminCourse): CourseSeats {
  const { status: batchStatus, seatsLeft } = view(ctx, course);
  // Only a published course takes registrations.
  const open = batchStatus === "open" && course.status === "published";
  const status: CourseSeats["status"] = open
    ? seatsLeft <= FEW_SEATS
      ? "few"
      : "open"
    : batchStatus === "full" && course.status === "published"
      ? "waitlist"
      : "closed";
  return {
    status,
    // shortcut: webinars show "Seats available" rather than a count, as the fixtures do.
    seatsLeft:
      batchStatus === "full" ? 0 : open && course.mode === "online_live" ? null : seatsLeft,
    deadline: course.deadline,
    batchStatus,
  };
}

// Same course, other dates: category, title and level-part (the code after "-"), as batchesOf does.
const sameCourse = (a: StoredAdminCourse, b: StoredAdminCourse) =>
  a.category === b.category && a.title === b.title && a.code.split("-")[1] === b.code.split("-")[1];

export const publicBatches = (ctx: Batches, course: StoredAdminCourse): CourseBatch[] =>
  ctx.courses
    .filter((c) => c.code !== course.code && c.status === "published" && sameCourse(c, course))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((c) => ({
      code: c.code,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      durationLabel: c.durationLabel,
      ...publicSeatFields(ctx, c),
    }))
    .filter((b) => b.batchStatus !== "cancelled");
