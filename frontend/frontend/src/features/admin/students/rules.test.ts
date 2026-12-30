import { describe, expect, it } from "vitest";

import { seedAdminRegistrations } from "@/mocks/admin-registrations";

import { studentEnrollments, studentsFromRegistrations } from "./rules";

describe("studentsFromRegistrations", () => {
  const students = studentsFromRegistrations(seedAdminRegistrations);

  it("lists each student once, newest first", () => {
    expect(students).toHaveLength(6);
    expect(new Set(students.map((s) => s.studentId)).size).toBe(6);
    const created = students.map((s) => Date.parse(s.createdAt));
    expect(created).toEqual(created.toSorted((a, b) => b - a));
  });

  it("seeds STU- IDs in sequence, in the order the students first enrolled", () => {
    const issued = students.toSorted((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    expect(issued.map((s) => s.studentId)).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => `STU-2026-${String(n).padStart(5, "0")}`),
    );
  });

  it("seeds ENR- references in sequence, in the order people enrolled", () => {
    const issued = seedAdminRegistrations.toSorted(
      (a, b) => Date.parse(a.enrolledAt) - Date.parse(b.enrolledAt),
    );
    expect(issued.map((r) => r.reference)).toEqual(
      issued.map((_, i) => `ENR-2026-${String(i + 1).padStart(6, "0")}`),
    );
  });

  it("counts every enrollment and keeps first and last dates", () => {
    const malis = students.find((s) => s.studentId === "STU-2026-00003")!;
    expect(malis).toMatchObject({
      email: "student@example.com",
      enrollmentCount: 4,
      createdAt: "2026-12-02T11:20:00+07:00",
      lastEnrolledAt: "2026-12-17T10:30:00+07:00",
    });
  });

  it("takes contact details from the latest enrollment", () => {
    const [older, newer] = seedAdminRegistrations.filter((r) => r.studentId === "STU-2026-00004");
    const changed = [
      { ...older, enrolledAt: "2026-12-01T00:00:00+07:00", phone: "012-000-001" },
      { ...newer, enrolledAt: "2026-12-10T00:00:00+07:00", phone: "012-000-002" },
    ];
    expect(studentsFromRegistrations(changed)[0].phone).toBe("012-000-002");
  });
});

describe("studentEnrollments", () => {
  it("returns one student's history newest first, without contact fields", () => {
    const history = studentEnrollments(seedAdminRegistrations, "STU-2026-00003");
    expect(history.map((e) => e.reference)).toEqual([
      "ENR-2026-000011",
      "ENR-2026-000010",
      "ENR-2026-000006",
      "ENR-2026-000003",
    ]);
    expect(history[0]).not.toHaveProperty("email");
  });

  it("is empty for an unknown student", () => {
    expect(studentEnrollments(seedAdminRegistrations, "STU-2026-99999")).toEqual([]);
  });
});
