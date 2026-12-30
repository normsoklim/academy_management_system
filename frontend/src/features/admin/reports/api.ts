import { apiFetch } from "@/lib/api/client";
import type { BatchStatus } from "@/lib/api/phase2";

import type { CourseCategory } from "../courses/code";
import type { ReportFilters } from "./compute";

// GET /api/reports/students/overview (P2.5-03 draft): sessions that ended in the period.
export type AttendanceReport = {
  summary: {
    sessions: number;
    attendanceRate: number | null;
    present: number;
    late: number;
    absent: number;
    excused: number;
    unmarked: number;
  };
  byBatch: {
    batchId: string;
    courseCode: string;
    courseTitle: string;
    category: CourseCategory;
    status: BatchStatus;
    sessions: number;
    participants: number;
    attendanceRate: number | null;
    unmarked: number;
  }[];
};

export function getAttendanceReport({
  from,
  to,
  category,
}: Pick<ReportFilters, "from" | "to" | "category">) {
  const query = new URLSearchParams(
    Object.entries({ from, to, category }).filter(([, value]) => value),
  );
  return apiFetch<AttendanceReport>(`/reports/students/overview?${query}`);
}

type LearningCounts = {
  activeLearners: number;
  lessonsFinished: number;
  quizTries: number;
  coursesFinished: number;
};

// GET /api/reports/learning (D59 draft).
export type LearningReport = {
  summary: LearningCounts & { quizPassPercent: number | null };
  byPeriod: (LearningCounts & { period: string })[];
  byCourse: (LearningCounts & {
    code: string;
    title: string;
    category: CourseCategory;
    quizPassPercent: number | null;
  })[];
};

export function getLearningReport(filters: ReportFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return apiFetch<LearningReport>(`/reports/learning?${query}`);
}
