import { type Course, courses } from "../catalog/data";

// Batches still taking registrations. Closed batches stay out of the enrollment form.
export function enrollableCourses(list: Course[] = courses) {
  return list
    .filter((c) => c.status !== "closed")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.code.localeCompare(b.code));
}

export function enrollHref(code?: string | null) {
  const c = code?.trim();
  return c ? `/enroll?course=${encodeURIComponent(c)}` : "/enroll";
}

/** Login link that returns to the enrollment form for the same batch and locale. */
export function loginToEnrollHref(code?: string | null, locale = "en") {
  return `/login?next=${encodeURIComponent(`/${locale}${enrollHref(code)}`)}`;
}
