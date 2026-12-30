import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { StudentProgress, StudentRow } from "@/features/admin/online-courses/api";
import type { StaffRole } from "@/lib/auth/permissions";

import { callApi, stubStores } from "./test-api";

beforeEach(() => {
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

type Body = {
  students: StudentRow[];
  progress: StudentProgress;
  total: number;
  totalPages: number;
  code?: string;
};
const get = (path: string, as: StaffRole | "student" = "coordinator") =>
  callApi<Body>(as, "GET", `/online-courses/${path}`);

/** Contact, payment and answer data must never leave these endpoints. */
// "answers" as a field: lesson titles may use the word.
const secret = /@|email|refund|purchase|"answers/i;

it("lists the students of a course, last active first, without private data", async () => {
  const { body } = await get("AI2601-201/students");
  const ids = body.students.map((s) => s.studentId);
  expect(ids).toContain("STU-2026-00003");
  expect(new Set(ids).size).toBe(ids.length);
  const times = body.students.map((s) => s.lastActiveAt ?? "");
  expect(times).toEqual([...times].sort().reverse());
  expect(JSON.stringify(body)).not.toMatch(secret);
});

it("searches name and student id only, and pages with limit", async () => {
  const all = (await get("AI2601-201/students")).body;
  expect((await get("AI2601-201/students?q=kimheng")).body.total).toBe(1);
  expect((await get("AI2601-201/students?q=00003")).body.total).toBe(1);
  expect((await get("AI2601-201/students?q=example.com")).body.total).toBe(0);
  const page = (await get("AI2601-201/students?limit=1&page=2")).body;
  expect(page.students).toHaveLength(1);
  expect(page.totalPages).toBe(all.total);
});

it("gives progress that agrees with its own steps", async () => {
  const { students } = (await get("AI2601-201/students")).body;
  for (const row of students) {
    const answer = (await get(`AI2601-201/students/${row.studentId}`)).body;
    const { progress } = answer;
    const steps = progress.modules.flatMap((m) => m.steps);
    expect(progress).toMatchObject(row);
    expect(steps).toHaveLength(row.steps);
    expect(steps.filter((s) => s.done)).toHaveLength(row.stepsDone);
    if (row.completedAt) expect(row.stepsDone).toBe(row.steps);
    for (const s of steps.filter((s) => s.kind === "quiz"))
      if (s.bestPercent !== null) expect(s.attempts).toBeGreaterThan(0);
    expect(JSON.stringify(answer)).not.toMatch(secret);
  }
});

it("is 404 for another trainer's course and for a student who never had it", async () => {
  expect((await get("LAW2601-201/students", "trainer")).status).toBe(404);
  expect((await get("LAW2601-201/students/STU-2026-00003", "trainer")).status).toBe(404);
  expect((await get("AI2601-201/students", "trainer")).status).toBe(200);
  expect((await get("AI2601-201/students/STU-2026-99999")).body.code).toBe("student_not_found");
  expect((await get("AI2601-201/students", "finance")).status).toBe(403);
});

it("shows nothing done for a student who was only just given the course", async () => {
  const { body } = await callApi<{ access: { studentId: string } }>(
    "admin",
    "POST",
    "/course-access",
    { studentId: "STU-2026-00005", courseCode: "HR2601-201", until: null, reason: "Gift" },
  );
  const { progress } = (await get(`HR2601-201/students/${body.access.studentId}`)).body;
  expect(progress).toMatchObject({ stepsDone: 0, completedAt: null, lastActiveAt: null });
});
