import type { Course } from "@/features/catalog/data";
import { withLive, type Updates } from "@/features/catalog/components/CoursePrice";
import type { StudentEnrollment } from "@/lib/api/client";

/** Cambodian names start with the family name: "SOK Malis" is greeted as Malis. */
export const givenName = (name: string) =>
  name.trim().split(/\s+/).slice(1).join(" ") || name.trim();

/** What the member still has ahead, soonest first, and how many courses they finished. */
export function splitEnrollments(list: StudentEnrollment[], now: number) {
  const running = list.filter((e) => e.status !== "cancelled" && e.batchStatus !== "cancelled");
  const over = (e: StudentEnrollment) =>
    e.batchStatus === "completed" || Date.parse(e.endsAt) < now;
  return {
    upcoming: running
      .filter((e) => !over(e))
      .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
    // Without batches the API sends no batchStatus, so the end date decides.
    completed: running.filter(
      (e) => e.status === "confirmed" && (e.batchStatus ? e.batchStatus === "completed" : over(e)),
    ).length,
  };
}

/**
 * Courses the member can still register for at a member price, soonest first. The one the Academy
 * features leads when it is among them.
 */
export function pickCourses(
  courses: Course[],
  updates: Updates,
  enrolledCodes: string[],
  featuredCode: string | undefined,
  now: number,
) {
  return courses
    .map((c) => withLive(c, updates))
    .filter((c) => {
      const price = updates[c.code];
      return (
        (c.status === "open" || c.status === "few") &&
        !("full" in c && c.full) &&
        Date.parse(c.deadline) > now &&
        !enrolledCodes.includes(c.code) &&
        typeof price?.memberPriceCents === "number" &&
        price.memberPriceCents < (price.priceCents ?? 0)
      );
    })
    .toSorted(
      (a, b) =>
        Number(b.code === featuredCode) - Number(a.code === featuredCode) ||
        Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
}
