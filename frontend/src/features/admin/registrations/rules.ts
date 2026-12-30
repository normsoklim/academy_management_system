import type { AdminRegistration, EnrollmentStatus } from "@/lib/api/client";

// T5.6 registration filters and status rules, shared by the screen (URL state) and the mocks.
export const REGISTRATION_STATUSES = ["pending", "confirmed", "cancelled"] as const;

export type RegistrationFilters = {
  course: string;
  status: EnrollmentStatus | "";
  from: string;
  to: string;
};

export const day = (value: string | null) =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";

/** Reads filters from a URL query; unknown or malformed values are dropped. */
export function parseRegistrationFilters(params: URLSearchParams): RegistrationFilters {
  const status = params.get("status") as EnrollmentStatus;
  return {
    course: params.get("course")?.trim() ?? "",
    status: REGISTRATION_STATUSES.includes(status) ? status : "",
    from: day(params.get("from")),
    to: day(params.get("to")),
  };
}

/** Calendar day (YYYY-MM-DD) in Cambodia time, so the date filter matches what staff see. */
export const cambodiaDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });

export function matchesRegistrationFilters(
  registration: Pick<AdminRegistration, "courseCode" | "status" | "enrolledAt">,
  filters: RegistrationFilters,
) {
  const enrolled = cambodiaDay(registration.enrolledAt);
  return (
    (!filters.course || registration.courseCode === filters.course) &&
    (!filters.status || registration.status === filters.status) &&
    (!filters.from || enrolled >= filters.from) &&
    (!filters.to || enrolled <= filters.to)
  );
}

/** Staff can confirm or cancel; pending is only ever set by a new enrollment. */
export const canSetRegistrationStatus = (current: EnrollmentStatus, next: EnrollmentStatus) =>
  next !== "pending" && next !== current;

const WEEK = 7 * 86_400_000;

/** Figures for the cards and filter pills. `seatCourses` counts courses with a confirmed seat. */
export function registrationStats(
  registrations: Pick<AdminRegistration, "status" | "enrolledAt" | "courseCode">[],
  now = Date.now(),
) {
  const of = (status: EnrollmentStatus) => registrations.filter((r) => r.status === status);
  const confirmed = of("confirmed");
  return {
    newThisWeek: registrations.filter((r) => Date.parse(r.enrolledAt) > now - WEEK).length,
    pending: of("pending").length,
    confirmed: confirmed.length,
    cancelled: of("cancelled").length,
    seatCourses: new Set(confirmed.map((r) => r.courseCode)).size,
  };
}
