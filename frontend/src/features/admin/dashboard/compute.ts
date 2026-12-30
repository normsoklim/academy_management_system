import type { CourseCategory } from "@/features/admin/courses/code";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import type {
  AdminCourseMode,
  AdminCourseStatus,
  AdminRegistration,
  EnrollmentStatus,
} from "@/lib/api/client";

export const DASHBOARD_LATEST_LIMIT = 5;
export const DASHBOARD_CLOSING_LIMIT = 5;

export type AdminDashboardCounts = {
  registrations: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  newStudents: number;
};

export type AdminDashboardRegistration = {
  reference: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  courseCode: string;
  courseTitle: string;
  category: CourseCategory;
  studentId: string;
  name: string;
  email: string;
};

export type AdminDashboardClosingOffering = {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  mode: AdminCourseMode;
  startsAt: string;
  deadline: string;
  capacity: number;
  confirmedSeats: number;
  fillRate: number;
};

export type AdminDashboard = {
  today: AdminDashboardCounts;
  thisMonth: AdminDashboardCounts;
  latestRegistrations: AdminDashboardRegistration[];
  closingSoon: AdminDashboardClosingOffering[];
};

type DashboardCourseInput = {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  mode: AdminCourseMode;
  startsAt: string;
  deadline: string;
  capacity: number;
  status: AdminCourseStatus;
  deleted?: boolean;
};

const emptyCounts = (): AdminDashboardCounts => ({
  registrations: 0,
  confirmed: 0,
  pending: 0,
  cancelled: 0,
  newStudents: 0,
});

const roundTenth = (value: number) => Math.round(value * 10) / 10;

/**
 * T5.11 dashboard: registration and new-student counts for today and this month (Cambodia
 * time), the newest registrations, and published offerings whose deadline has not passed.
 */
export function buildAdminDashboard({
  courses = [],
  registrations = [],
  now,
}: {
  courses?: DashboardCourseInput[];
  registrations?: AdminRegistration[];
  now: string;
}): AdminDashboard {
  const todayDay = cambodiaDay(now);
  const monthKey = todayDay.slice(0, 7);

  const today = emptyCounts();
  const thisMonth = emptyCounts();
  for (const r of registrations) {
    const day = cambodiaDay(r.enrolledAt);
    const inToday = day === todayDay;
    const inMonth = day.slice(0, 7) === monthKey;
    if (!inToday && !inMonth) continue;
    const targets = inToday ? [today, thisMonth] : [thisMonth];
    for (const counts of targets) {
      counts.registrations += 1;
      counts[r.status] += 1;
    }
  }

  // A student's STU- ID is issued at their first enrollment (D5).
  const firstByStudent = new Map<string, AdminRegistration>();
  for (const r of registrations) {
    const prev = firstByStudent.get(r.studentId);
    if (!prev || Date.parse(r.enrolledAt) < Date.parse(prev.enrolledAt)) {
      firstByStudent.set(r.studentId, r);
    }
  }
  for (const r of firstByStudent.values()) {
    const day = cambodiaDay(r.enrolledAt);
    if (day === todayDay) today.newStudents += 1;
    if (day.slice(0, 7) === monthKey) thisMonth.newStudents += 1;
  }

  const latestRegistrations: AdminDashboardRegistration[] = [...registrations]
    .sort((a, b) => Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt))
    .slice(0, DASHBOARD_LATEST_LIMIT)
    .map((r) => ({
      reference: r.reference,
      status: r.status,
      enrolledAt: r.enrolledAt,
      courseCode: r.courseCode,
      courseTitle: r.courseTitle,
      category: r.category,
      studentId: r.studentId,
      name: r.name,
      email: r.email,
    }));

  const confirmedSeatsByCourse = new Map<string, number>();
  for (const r of registrations) {
    if (r.status === "confirmed") {
      confirmedSeatsByCourse.set(r.courseCode, (confirmedSeatsByCourse.get(r.courseCode) ?? 0) + 1);
    }
  }
  const nowMs = Date.parse(now);
  const closingSoon: AdminDashboardClosingOffering[] = courses
    .filter(
      (c) =>
        !c.deleted &&
        c.status === "published" &&
        Number.isFinite(Date.parse(c.deadline)) &&
        Date.parse(c.deadline) >= nowMs,
    )
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline) || a.code.localeCompare(b.code))
    .slice(0, DASHBOARD_CLOSING_LIMIT)
    .map((c) => {
      const confirmedSeats = confirmedSeatsByCourse.get(c.code) ?? 0;
      return {
        id: c.id,
        code: c.code,
        title: c.title,
        category: c.category,
        mode: c.mode,
        startsAt: c.startsAt,
        deadline: c.deadline,
        capacity: c.capacity,
        confirmedSeats,
        fillRate: c.capacity > 0 ? roundTenth((confirmedSeats / c.capacity) * 100) : 0,
      };
    });

  return { today, thisMonth, latestRegistrations, closingSoon };
}
