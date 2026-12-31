import { noContent } from "@/features/catalog/content";
import { courses, type Course } from "@/features/catalog/data";
import { getDetail } from "@/features/catalog/detail";
import type { AdminCourse } from "@/lib/api/client";

import { seedAdminRegistrations } from "./admin-registrations";

// T5.4 mock admin courses. Seeded from the fake catalog courses (all published) plus one
// draft and one archived course so the role and status states can be tried in mock mode.
const fromCatalog = (course: Course, index: number): AdminCourse => {
  const mine = seedAdminRegistrations.filter((r) => r.courseCode === course.code);
  // A full course also seats its pending rows, so held seats never exceed the capacity.
  const taken = mine.filter((r) =>
    course.seatsLeft === 0 ? r.status !== "cancelled" : r.status === "confirmed",
  ).length;
  const createdAt = `${course.createdAt}T09:00:00+07:00`;
  return {
    id: `crs-2026-${String(index + 1).padStart(5, "0")}`,
    code: course.code,
    title: course.title,
    category: course.category,
    level: course.level,
    part: course.part ?? null,
    mode: course.mode,
    durationKind: course.durationKind,
    durationLabel: course.durationLabel,
    startsAt: course.startsAt,
    endsAt: course.endsAt,
    deadline: course.deadline,
    capacity: course.seatsLeft === null ? 100 : course.seatsLeft + taken,
    trainerId: course.trainerId,
    venue: course.venue,
    fee: course.fee,
    language: course.language,
    audience: [...course.audience],
    certificate: course.certificate,
    summary: course.summary,
    ...noContent,
    ...getDetail(course.code),
    status: "published",
    createdAt,
    updatedAt: createdAt,
  };
};

const extraCourses: AdminCourse[] = [
  {
    id: "crs-2026-00020",
    code: "TAX2704-101",
    title: "Tax Essentials for Freelancers",
    category: "TAX",
    level: "preliminary",
    part: 1,
    mode: "in_person",
    durationKind: "short",
    durationLabel: "1 day",
    startsAt: "2027-03-12T08:30:00+07:00",
    endsAt: "2027-03-12T16:00:00+07:00",
    deadline: "2027-03-09T17:00:00+07:00",
    capacity: 20,
    trainerId: null,
    venue: "Ann & Associates Academy",
    fee: 30,
    language: "km",
    audience: ["sme", "startup"],
    certificate: true,
    summary: "Understand receipts, withholding and annual filings when you work for yourself.",
    ...noContent,
    status: "draft",
    createdAt: "2026-12-15T10:00:00+07:00",
    updatedAt: "2026-12-15T10:00:00+07:00",
  },
  {
    id: "crs-2026-00021",
    code: "HR2601-101",
    title: "Workplace Communication Essentials",
    category: "HR",
    level: "preliminary",
    part: 1,
    mode: "hybrid",
    durationKind: "short",
    durationLabel: "2 sessions",
    startsAt: "2026-12-05T08:30:00+07:00",
    endsAt: "2026-12-06T11:30:00+07:00",
    deadline: "2026-12-02T17:00:00+07:00",
    capacity: 16,
    trainerId: "TRN-2026-00003",
    venue: "Academy + Zoom",
    fee: 35,
    language: "en",
    audience: ["sme"],
    certificate: true,
    summary: "Practical listening, feedback and meeting habits for teams.",
    ...noContent,
    status: "archived",
    createdAt: "2026-11-01T09:00:00+07:00",
    updatedAt: "2026-12-08T09:00:00+07:00",
  },
  // A second run of AI2701-201, so a student can be moved between batches.
  {
    ...fromCatalog(
      courses.find((c) => c.code === "AI2701-201")!,
      0,
    ),
    id: "crs-2026-00022",
    code: "AI2703-201",
    startsAt: "2027-03-10T17:30:00+07:00",
    endsAt: "2027-03-24T20:00:00+07:00",
    deadline: "2027-03-07T17:00:00+07:00",
    capacity: 20,
    createdAt: "2026-10-15T09:00:00+07:00",
    updatedAt: "2026-10-15T09:00:00+07:00",
  },
];

/** Soft-deleted courses stay in the mock store so their codes remain reserved (D1). */
export type StoredAdminCourse = AdminCourse & { deleted?: boolean };

export const seedAdminCourses: StoredAdminCourse[] = [...courses.map(fromCatalog), ...extraCourses];
