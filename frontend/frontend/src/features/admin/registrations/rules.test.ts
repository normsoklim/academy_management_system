import { describe, expect, it } from "vitest";

import {
  cambodiaDay,
  canSetRegistrationStatus,
  matchesRegistrationFilters,
  parseRegistrationFilters,
  registrationStats,
} from "./rules";

const registration = {
  courseCode: "AI2602-101",
  status: "pending" as const,
  // 18:30 UTC on 16 Dec is already 17 Dec in Phnom Penh.
  enrolledAt: "2026-12-16T18:30:00Z",
};
const none = { course: "", status: "", from: "", to: "" } as const;

describe("parseRegistrationFilters", () => {
  it("keeps valid values and drops unknown ones", () => {
    expect(
      parseRegistrationFilters(
        new URLSearchParams("course=AI2602-101&status=confirmed&from=2026-12-01&to=bad"),
      ),
    ).toEqual({ course: "AI2602-101", status: "confirmed", from: "2026-12-01", to: "" });
    expect(parseRegistrationFilters(new URLSearchParams("status=paid"))).toEqual(none);
  });
});

describe("matchesRegistrationFilters", () => {
  it("uses the Cambodia calendar day for the date range", () => {
    expect(cambodiaDay(registration.enrolledAt)).toBe("2026-12-17");
    expect(matchesRegistrationFilters(registration, { ...none, from: "2026-12-17" })).toBe(true);
    expect(matchesRegistrationFilters(registration, { ...none, to: "2026-12-16" })).toBe(false);
  });

  it("filters by course and status", () => {
    expect(matchesRegistrationFilters(registration, none)).toBe(true);
    expect(matchesRegistrationFilters(registration, { ...none, course: "HR2701-101" })).toBe(false);
    expect(matchesRegistrationFilters(registration, { ...none, status: "pending" })).toBe(true);
    expect(matchesRegistrationFilters(registration, { ...none, status: "cancelled" })).toBe(false);
  });
});

describe("canSetRegistrationStatus", () => {
  it("allows confirm and cancel changes only", () => {
    expect(canSetRegistrationStatus("pending", "confirmed")).toBe(true);
    expect(canSetRegistrationStatus("confirmed", "cancelled")).toBe(true);
    expect(canSetRegistrationStatus("cancelled", "confirmed")).toBe(true);
    expect(canSetRegistrationStatus("confirmed", "confirmed")).toBe(false);
    expect(canSetRegistrationStatus("confirmed", "pending")).toBe(false);
  });
});

describe("registrationStats", () => {
  it("counts the last seven days, each status and the courses with confirmed seats", () => {
    const row = (
      status: "pending" | "confirmed" | "cancelled",
      enrolledAt: string,
      courseCode = "A",
    ) => ({
      status,
      enrolledAt,
      courseCode,
    });
    expect(
      registrationStats(
        [
          row("pending", "2026-12-20T00:00:00Z"),
          row("confirmed", "2026-12-16T00:00:00Z"),
          row("confirmed", "2026-12-14T00:00:00Z"),
          row("confirmed", "2026-12-01T00:00:00Z", "B"),
          row("cancelled", "2026-12-01T00:00:00Z", "C"),
        ],
        Date.parse("2026-12-22T00:00:00Z"),
      ),
    ).toEqual({ newThisWeek: 2, pending: 1, confirmed: 3, cancelled: 1, seatCourses: 2 });
  });
});
