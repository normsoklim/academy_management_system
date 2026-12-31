import { describe, expect, it } from "vitest";

import type { AdminRegistration } from "@/lib/api/client";

import {
  buildAdminReport,
  parseReportFilters,
  periodKey,
  reportPresets,
  reportViews,
} from "./compute";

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

const courses = [
  {
    code: "AI2601-101",
    title: "AI Basics",
    category: "AI" as const,
    startsAt: "2027-01-10T08:30:00+07:00",
    status: "published" as const,
    capacity: 20,
  },
  {
    code: "TAX2701-101",
    title: "Tax Essentials",
    category: "TAX" as const,
    startsAt: "2027-02-10T08:30:00+07:00",
    status: "published" as const,
    capacity: 10,
  },
  {
    code: "HR2701-101",
    title: "HR Draft",
    category: "HR" as const,
    startsAt: "2027-03-10T08:30:00+07:00",
    status: "draft" as const,
    capacity: 15,
  },
  {
    code: "IT2601-101",
    title: "Deleted Course",
    category: "IT" as const,
    startsAt: "2026-12-01T08:30:00+07:00",
    status: "published" as const,
    capacity: 25,
    deleted: true,
  },
];

describe("parseReportFilters", () => {
  it("parses valid params and ignores malformed ones", () => {
    expect(
      parseReportFilters(
        new URLSearchParams("from=2026-12-01&to=2026-12-31&category=AI&groupBy=day"),
      ),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      category: "AI",
      groupBy: "day",
    });

    expect(
      parseReportFilters(new URLSearchParams("from=bad&to=2026&category=NOPE&groupBy=year")),
    ).toEqual({
      from: "",
      to: "",
      category: "",
      groupBy: "month",
    });
  });
});

describe("periodKey", () => {
  it("buckets timestamps using Cambodia calendar time", () => {
    // 2026-11-30T18:00:00Z is 2026-12-01T01:00:00+07:00 in Phnom Penh.
    expect(periodKey("2026-11-30T18:00:00Z", "month")).toBe("2026-12");
    expect(periodKey("2026-11-30T18:00:00Z", "day")).toBe("2026-12-01");
  });
});

describe("buildAdminReport", () => {
  const registrations: AdminRegistration[] = [
    reg({
      reference: "ENR-2026-000001",
      studentId: "STU-2026-00001",
      courseCode: "AI2601-101",
      category: "AI",
      status: "confirmed",
      enrolledAt: "2026-11-25T10:00:00+07:00",
    }),
    // Same student's second enrollment in December should NOT count as a second new student.
    reg({
      reference: "ENR-2026-000002",
      studentId: "STU-2026-00001",
      courseCode: "TAX2701-101",
      courseTitle: "Tax Essentials",
      category: "TAX",
      status: "confirmed",
      enrolledAt: "2026-12-05T10:00:00+07:00",
    }),
    reg({
      reference: "ENR-2026-000003",
      studentId: "STU-2026-00002",
      courseCode: "AI2601-101",
      category: "AI",
      status: "pending",
      enrolledAt: "2026-12-12T10:00:00+07:00",
    }),
    reg({
      reference: "ENR-2026-000004",
      studentId: "STU-2026-00003",
      courseCode: "AI2601-101",
      category: "AI",
      status: "cancelled",
      enrolledAt: "2026-12-14T10:00:00+07:00",
    }),
  ];

  it("computes summary, period, category and offering fill rate", () => {
    const report = buildAdminReport({
      courses,
      registrations,
      filters: { from: "", to: "", category: "", groupBy: "month" },
    });

    expect(report.summary).toEqual({
      totalRegistrations: 4,
      confirmedRegistrations: 2,
      pendingRegistrations: 1,
      cancelledRegistrations: 1,
      newStudents: 3,
      averageFillRate: 6.7, // (1 + 1) / (20 + 10) = 6.666...%
    });

    expect(report.byPeriod).toEqual([
      {
        period: "2026-11",
        registrations: 1,
        confirmed: 1,
        pending: 0,
        cancelled: 0,
        newStudents: 1,
      },
      {
        period: "2026-12",
        registrations: 3,
        confirmed: 1,
        pending: 1,
        cancelled: 1,
        newStudents: 2,
      },
    ]);

    expect(report.byCategory.find((c) => c.category === "AI")).toEqual({
      category: "AI",
      registrations: 3,
      confirmed: 1,
      pending: 1,
      cancelled: 1,
    });

    // Draft and deleted courses with no registrations are excluded.
    expect(report.byCourse.map((c) => c.courseCode)).toEqual(["AI2601-101", "TAX2701-101"]);
    expect(report.byCourse[0]).toMatchObject({
      courseCode: "AI2601-101",
      capacity: 20,
      confirmedSeats: 1,
      periodTotal: 3,
      fillRate: 5,
    });
    expect(report.byCourse[1]).toMatchObject({
      courseCode: "TAX2701-101",
      capacity: 10,
      confirmedSeats: 1,
      periodTotal: 1,
      fillRate: 10,
    });
  });

  it("respects date range and category filters while keeping total confirmed fill rate", () => {
    const report = buildAdminReport({
      courses,
      registrations,
      filters: { from: "2026-12-01", to: "2026-12-31", category: "AI", groupBy: "day" },
    });

    expect(report.summary).toEqual({
      totalRegistrations: 2,
      confirmedRegistrations: 0,
      pendingRegistrations: 1,
      cancelledRegistrations: 1,
      newStudents: 2,
      averageFillRate: 5,
    });

    expect(report.byPeriod).toEqual([
      {
        period: "2026-12-12",
        registrations: 1,
        confirmed: 0,
        pending: 1,
        cancelled: 0,
        newStudents: 1,
      },
      {
        period: "2026-12-14",
        registrations: 1,
        confirmed: 0,
        pending: 0,
        cancelled: 1,
        newStudents: 1,
      },
    ]);

    expect(report.byCourse[0]).toMatchObject({
      courseCode: "AI2601-101",
      confirmedSeats: 1, // November confirmation still counts toward offering seats
      periodTotal: 2,
      fillRate: 5,
    });
  });
});

describe("reportPresets", () => {
  it("starts ranges on Cambodia-time month boundaries, across a year change", () => {
    // 31 Dec 18:00 UTC is already 1 January in Phnom Penh.
    expect(reportPresets(new Date("2026-12-31T18:00:00Z"))).toEqual([
      { key: "thisMonth", from: "2027-01-01" },
      { key: "last3Months", from: "2026-11-01" },
      { key: "thisYear", from: "2027-01-01" },
    ]);
  });
});

describe("reportViews", () => {
  const off = {
    trainerPortal: false,
    payments: false,
    membership: false,
    promotions: false,
    certificates: false,
    system: false,
    lms: false,
    kpi: false,
    policies: false,
  };
  const on = { ...off, trainerPortal: true, certificates: true, membership: true };

  it("offers only registrations with the flags off", () => {
    expect(reportViews(off, "admin")).toEqual(["registrations"]);
  });

  it("keeps memberships to the administrator", () => {
    expect(reportViews(on, "admin")).toEqual([
      "registrations",
      "attendance",
      "certificates",
      "memberships",
    ]);
    expect(reportViews(on, "coordinator")).toEqual(["registrations", "attendance", "certificates"]);
  });

  it("adds learning activity with the LMS flag, for academy.manage", () => {
    expect(reportViews({ ...off, lms: true }, "coordinator")).toEqual([
      "registrations",
      "learning",
    ]);
    expect(reportViews({ ...off, lms: true }, "finance")).toEqual(["registrations"]);
  });
});
