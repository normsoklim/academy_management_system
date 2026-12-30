import { COURSE_CATEGORIES, type CourseCategory } from "@/features/admin/courses/code";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { AdminCourseStatus, AdminRegistration } from "@/lib/api/client";
import { can, type Role } from "@/lib/auth/permissions";
import type { Features } from "@/lib/features";

export const REPORT_GROUP_BY = ["month", "day"] as const;
export type ReportGroupBy = (typeof REPORT_GROUP_BY)[number];

export type ReportView =
  "registrations" | "attendance" | "certificates" | "memberships" | "learning";

/** The views of the Reports page this person may open. A hidden one is never requested. */
export function reportViews(flags: Features, role: Role | undefined): ReportView[] {
  const views: ReportView[] = ["registrations"];
  if (flags.trainerPortal) views.push("attendance");
  if (flags.certificates && role && can(role, "certificates.view")) views.push("certificates");
  if (flags.membership && role && can(role, "memberships.manage")) views.push("memberships");
  if (flags.lms && role && can(role, "academy.manage")) views.push("learning");
  return views;
}

export type ReportFilters = {
  from: string;
  to: string;
  category: CourseCategory | "";
  groupBy: ReportGroupBy;
};

export type AdminReportSummary = {
  totalRegistrations: number;
  confirmedRegistrations: number;
  pendingRegistrations: number;
  cancelledRegistrations: number;
  newStudents: number;
  averageFillRate: number | null;
};

export type AdminReportPeriodRow = {
  period: string;
  registrations: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  newStudents: number;
};

export type AdminReportCategoryRow = {
  category: CourseCategory;
  registrations: number;
  confirmed: number;
  pending: number;
  cancelled: number;
};

export type AdminReportCourseRow = {
  courseCode: string;
  courseTitle: string;
  category: CourseCategory;
  startsAt: string;
  courseStatus: AdminCourseStatus;
  capacity: number;
  confirmedSeats: number;
  periodTotal: number;
  periodConfirmed: number;
  periodPending: number;
  periodCancelled: number;
  fillRate: number;
};

export type AdminReport = {
  summary: AdminReportSummary;
  byPeriod: AdminReportPeriodRow[];
  byCategory: AdminReportCategoryRow[];
  byCourse: AdminReportCourseRow[];
};

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (value: string | null) => (value && dayPattern.test(value) ? value : "");

/** Reads report filters from URL search params; unknown or malformed values are dropped. */
export function parseReportFilters(params: URLSearchParams): ReportFilters {
  const category = params.get("category") as CourseCategory;
  const groupBy = params.get("groupBy") as ReportGroupBy;
  return {
    from: validDay(params.get("from")),
    to: validDay(params.get("to")),
    category: COURSE_CATEGORIES.includes(category) ? category : "",
    groupBy: REPORT_GROUP_BY.includes(groupBy) ? groupBy : "month",
  };
}

/** Quick ranges for the reports page, as Cambodia-time start days. Each runs up to today. */
export function reportPresets(now = new Date()) {
  const [year, month] = cambodiaDay(now.toISOString()).split("-").map(Number);
  const firstOf = (monthsBack: number) =>
    new Date(Date.UTC(year, month - 1 - monthsBack, 1)).toISOString().slice(0, 10);
  return [
    { key: "thisMonth", from: firstOf(0) },
    { key: "last3Months", from: firstOf(2) },
    { key: "thisYear", from: firstOf(month - 1) },
  ] as const;
}

/** Period bucket (YYYY-MM or YYYY-MM-DD) in Cambodia time. */
export function periodKey(iso: string, groupBy: ReportGroupBy) {
  const day = cambodiaDay(iso);
  return groupBy === "day" ? day : day.slice(0, 7);
}

const inDateRange = (day: string, from: string, to: string) =>
  (!from || day >= from) && (!to || day <= to);

const roundTenth = (value: number) => Math.round(value * 10) / 10;

type ReportCourseInput = {
  code: string;
  title: string;
  category: CourseCategory;
  startsAt: string;
  status: AdminCourseStatus;
  capacity: number;
  deleted?: boolean;
};

/**
 * Computes Phase 1 report breakdowns from courses and registrations.
 * Registration and new-student counts respect `from`, `to` and `category`; offering fill rate
 * (`confirmedSeats / capacity`) always reflects total confirmed seats against capacity.
 */
export function buildAdminReport({
  courses,
  registrations,
  filters,
}: {
  courses: ReportCourseInput[];
  registrations: AdminRegistration[];
  filters: ReportFilters;
}): AdminReport {
  const filteredRegs = registrations.filter((r) => {
    const day = cambodiaDay(r.enrolledAt);
    return (
      inDateRange(day, filters.from, filters.to) &&
      (!filters.category || r.category === filters.category)
    );
  });

  // Earliest enrollment per student is when their STU- ID was issued (D5).
  const firstByStudent = new Map<string, AdminRegistration>();
  for (const r of registrations) {
    const prev = firstByStudent.get(r.studentId);
    if (!prev || Date.parse(r.enrolledAt) < Date.parse(prev.enrolledAt)) {
      firstByStudent.set(r.studentId, r);
    }
  }
  const newStudentsInRange = [...firstByStudent.values()].filter((r) => {
    const day = cambodiaDay(r.enrolledAt);
    return (
      inDateRange(day, filters.from, filters.to) &&
      (!filters.category || r.category === filters.category)
    );
  });

  // Group by period.
  const periodMap = new Map<string, AdminReportPeriodRow>();
  const ensurePeriod = (period: string) => {
    let row = periodMap.get(period);
    if (!row) {
      row = { period, registrations: 0, confirmed: 0, pending: 0, cancelled: 0, newStudents: 0 };
      periodMap.set(period, row);
    }
    return row;
  };

  for (const r of filteredRegs) {
    const row = ensurePeriod(periodKey(r.enrolledAt, filters.groupBy));
    row.registrations += 1;
    row[r.status] += 1;
  }
  for (const r of newStudentsInRange) {
    ensurePeriod(periodKey(r.enrolledAt, filters.groupBy)).newStudents += 1;
  }
  const byPeriod = [...periodMap.values()].sort((a, b) => a.period.localeCompare(b.period));

  // Group by category.
  const categories = filters.category ? [filters.category] : [...COURSE_CATEGORIES];
  const categoryMap = new Map<CourseCategory, AdminReportCategoryRow>(
    categories.map((category) => [
      category,
      { category, registrations: 0, confirmed: 0, pending: 0, cancelled: 0 },
    ]),
  );
  for (const r of filteredRegs) {
    const row = categoryMap.get(r.category);
    if (!row) continue;
    row.registrations += 1;
    row[r.status] += 1;
  }
  const byCategory = categories.map((c) => categoryMap.get(c)!);

  // Confirmed seats per offering across all dates, plus period counts per offering.
  const confirmedSeatsByCourse = new Map<string, number>();
  for (const r of registrations) {
    if (r.status === "confirmed") {
      confirmedSeatsByCourse.set(r.courseCode, (confirmedSeatsByCourse.get(r.courseCode) ?? 0) + 1);
    }
  }
  const periodCountsByCourse = new Map<
    string,
    { total: number; confirmed: number; pending: number; cancelled: number }
  >();
  for (const r of filteredRegs) {
    let counts = periodCountsByCourse.get(r.courseCode);
    if (!counts) {
      counts = { total: 0, confirmed: 0, pending: 0, cancelled: 0 };
      periodCountsByCourse.set(r.courseCode, counts);
    }
    counts.total += 1;
    counts[r.status] += 1;
  }

  const byCourse: AdminReportCourseRow[] = courses
    .filter((c) => !c.deleted && (!filters.category || c.category === filters.category))
    .filter((c) => c.status !== "draft" || (periodCountsByCourse.get(c.code)?.total ?? 0) > 0)
    .map((c) => {
      const confirmedSeats = confirmedSeatsByCourse.get(c.code) ?? 0;
      const counts = periodCountsByCourse.get(c.code) ?? {
        total: 0,
        confirmed: 0,
        pending: 0,
        cancelled: 0,
      };
      const fillRate = c.capacity > 0 ? roundTenth((confirmedSeats / c.capacity) * 100) : 0;
      return {
        courseCode: c.code,
        courseTitle: c.title,
        category: c.category,
        startsAt: c.startsAt,
        courseStatus: c.status,
        capacity: c.capacity,
        confirmedSeats,
        periodTotal: counts.total,
        periodConfirmed: counts.confirmed,
        periodPending: counts.pending,
        periodCancelled: counts.cancelled,
        fillRate,
      };
    })
    .sort(
      (a, b) =>
        b.periodTotal - a.periodTotal ||
        b.fillRate - a.fillRate ||
        Date.parse(b.startsAt) - Date.parse(a.startsAt),
    );

  const totalCapacity = byCourse.reduce((sum, c) => sum + (c.capacity > 0 ? c.capacity : 0), 0);
  const totalSeatsTaken = byCourse.reduce(
    (sum, c) => sum + (c.capacity > 0 ? c.confirmedSeats : 0),
    0,
  );

  let confirmedRegistrations = 0;
  let pendingRegistrations = 0;
  let cancelledRegistrations = 0;
  for (const r of filteredRegs) {
    if (r.status === "confirmed") confirmedRegistrations += 1;
    else if (r.status === "pending") pendingRegistrations += 1;
    else cancelledRegistrations += 1;
  }

  return {
    summary: {
      totalRegistrations: filteredRegs.length,
      confirmedRegistrations,
      pendingRegistrations,
      cancelledRegistrations,
      newStudents: newStudentsInRange.length,
      averageFillRate:
        totalCapacity > 0 ? roundTenth((totalSeatsTaken / totalCapacity) * 100) : null,
    },
    byPeriod,
    byCategory,
    byCourse,
  };
}
