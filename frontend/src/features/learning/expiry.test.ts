import { describe, expect, it } from "vitest";

import type { LearningCourse, LearningPass } from "./api";
import { courseEndsInDays, endsInDays } from "./expiry";

// 10:00 in Phnom Penh on 10 March.
const now = new Date("2027-03-10T03:00:00Z");
const noon = (day: number) => `2027-03-${day}T05:00:00Z`;

const course = (...access: LearningCourse["access"]) => ({ access, locked: null });
const bought = (expiresAt: string | null) => ({ source: "purchase" as const, expiresAt });
const byPass = { source: "pass" as const, expiresAt: null };
const pass = (
  status: LearningPass["status"],
  currentPeriodEnd: string,
  graceUntil: string | null = null,
): LearningPass => ({
  status,
  currentPeriodEnd,
  graceUntil,
  courseCount: 1,
  renewalPriceCents: null,
});

describe("endsInDays", () => {
  it("counts from today to 7 days", () => {
    expect(endsInDays(noon(10), now)).toBe(0);
    expect(endsInDays(noon(11), now)).toBe(1);
    expect(endsInDays(noon(17), now)).toBe(7);
    expect(endsInDays(noon(18), now)).toBeNull();
  });

  it("gives nothing for a past end", () => {
    expect(endsInDays(noon(9), now)).toBeNull();
    expect(endsInDays("2027-03-10T02:59:00Z", now)).toBeNull();
  });

  it("turns the day at midnight in Phnom Penh", () => {
    // 23:59 on 10 March there.
    const late = new Date("2027-03-10T16:59:00Z");
    expect(endsInDays("2027-03-10T16:59:30Z", late)).toBe(0);
    expect(endsInDays("2027-03-10T17:01:00Z", late)).toBe(1);
  });
});

describe("courseEndsInDays", () => {
  it("goes by the latest of two ways in", () => {
    expect(courseEndsInDays(course(bought(noon(11)), bought(noon(30))), null, now)).toBeNull();
    expect(courseEndsInDays(course(bought(noon(11)), bought(noon(13))), null, now)).toBe(3);
    const month = pass("active", noon(30));
    expect(courseEndsInDays(course(bought(noon(11)), byPass), month, now)).toBeNull();
  });

  it("gives nothing when one way in has no end, or the course is locked", () => {
    expect(courseEndsInDays(course(bought(noon(11)), bought(null)), null, now)).toBeNull();
    const grant = { source: "grant" as const, expiresAt: null };
    expect(courseEndsInDays(course(grant), null, now)).toBeNull();
    expect(courseEndsInDays({ ...course(), locked: "expired" }, null, now)).toBeNull();
  });

  it.each([
    ["active", pass("active", noon(12)), 2],
    ["grace", pass("grace", noon(9), noon(12)), 2],
    ["cancelled", pass("cancelled", noon(14)), 4],
  ])("takes the end of an %s pass", (_, held, days) => {
    expect(courseEndsInDays(course(byPass), held, now)).toBe(days);
  });
});
