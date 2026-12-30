import { courses } from "@/features/catalog/data";
import type { AdminRegistration, EnrollmentStatus } from "@/lib/api/client";

// T5.6 mock registrations. Fake students only; student@example.com's four rows match the
// /api/v1/me/enrollments mock so the account and admin views agree.
const students = [
  [
    "STU-2026-00003",
    "SOK Malis",
    "student@example.com",
    "012-000-042",
    "Example Co., Ltd",
    "Operations Manager",
  ],
  [
    "STU-2026-00004",
    "CHAN Sopheak",
    "sopheak.chan@example.com",
    "012-000-107",
    "Sample Trading",
    "Accountant",
  ],
  [
    "STU-2026-00006",
    "PICH Rotha",
    "rotha.pich@example.com",
    "012-000-111",
    "Demo Logistics",
    "HR Officer",
  ],
  ["STU-2026-00002", "MAO Sreypov", "sreypov.mao@example.com", "012-000-115", "", "Founder"],
  [
    "STU-2026-00005",
    "TEP Vuthy",
    "vuthy.tep@example.com",
    "012-000-123",
    "Test Bank Plc",
    "Credit Analyst",
  ],
  [
    "STU-2026-00001",
    "OUK Chanthou",
    "chanthou.ouk@example.com",
    "012-000-131",
    "Example Clinic",
    "",
  ],
] as const;

// [reference number, course code, status, enrolledAt, student index]
const rows: [number, string, EnrollmentStatus, string, number][] = [
  [11, "AI2602-101", "confirmed", "2026-12-17T10:30:00+07:00", 0],
  [10, "HR2701-101", "pending", "2026-12-16T14:15:00+07:00", 0],
  [6, "LAW2701-101", "confirmed", "2026-12-10T09:00:00+07:00", 0],
  [3, "TAX2701-101", "cancelled", "2026-12-02T11:20:00+07:00", 0],
  [14, "AI2602-101", "pending", "2026-12-18T08:05:00+07:00", 1],
  [13, "AI2601-101", "confirmed", "2026-12-17T21:40:00+07:00", 2],
  [12, "LAW2702-301", "pending", "2026-12-17T16:10:00+07:00", 3],
  [9, "TAX2702-201", "confirmed", "2026-12-15T09:45:00+07:00", 4],
  [8, "AI2702-101", "confirmed", "2026-12-14T19:20:00+07:00", 5],
  [7, "HR2701-101", "cancelled", "2026-12-12T13:00:00+07:00", 2],
  [5, "AI2701-201", "pending", "2026-12-09T10:10:00+07:00", 4],
  [4, "LAW2703-101", "confirmed", "2026-12-05T15:30:00+07:00", 1],
  [2, "TAX2703-101", "confirmed", "2026-11-28T08:50:00+07:00", 3],
  [1, "AI2601-101", "cancelled", "2026-11-20T17:05:00+07:00", 5],
  // The trainer portal rosters, and enough people to fill the two full courses.
  [15, "AI2601-101", "confirmed", "2026-12-18T09:00:00+07:00", 4],
  [16, "AI2602-101", "confirmed", "2026-12-18T09:10:00+07:00", 3],
  [17, "AI2602-101", "confirmed", "2026-12-18T09:20:00+07:00", 5],
  [18, "AI2602-101", "confirmed", "2026-12-18T09:30:00+07:00", 4],
  [19, "AI2701-201", "confirmed", "2026-12-18T09:40:00+07:00", 3],
  [20, "LAW2702-301", "confirmed", "2026-12-18T09:50:00+07:00", 1],
  [21, "LAW2702-301", "confirmed", "2026-12-18T10:00:00+07:00", 2],
  [22, "BUS2702-101", "confirmed", "2026-12-18T10:10:00+07:00", 1],
  [23, "BUS2702-101", "confirmed", "2026-12-18T10:20:00+07:00", 2],
];

export const seedAdminRegistrations: AdminRegistration[] = rows.map(
  ([number, courseCode, status, enrolledAt, index]) => {
    const course = courses.find((c) => c.code === courseCode)!;
    const [studentId, name, email, phone, organization, position] = students[index];
    return {
      reference: `ENR-2026-${String(number).padStart(6, "0")}`,
      status,
      enrolledAt,
      updatedAt: enrolledAt,
      courseCode,
      courseTitle: course.title,
      category: course.category,
      startsAt: course.startsAt,
      studentId,
      name,
      email,
      phone,
      organization,
      position,
    };
  },
);
