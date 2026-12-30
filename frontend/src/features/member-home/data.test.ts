import { describe, expect, it } from "vitest";

import { courses } from "@/features/catalog/data";
import type { StudentEnrollment } from "@/lib/api/client";

import { givenName, pickCourses, splitEnrollments } from "./data";

const now = Date.parse("2026-12-25T12:00:00+07:00");

const enrollment = (reference: string, patch: Partial<StudentEnrollment>) =>
  ({
    reference,
    status: "confirmed",
    startsAt: "2027-01-16T08:30:00+07:00",
    endsAt: "2027-01-16T16:00:00+07:00",
    ...patch,
  }) as StudentEnrollment;

describe("givenName", () => {
  it("leaves out the family name, and keeps a single name", () => {
    expect(givenName("SOK Malis")).toBe("Malis");
    expect(givenName(" Malis ")).toBe("Malis");
  });
});

describe("splitEnrollments", () => {
  it("keeps what is ahead, soonest first, and counts finished courses", () => {
    const past = { startsAt: "2026-12-01T08:30:00+07:00", endsAt: "2026-12-02T16:00:00+07:00" };
    const { upcoming, completed } = splitEnrollments(
      [
        enrollment("later", {}),
        enrollment("running", { startsAt: past.startsAt, status: "pending" }),
        enrollment("cancelled", { status: "cancelled" }),
        enrollment("batch-cancelled", { batchStatus: "cancelled" }),
        enrollment("done", { ...past, batchStatus: "completed" }),
        enrollment("done-no-batch", past),
        enrollment("past-not-closed", { ...past, batchStatus: "open" }),
        enrollment("never-confirmed", { ...past, status: "pending" }),
      ],
      now,
    );
    expect(upcoming.map((e) => e.reference)).toEqual(["running", "later"]);
    expect(completed).toBe(2);
  });
});

describe("pickCourses", () => {
  const base = courses.find((c) => c.code === "AI2701-201")!;
  const course = (code: string, patch = {}) => ({
    ...base,
    code,
    status: "open" as const,
    ...patch,
  });
  const price = (code: string, memberPriceCents: number | null = 900) => ({
    [code]: { code, priceCents: 1000, memberPriceCents, yourPriceCents: 900, promotion: null },
  });

  it("offers only open courses with a member price that the member is not in", () => {
    const list = [
      course("late", { startsAt: "2027-03-01T08:00:00+07:00" }),
      course("soon"),
      course("closed", { status: "closed" }),
      course("past", { deadline: "2026-12-24T17:00:00+07:00" }),
      course("mine"),
      course("full-price"),
      course("unknown-price"),
    ];
    const updates = {
      ...price("late"),
      ...price("soon"),
      ...price("closed"),
      ...price("past"),
      ...price("mine"),
      ...price("full-price", null),
    };
    const codes = (featured?: string) =>
      pickCourses(list, updates, ["mine"], featured, now).map((c) => c.code);
    expect(codes()).toEqual(["soon", "late"]);
    expect(codes("late")).toEqual(["late", "soon"]);
    expect(codes("closed")).toEqual(["soon", "late"]);
  });
});
