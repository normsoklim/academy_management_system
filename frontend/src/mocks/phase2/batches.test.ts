import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminBatch, BatchDetail, BatchPage } from "@/features/admin/batches/api";
import { features } from "@/lib/features";

import { readCourses, writeCourses } from "../courses-store";
import { readRegistrations, writeRegistrations } from "../registrations-store";
import { confirmRefusal, courseInUse, publicSeats } from "./batches-store";
import { paymentsStore } from "./payments";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const id = (n: number) => `crs-2026-${String(n).padStart(5, "0")}`;
const [DONE, RUNNING, OPEN, FULL, DRAFT, SECOND] = [1, 2, 3, 6, 20, 22].map(id) as [
  string,
  string,
  string,
  string,
  string,
  string,
];
const ref = (n: number) => `ENR-2026-${String(n).padStart(6, "0")}`;
const at = (day: string, time: string) => `${day}T${time}:00+07:00`;

const api = (method: string, path: string, body?: unknown) =>
  callApi<Record<string, unknown>>("coordinator", method, `/batches${path}`, body);
const detail = async (batch: string) =>
  (await api("GET", `/${batch}`)).body as unknown as BatchDetail;
const setStatus = (batch: string, status: string, reason?: string) =>
  api("POST", `/${batch}/status`, { status, reason });
const move = (n: number, batchId: string) =>
  callApi("coordinator", "POST", `/enrollments/${ref(n)}/move`, { batchId });

const input = (b: AdminBatch, change: object = {}) => ({
  startsAt: b.startsAt,
  endsAt: b.endsAt,
  deadline: b.deadline,
  capacity: b.capacity,
  venue: b.venue,
  meetingUrl: b.meetingUrl,
  ...change,
});
const session = (day: string, from = "17:30", to = "19:00") => ({
  startsAt: at(day, from),
  endsAt: at(day, to),
  topic: "Practice",
  location: null,
  meetingUrl: null,
});
const pattern = {
  weekdays: [3], // Wednesdays
  startTime: "17:30",
  endTime: "20:00",
  from: "2027-01-13",
  to: "2027-01-27",
  topic: "",
  location: null,
  meetingUrl: null,
  replace: false,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(at("2026-12-23", "09:00")));
  stubStores();
});
afterEach(() => {
  features.trainerPortal = features.payments = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("batch mocks", () => {
  it("is for coordinators and admins only", async () => {
    for (const [as, status] of [
      ["coordinator", 200],
      ["admin", 200],
      ["trainer", 403],
      ["finance", 403],
      ["student", 403],
      [null, 401],
    ] as const) {
      expect((await callApi(as, "GET", "/batches")).status).toBe(status);
    }
    const write = await callApi("trainer", "POST", `/batches/${OPEN}/status`, {});
    expect(write.status).toBe(403);
    expect((await callApi("finance", "POST", `/enrollments/x/move`, {})).status).toBe(403);
    expect((await api("GET", "/nope")).body).toEqual({ code: "batch_not_found" });
  });

  it("lists batches with seats that agree with the registrations", async () => {
    const { body } = await api("GET", "?pageSize=100");
    const { batches, statusCounts } = body as unknown as BatchPage;
    const by = (batch: string) => batches.find((b) => b.id === batch)!;
    expect(by(DONE).status).toBe("completed");
    expect(by(RUNNING)).toMatchObject({ status: "running", confirmedSeats: 4, heldSeats: 1 });
    expect(by(FULL)).toMatchObject({ status: "full", confirmedSeats: 2, seatsLeft: 0 });
    expect(by(DRAFT).status).toBe("draft");
    expect(statusCounts.completed).toBe(1);
    expect(await publicSeats("LAW2702-301")).toMatchObject({ batchStatus: "full", seatsLeft: 0 });
    const filtered = await api("GET", "?status=full&trainer=TRN-2026-00002&q=law");
    expect((filtered.body as unknown as BatchPage).batches.map((b) => b.id)).toEqual([FULL]);
  });

  it.each([
    [OPEN, "open", "invalid_status"],
    [OPEN, "completed", "invalid_status"],
    [DRAFT, "open", "invalid_status"],
    [DRAFT, "cancelled", "invalid_status"],
    [DONE, "cancelled", "invalid_status"],
    [RUNNING, "closed", "invalid_status"],
    [RUNNING, "completed", "sessions_remaining"],
  ])("refuses %s to %s with %s", async (batch, status, code) => {
    expect((await setStatus(batch, status, "Reason")).body).toEqual({ code });
  });

  it("closes, reopens, completes and audits", async () => {
    const status = async (next: string) =>
      (await setStatus(OPEN, next)).body as { batch?: AdminBatch; code?: string };
    expect((await status("closed")).batch?.status).toBe("closed");
    expect((await status("open")).batch?.status).toBe("open");
    await status("closed");
    vi.setSystemTime(new Date(at("2027-01-11", "09:00"))); // after the deadline
    expect(await status("open")).toEqual({ code: "deadline_passed" });
    vi.setSystemTime(new Date(at("2027-02-01", "09:00")));
    expect((await status("completed")).batch?.status).toBe("completed");
    expect((await api("DELETE", `/${OPEN}/sessions/ses-AI2701-201-1`)).body).toEqual({
      code: "invalid_status",
    });
    expect((await auditStore.read())[0]).toMatchObject({
      action: "batch.status_changed",
      changes: [{ field: "status", from: "running", to: "completed" }],
    });
  });

  it("cancels enrollments and marks paid payments for refund", async () => {
    expect((await setStatus(RUNNING, "cancelled")).body).toEqual({
      errors: { reason: "reasonRequired" },
    });
    const done = await setStatus(RUNNING, "cancelled", "Trainer is ill");
    expect((done.body as { batch: AdminBatch }).batch).toMatchObject({
      status: "cancelled",
      confirmedSeats: 0,
      heldSeats: 0,
    });
    const mine = (await readRegistrations()).filter((r) => r.courseCode === "AI2602-101");
    expect(mine.every((r) => r.status === "cancelled")).toBe(true);
    const payments = await paymentsStore.read();
    const of = (n: number) => payments.find((p) => p.reference === ref(n))!;
    expect(of(11)).toMatchObject({ status: "paid", refundDue: true, refundedCents: 0 });
  });

  it("edits the course behind the batch and protects seats and sessions", async () => {
    const { batch } = await detail(OPEN);
    const patch = (change: object) => api("PATCH", `/${OPEN}`, input(batch, change));
    expect((await patch({ capacity: 1, venue: "" })).body).toEqual({
      errors: { venue: "venueRequired" },
    });
    expect((await patch({ capacity: 0.5 })).status).toBe(400);
    expect((await patch({ endsAt: at("2027-01-19", "20:00") })).body).toEqual({
      code: "sessions_outside_dates",
    });
    const running = (await detail(RUNNING)).batch;
    expect((await api("PATCH", `/${RUNNING}`, input(running, { capacity: 2 }))).body).toEqual({
      code: "capacity_below_seats",
      seatsTaken: 5,
    });
    expect((await patch({ venue: "Room 1", meetingUrl: "https://example.com/x" })).status).toBe(
      200,
    );
    expect((await readCourses()).find((c) => c.id === OPEN)?.venue).toBe("Room 1");
    await writeCourses(
      (await readCourses()).map((c) => (c.id === OPEN ? { ...c, status: "archived" } : c)),
    );
    expect((await patch({})).body).toEqual({ code: "invalid_status" });
  });

  it("generates sessions on Cambodian weekdays", async () => {
    const generate = (change: object = {}, batch = OPEN) =>
      api("POST", `/${batch}/sessions/generate`, { ...pattern, ...change });
    expect((await generate()).body).toEqual({ code: "sessions_exist" });
    expect((await generate({ weekdays: [] })).body).toEqual({
      errors: { weekdays: "weekdaysRequired" },
    });
    expect((await generate({ to: "2027-02-03" })).body).toEqual({
      errors: { to: "outsideBatch" },
    });
    const none = { from: "2027-01-14", to: "2027-01-15", replace: true };
    expect((await generate(none)).body).toEqual({ code: "no_sessions" });
    const made = await generate({ replace: true });
    expect(made.status).toBe(201);
    expect((made.body.sessions as { startsAt: string }[]).map((s) => s.startsAt)).toEqual(
      ["13", "20", "27"].map((day) => at(`2027-01-${day}`, "17:30")),
    );
    const marked = { ...pattern, from: "2026-12-21", to: "2026-12-24", replace: true };
    expect((await generate(marked, RUNNING)).body).toEqual({ code: "attendance_exists" });
  });

  it("keeps attended sessions and checks session dates", async () => {
    const first = `/${RUNNING}/sessions/ses-AI2602-101-1`;
    expect((await api("DELETE", first)).body).toEqual({ code: "attendance_exists" });
    expect((await api("PATCH", first, session("2026-12-21", "18:00"))).body).toEqual({
      code: "attendance_exists",
    });
    expect((await api("POST", `/${OPEN}/sessions`, session("2027-03-01"))).body).toEqual({
      errors: { startsAt: "outsideBatch" },
    });
    expect((await api("DELETE", `/${OPEN}/sessions/nope`)).body).toEqual({
      code: "session_not_found",
    });
  });

  it("writes the lead trainer to the course and shows the batch to that trainer", async () => {
    const put = (trainerIds: string[]) => api("PUT", `/${id(5)}/trainers`, { trainerIds });
    for (const bad of [["TRN-2026-99999"], ["TRN-2026-00001", "TRN-2026-00001"]]) {
      expect((await put(bad)).body).toEqual({ errors: { trainerIds: "trainerInvalid" } });
    }
    await put(["TRN-2026-00002", "TRN-2026-00001"]);
    expect((await readCourses()).find((c) => c.id === id(5))?.trainerId).toBe("TRN-2026-00002");
    expect((await callApi("trainer", "GET", `/trainer/batches/${id(5)}`)).status).toBe(200);
    await put([]);
    expect((await callApi("trainer", "GET", `/trainer/batches/${id(5)}`)).status).toBe(404);
  });

  it("saves an overlapping session with a warning", async () => {
    // The second run has one session in the evening of 9 January for the same lead trainer.
    await writeCourses(
      (await readCourses()).map((c) =>
        c.id === SECOND ? { ...c, startsAt: at("2027-01-09", "08:00") } : c,
      ),
    );
    await api("POST", `/${SECOND}/sessions`, session("2027-01-09"));
    await api("PUT", `/${id(5)}/trainers`, { trainerIds: ["TRN-2026-00001"] });
    const { status, body } = await api(
      "POST",
      `/${id(5)}/sessions`,
      session("2027-01-09", "18:00"),
    );
    expect(status).toBe(201);
    expect(body.warnings).toEqual([
      expect.objectContaining({ trainerId: "TRN-2026-00001", otherBatchCode: "AI2703-201" }),
    ]);
  });

  it("moves an enrollment to another run", async () => {
    expect((await detail(OPEN)).otherBatches.map((b) => b.id)).toEqual([SECOND]);
    expect((await move(19, OPEN)).body).toEqual({ errors: { batchId: "batchInvalid" } });
    expect((await move(19, RUNNING)).body).toEqual({ errors: { batchId: "batchInvalid" } });
    expect((await move(999, SECOND)).status).toBe(404);
    expect((await move(3, SECOND)).body).toEqual({ code: "invalid_status" });
    const moved = await move(19, SECOND);
    expect(moved.body).toMatchObject({ registration: { courseCode: "AI2703-201" } });
    expect((await detail(SECOND)).batch.confirmedSeats).toBe(1);
    expect((await detail(OPEN)).batch.confirmedSeats).toBe(0);
  });

  it.each([
    ["full", { capacity: 0 }, "course_full"],
    ["draft", { status: "draft" }, "invalid_status"],
    ["completed", {}, "already_enrolled"],
  ])("refuses a move (%s)", async (name, change, code) => {
    await writeCourses(
      (await readCourses()).map((c) => (c.id === SECOND ? { ...c, ...(change as object) } : c)),
    );
    if (name === "completed") {
      // The same student already has a place in the target.
      const all = await readRegistrations();
      const copy = all.find((r) => r.reference === ref(19))!;
      await writeRegistrations([...all, { ...copy, reference: ref(99), courseCode: "AI2703-201" }]);
    }
    expect((await move(19, SECOND)).body).toEqual({ code });
  });

  it("refuses to move someone who holds a valid certificate", async () => {
    // ENR-900041 has a seeded certificate; give it a registration to move.
    const all = await readRegistrations();
    const copy = all.find((r) => r.reference === ref(19))!;
    await writeRegistrations([
      ...all,
      { ...copy, reference: ref(900041), studentId: "STU-2026-00041" },
    ]);
    expect((await move(900041, SECOND)).body).toEqual({ code: "certificate_issued" });
  });

  it("guards confirming and deleting, only when the features are on", async () => {
    const pending = (await readRegistrations()).find((r) => r.reference === ref(10))!;
    expect(await confirmRefusal(pending)).toBeNull();
    expect(await courseInUse(OPEN)).toBe(false);
    features.payments = features.trainerPortal = true;
    expect(await confirmRefusal(pending)).toBe("payment_required");
    expect(await courseInUse(OPEN)).toBe(true);
    expect(await courseInUse(DONE)).toBe(false);
  });
});
