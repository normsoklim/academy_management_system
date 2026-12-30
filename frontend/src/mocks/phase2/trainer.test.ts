import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultSession } from "@/features/admin/trainer-portal/AttendanceSection";
import type { AttendanceReport } from "@/features/admin/reports/api";
import type {
  Assessments,
  Attendance,
  BatchAttendance,
  TrainerBatch,
} from "@/features/admin/trainer-portal/api";
import { resultsFormSchema } from "@/features/admin/trainer-portal/schema";

import { seedTrainerBatches, trainerStore } from "./batches-store";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const [done, running, upcoming, other] = seedTrainerBatches as [
  (typeof seedTrainerBatches)[number],
  (typeof seedTrainerBatches)[number],
  (typeof seedTrainerBatches)[number],
  (typeof seedTrainerBatches)[number],
];
const attendance = (b: typeof done, i = 0) =>
  `/batches/${b.id}/sessions/${b.sessions[i]!.id}/attendance`;
const assessments = (b: typeof done) => `/batches/${b.id}/assessments`;
const marks = { marks: [{ reference: "ENR-2026-000011", status: "late" }] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T09:00:00+07:00"));
  stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("trainer mocks", () => {
  it("shows a trainer only their own batches, newest first", async () => {
    const list = await callApi<{ batches: TrainerBatch[] }>("trainer", "GET", "/trainer/batches");
    expect(list.body.batches.map((b) => b.code)).toEqual([
      "AI2703-201",
      "AI2702-101",
      "AI2701-201",
      "AI2602-101",
      "AI2601-101",
    ]);
    expect(list.body.batches[3]!.nextSession?.id).toBe(running.sessions[1]!.id);
    expect((await callApi("trainer", "GET", `/trainer/batches/${other.id}`)).status).toBe(404);
  });

  it("sends no contact or payment data in the roster", async () => {
    const { body } = await callApi<{ roster: object[] }>(
      "trainer",
      "GET",
      `/trainer/batches/${running.id}`,
    );
    for (const row of body.roster) {
      expect(Object.keys(row).sort()).toEqual(["name", "organization", "reference"]);
    }
  });

  it("enforces roles", async () => {
    for (const as of ["coordinator", "admin", "finance", "student", null] as const) {
      expect((await callApi(as, "GET", "/trainer/batches")).status).toBe(as ? 403 : 401);
    }
    for (const path of [attendance(running), assessments(running)]) {
      for (const [as, status] of [
        ["trainer", 200],
        ["coordinator", 200],
        ["admin", 200],
        ["finance", 403],
        ["student", 403],
        [null, 401],
      ] as const) {
        expect((await callApi(as, "GET", path)).status).toBe(status);
      }
    }
    expect((await callApi("trainer", "PATCH", attendance(other), marks)).status).toBe(404);
    expect((await callApi("admin", "GET", attendance(other))).status).toBe(200);
  });

  it("saves marks, keeps the others and audits the change", async () => {
    const { status, body } = await callApi<Attendance>(
      "trainer",
      "PATCH",
      attendance(running),
      marks,
    );
    expect(status).toBe(200);
    expect(body.rows.map((r) => r.status).sort()).toEqual(["absent", "excused", "late", "present"]);
    expect((await auditStore.read())[0]).toMatchObject({
      action: "attendance.marked",
      changes: [{ field: "ENR-2026-000011", from: "present", to: "late" }],
    });
  });

  it("rejects bad marks, future sessions and cancelled batches", async () => {
    const patch = (body: unknown, i = 1) =>
      callApi("trainer", "PATCH", attendance(running, i), body);
    expect((await patch(marks)).status).toBe(200); // today, before it begins
    expect((await patch(marks, 2)).body).toEqual({ code: "session_not_started" });
    for (const bad of [
      { marks: [] },
      { marks: [{ reference: "ENR-2026-000011", status: "here" }] },
      { marks: [...marks.marks, { reference: "ENR-2026-999999", status: "late" }] },
    ]) {
      expect((await patch(bad, 0)).body).toEqual({ errors: { marks: "marksInvalid" } });
    }
    await trainerStore.write([{ ...running, decision: "cancelled" }]);
    expect((await patch(marks)).body).toEqual({ code: "invalid_status" });
  });

  it("records results and decides pass from the pass mark", async () => {
    const save = (b: typeof done, results: object[]) =>
      callApi<Assessments>("trainer", "PATCH", assessments(b), { results });
    const reference = "ENR-2026-000011";
    const saved = await save(running, [{ reference, score: 60 }]);
    expect(saved.body.rows.find((r) => r.reference === reference)?.result).toEqual({
      score: 60,
      passed: true,
    });
    expect((await save(running, [{ reference, score: 101 }])).status).toBe(400);
    expect((await save(running, [{ reference, passed: true }])).status).toBe(400);
    expect((await save(upcoming, [{ reference, passed: true }])).body).toEqual({
      code: "assessment_not_required",
    });
    vi.setSystemTime(new Date("2026-12-17T09:00:00+07:00")); // before it starts
    expect((await save(running, [{ reference, score: 70 }])).body).toEqual({
      code: "invalid_status",
    });
  });
});

describe("attendance reports", () => {
  const batch = (b: typeof done, as: "coordinator" | "trainer" = "coordinator") =>
    callApi<BatchAttendance>(as, "GET", `/batches/${b.id}/attendance`);
  const report = (query = "") =>
    callApi<AttendanceReport>("admin", "GET", `/reports/students/overview${query}`);

  it("counts present and late, over ended sessions only", async () => {
    const { body } = await batch(running);
    expect(body.sessions).toHaveLength(4);
    expect(body.rows.map((r) => r.attendanceRate).sort()).toEqual([0, 0, 100, 100]);
    expect(body.attendanceRate).toBe(50);

    vi.setSystemTime(new Date("2026-12-22T19:30:00+07:00")); // the second session, unmarked, ends
    const later = (await batch(running)).body;
    expect(later.attendanceRate).toBe(25);
    expect(later.rows.map((r) => r.unmarked)).toEqual([1, 1, 1, 1]);

    expect((await batch(upcoming)).body.attendanceRate).toBeNull();
  });

  it("matches the batches in the report, which filters by session day and category", async () => {
    const { body } = await report();
    const row = body.byBatch.find((b) => b.batchId === running.id)!;
    expect(row).toMatchObject({ sessions: 1, participants: 4, attendanceRate: 50, unmarked: 0 });
    expect(body.byBatch.map((b) => b.batchId)).not.toContain(upcoming.id);
    expect(body.summary.sessions).toBe(body.byBatch.reduce((sum, b) => sum + b.sessions, 0));

    const day = (await report("?from=2026-12-21&to=2026-12-21")).body;
    expect(day.byBatch.map((b) => b.batchId)).toEqual([running.id]);
    expect(day.summary).toEqual({
      sessions: 1,
      attendanceRate: 50,
      present: 2,
      late: 0,
      absent: 1,
      excused: 1,
      unmarked: 0,
    });
    expect((await report("?category=LAW")).body).toMatchObject({
      summary: { attendanceRate: null },
      byBatch: [],
    });
  });

  it("leaves out cancelled batches and refuses other roles", async () => {
    await trainerStore.write([{ ...running, decision: "cancelled" }]);
    expect((await report()).body.byBatch).toEqual([]);
    for (const path of [`/batches/${running.id}/attendance`, "/reports/students/overview"]) {
      for (const as of ["trainer", "finance", "student", null] as const)
        expect((await callApi(as, "GET", path)).status).toBe(as ? 403 : 401);
    }
  });
});

describe("trainer screen logic", () => {
  it("opens today's session, else the latest started one", () => {
    const sessions = running.sessions.map((s) => ({ ...s, attendanceTaken: false }));
    expect(defaultSession(sessions)?.id).toBe(sessions[1]!.id);
    expect(defaultSession(sessions, new Date("2027-02-01"))?.id).toBe(sessions[3]!.id);
    expect(defaultSession(sessions, new Date("2026-12-01"))?.id).toBe(sessions[0]!.id);
  });

  it("moves to the next session of the same day once the first has ended", () => {
    const sessions = done.sessions.map((s) => ({ ...s, attendanceTaken: false }));
    const at = (time: string) => defaultSession(sessions, new Date(`2026-12-20T${time}:00+07:00`));
    expect(at("07:00")?.id).toBe(sessions[0]!.id);
    expect(at("13:10")?.id).toBe(sessions[1]!.id);
    expect(at("18:00")?.id).toBe(sessions[1]!.id);
  });

  it("validates typed scores and refuses to empty a saved result", () => {
    const ok = (value: string, had = false) =>
      resultsFormSchema("score").safeParse({ results: [{ reference: "r", had, value }] }).success;
    expect(["", "0", "100"].every((v) => ok(v))).toBe(true);
    expect(["101", "-1", "7.5", "07", "abc"].some((v) => ok(v))).toBe(false);
    expect(ok("", true)).toBe(false);
  });
});
