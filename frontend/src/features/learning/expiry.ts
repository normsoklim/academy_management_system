import { phnomPenhDay } from "@/features/admin/settings/schema";

import type { LearningCourse, LearningPass } from "./api";

const WARN_DAYS = 7;

/** When the pass stops opening courses: in the grace days, the last of them. */
export const passEnd = ({ status, currentPeriodEnd, graceUntil }: LearningPass) =>
  (status === "grace" && graceUntil) || currentPeriodEnd;

/**
 * Calendar days in Phnom Penh until `end`, 0 being today. Null when there is no warning to show:
 * the end has passed or is more than 7 days away.
 */
export function endsInDays(end: string, now = new Date()) {
  if (Date.parse(end) <= now.getTime()) return null;
  const days = (Date.parse(phnomPenhDay(end)) - Date.parse(phnomPenhDay(now))) / 86_400_000;
  return days <= WARN_DAYS ? days : null;
}

/** The same for a course, which ends with the last of its ways in. */
export function courseEndsInDays(
  { access, locked }: Pick<LearningCourse, "access" | "locked">,
  pass: LearningPass | null,
  now = new Date(),
) {
  if (locked) return null;
  const ends: string[] = [];
  for (const { source, expiresAt } of access) {
    const end = source === "pass" ? pass && passEnd(pass) : expiresAt;
    // A way in with no end keeps the course open.
    if (!end) return null;
    ends.push(end);
  }
  ends.sort((a, b) => Date.parse(a) - Date.parse(b));
  const last = ends.at(-1);
  return last ? endsInDays(last, now) : null;
}
