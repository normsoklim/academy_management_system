import { describe, expect, it } from "vitest";

import type { AdminCourseStatus, AdminRegistration } from "@/lib/api/client";

import { buildAdminDashboard } from "./compute";

const reg = (overrides: Partial<AdminRegistration>): AdminRegistration => ({
  reference: "ENR-2026-000001",
  status: "confirmed",
  enrolledAt: "2026-12-10T09:00:00+07:00",
  updatedAt: "2026-12-10T09:00:00+07:00",
  courseCode: "AI2601-101",
  courseTitle: "AI Basics",
  category: "AI",
  startsAt: "2027-01-10T08:30:00+07:00",
  studentId: "STU-2026-00001",
  name: "Student One",
  email: "one@example.com",
  phone: "012-000-001",
  organization: "",
  position: "",
  ...overrides,
});

const course = (
  overrides: Partial<{
    id: string;
    code: string;
    title: string;
    category: "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";
    mode: "in_person" | "hybrid" | "online_live";
    startsAt: string;
    deadline: string;
    capacity: number;
    status: AdminCourseStatus;
    deleted?: boolean;
  }> = {},
) => ({
  id: "crs-2026-00001",
  code: "AI2601-101",
  title: "AI Basics",
  category: "AI" as const,
  mode: "in_person" as const,
  startsAt: "2027-01-10T08:30:00+07:00",
  deadline: "2027-01-07T17:00:00+07:00",
  capacity: 20,
  status: "published" as const,
  ...overrides,
});

const now = "2026-12-21T10:00:00+07:00";

describe("buildAdminDashboard", () => {
  it("counts today and this month in Cambodia time with status breakdowns", () => {
    const dashboard = buildAdminDashboard({
      courses: [],
      registrations: [
        // 20 Dec 17:30 UTC = 21 Dec 00:30 in Cambodia: today.
        reg({
          reference: "ENR-2026-000001",
          status: "confirmed",
          enrolledAt: "2026-12-20T17:30:00Z",
          studentId: "STU-2026-00001",
        }),
        reg({
          reference: "ENR-2026-000002",
          status: "pending",
          enrolledAt: "2026-12-21T08:00:00+07:00",
          studentId: "STU-2026-00002",
        }),
        reg({
          reference: "ENR-2026-000003",
          status: "cancelled",
          enrolledAt: "2026-12-02T09:00:00+07:00",
          studentId: "STU-2026-00003",
        }),
        reg({
          reference: "ENR-2026-000004",
          status: "confirmed",
          enrolledAt: "2026-11-28T08:50:00+07:00",
          studentId: "STU-2026-00004",
        }),
      ],
      now,
    });

    expect(dashboard.today).toEqual({
      registrations: 2,
      confirmed: 1,
      pending: 1,
      cancelled: 0,
      newStudents: 2,
    });
    expect(dashboard.thisMonth).toEqual({
      registrations: 3,
      confirmed: 1,
      pending: 1,
      cancelled: 1,
      newStudents: 3,
    });
  });

  it("only counts a student as new in the period of their first enrollment", () => {
    const dashboard = buildAdminDashboard({
      courses: [],
      registrations: [
        reg({
          reference: "ENR-2026-000001",
          enrolledAt: "2026-11-20T09:00:00+07:00",
          studentId: "STU-2026-00001",
        }),
        reg({
          reference: "ENR-2026-000002",
          enrolledAt: "2026-12-21T09:00:00+07:00",
          studentId: "STU-2026-00001",
        }),
        reg({
          reference: "ENR-2026-000003",
          enrolledAt: "2026-12-21T09:30:00+07:00",
          studentId: "STU-2026-00002",
        }),
      ],
      now,
    });

    expect(dashboard.today.newStudents).toBe(1);
    expect(dashboard.today.registrations).toBe(2);
    expect(dashboard.thisMonth.newStudents).toBe(1);
  });

  it("lists the five newest registrations first", () => {
    const registrations = Array.from({ length: 7 }, (_, i) =>
      reg({
        reference: `ENR-2026-00000${i + 1}`,
        enrolledAt: `2026-12-${String(10 + i).padStart(2, "0")}T09:00:00+07:00`,
        studentId: `STU-2026-0000${i + 1}`,
      }),
    );
    const dashboard = buildAdminDashboard({ courses: [], registrations, now });
    expect(dashboard.latestRegistrations.map((r) => r.reference)).toEqual([
      "ENR-2026-000007",
      "ENR-2026-000006",
      "ENR-2026-000005",
      "ENR-2026-000004",
      "ENR-2026-000003",
    ]);
    expect(dashboard.latestRegistrations[0]).toMatchObject({
      courseCode: "AI2601-101",
      studentId: "STU-2026-00007",
      name: "Student One",
    });
  });

  it("shows published offerings with a future deadline soonest first, with confirmed seats", () => {
    const dashboard = buildAdminDashboard({
      courses: [
        course({ id: "crs-1", code: "AI2602-101", deadline: "2027-01-20T17:00:00+07:00" }),
        course({ id: "crs-2", code: "LAW2701-101", deadline: "2027-01-06T17:00:00+07:00" }),
        course({ id: "crs-3", code: "TAX2701-101", deadline: "2026-12-20T17:00:00+07:00" }),
        course({
          id: "crs-4",
          code: "TAX2704-101",
          deadline: "2027-01-02T17:00:00+07:00",
          status: "draft",
        }),
        course({
          id: "crs-5",
          code: "HR2601-101",
          deadline: "2027-01-03T17:00:00+07:00",
          status: "archived",
        }),
        course({
          id: "crs-6",
          code: "IT2701-101",
          deadline: "2027-01-04T17:00:00+07:00",
          deleted: true,
        }),
        course({
          id: "crs-7",
          code: "HR2701-101",
          deadline: "2027-01-13T17:00:00+07:00",
          capacity: 16,
        }),
      ],
      registrations: [
        reg({
          reference: "ENR-2026-000001",
          courseCode: "HR2701-101",
          status: "confirmed",
          studentId: "STU-2026-00001",
        }),
        reg({
          reference: "ENR-2026-000002",
          courseCode: "HR2701-101",
          status: "pending",
          studentId: "STU-2026-00002",
        }),
        reg({
          reference: "ENR-2026-000003",
          courseCode: "LAW2701-101",
          status: "confirmed",
          studentId: "STU-2026-00003",
        }),
      ],
      now,
    });

    expect(dashboard.closingSoon.map((c) => c.code)).toEqual([
      "LAW2701-101",
      "HR2701-101",
      "AI2602-101",
    ]);
    expect(dashboard.closingSoon[1]).toMatchObject({
      confirmedSeats: 1,
      capacity: 16,
      fillRate: 6.3,
    });
    expect(dashboard.closingSoon[0]).toMatchObject({
      confirmedSeats: 1,
      capacity: 20,
      fillRate: 5,
    });
  });

  it("limits closing soon to five offerings and handles zero capacity", () => {
    const courses = Array.from({ length: 7 }, (_, i) =>
      course({
        id: `crs-${i + 1}`,
        code: `AI270${i + 1}-101`,
        deadline: `2027-01-0${i + 1}T17:00:00+07:00`,
        capacity: i === 0 ? 0 : 20,
      }),
    );
    const dashboard = buildAdminDashboard({ courses, registrations: [], now });
    expect(dashboard.closingSoon).toHaveLength(5);
    expect(dashboard.closingSoon[0].fillRate).toBe(0);
    expect(dashboard.closingSoon[0].deadline).toBe("2027-01-01T17:00:00+07:00");
  });
});
