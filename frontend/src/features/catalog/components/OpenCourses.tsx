"use client";

import type { ReactNode } from "react";

import type { Course } from "../data";
import { useCourseUpdates, withLive, type LiveCourse } from "./CoursePrice";

/**
 * The first three of these courses that still take registrations now, or nothing at all.
 * The header and the cards come from the server.
 */
export function OpenCourses({
  items,
  header,
  labelledBy,
  className,
}: {
  items: { course: Pick<Course, "code" | "status">; card: ReactNode }[];
  header: ReactNode;
  labelledBy: string;
  className: string;
}) {
  const updates = useCourseUpdates();
  const open = items.filter(({ course }) => {
    const now: Pick<LiveCourse, "code" | "status" | "full"> = withLive(course, updates);
    return now.status !== "closed" && !now.full;
  });
  if (!open.length) return null;
  return (
    <section className={className} aria-labelledby={labelledBy}>
      {header}
      <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {open.slice(0, 3).map(({ course, card }) => (
          // Two columns: the third card would stand alone.
          <li key={course.code} className="md:max-lg:nth-3:hidden">
            {card}
          </li>
        ))}
      </ul>
    </section>
  );
}
