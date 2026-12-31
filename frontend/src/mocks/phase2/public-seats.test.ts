import { getResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StudentEnrollment } from "@/lib/api/client";
import type { CourseUpdate } from "@/lib/api/phase2";
import { features } from "@/lib/features";

import { readCourses, writeCourses } from "../courses-store";
import { handlers } from "../handlers";
import { readRegistrations, writeRegistrations } from "../registrations-store";
import { callApi, stubStores } from "./test-api";

const detail = async (code: string) =>
  (await callApi<{ course: CourseUpdate }>(null, "GET", `/courses/${code}`)).body;

async function api(method: string, path: string, email?: string, body?: unknown) {
  const cookie = email ? `aa_access=1; aa_refresh=${encodeURIComponent(email)}` : "";
  const response = await getResponse(
    handlers,
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  return { status: response!.status, body: await response!.json() };
}

const enroll = (courseCode: string) =>
  api("POST", "/enrollments", undefined, {
    courseCode,
    name: "Test Person",
    email: "test.person@example.com",
    phone: "012-000-999",
    organization: "",
    position: "",
    locale: "en",
  });

const mine = async (email: string) =>
  (await api("GET", "/me/enrollments", email)).body.enrollments as StudentEnrollment[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-23T09:00:00+07:00"));
  features.trainerPortal = true;
  stubStores();
});
afterEach(() => {
  features.trainerPortal = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("public batch display", () => {
  it("maps the batch status to the course status, without any meeting link", async () => {
    const states = {
      "LAW2702-301": { status: "waitlist", seatsLeft: 0, batchStatus: "full" },
      "AI2602-101": { status: "closed", batchStatus: "running" },
      "AI2601-101": { status: "closed", batchStatus: "completed" },
      "AI2701-201": { status: "open", batchStatus: "open" },
      "AI2702-101": { status: "open", seatsLeft: null },
      "HR2702-201": { status: "few", seatsLeft: 4 },
    };
    for (const [code, expected] of Object.entries(states)) {
      const body = await detail(code);
      expect(body.course).toMatchObject(expected);
      expect(JSON.stringify(body)).not.toContain("meet");
    }
    expect((await detail("AI2701-201")).course.batches?.map((b) => b.code)).toEqual(["AI2703-201"]);
    features.trainerPortal = false;
    expect((await detail("AI2701-201")).course).not.toHaveProperty("batchStatus");
  });

  it("refuses a batch that is full or closed now, and still takes the waitlist", async () => {
    expect((await enroll("BUS2702-101")).body).toEqual({ code: "course_full" });
    expect((await enroll("AI2602-101")).body).toEqual({ code: "registration_closed" });
    expect((await enroll("LAW2702-301")).status).toBe(201);
    expect((await enroll("LAW2701-101")).status).toBe(201);
  });

  it("gives sessions and the link to confirmed enrollments only", async () => {
    const seeded = await mine("student@example.com");
    expect(seeded.map((e) => e.reference.slice(-2))).toEqual(["11", "10", "06", "03"]);
    for (const e of seeded.filter((e) => e.status !== "confirmed")) {
      expect(e).toMatchObject({ meetingUrl: null, sessions: [] });
    }
    expect(seeded[0]!.sessions).toHaveLength(4);

    const webinar = "chanthou.ouk@example.com";
    const link = async () => (await mine(webinar)).find((e) => e.courseCode === "AI2702-101")!;
    expect((await link()).meetingUrl).toBe("https://meet.example.com/ai2702-101");
    const all = await readRegistrations();
    await writeRegistrations(
      all.map((r) => (r.email === webinar ? { ...r, status: "pending" as const } : r)),
    );
    expect(await link()).toMatchObject({ meetingUrl: null, sessions: [] });
  });

  it("sends the saved text of a published course on its own page only", async () => {
    const code = "BUS2701-101";
    const change = async (edit: object) =>
      writeCourses((await readCourses()).map((c) => (c.code === code ? { ...c, ...edit } : c)));
    const page = async () => (await detail(code)).course;

    expect((await page()).outline?.length).toBeGreaterThan(0);
    await change({ skills: ["Saved by staff"], objectives: [] });
    expect(await page()).toMatchObject({ skills: ["Saved by staff"], objectives: [] });
    expect(await page()).not.toHaveProperty("summary");

    const list = await callApi<{ courses: CourseUpdate[] }>(null, "GET", "/courses");
    for (const key of ["objectives", "skills", "outline", "agenda"])
      expect(list.body.courses.filter((c) => key in c)).toEqual([]);

    for (const status of ["draft", "archived"]) {
      await change({ status });
      for (const key of ["objectives", "skills", "outline", "agenda"])
        expect(await page()).not.toHaveProperty(key);
    }
  });
});
