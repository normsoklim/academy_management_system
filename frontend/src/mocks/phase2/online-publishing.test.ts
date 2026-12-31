import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ListedCourse, StudioCourseDetail } from "@/features/admin/online-courses/api";
import { freeLesson } from "@/features/admin/online-courses/editor/draft";
import type { Library, OnlineCourse } from "@/features/learning/api";

import type { VideoCourse } from "@/features/learning/data";
import type { CatalogPage } from "@/lib/api/client";

import { readCourses, writeCourses } from "../courses-store";
import { reservedCodes } from "./published";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

// The catalog formats are read when the module loads.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_FEATURE_LMS = "enabled";
});
// Each call waits for the mock delay.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
  return stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Answer = { course: StudioCourseDetail; code?: string; errors?: Record<string, string> };
const input = {
  title: "Employment contracts",
  category: "LAW",
  level: "preliminary",
  trainerId: null,
  description: "Write a contract that holds.",
  language: "en",
  priceCents: 4900,
  accessPeriod: { count: 12, unit: "month" },
  passEligible: true,
};
const create = (over: object = {}, as: "admin" | "coordinator" = "admin") =>
  callApi<Answer>(as, "POST", "/online-courses", { ...input, ...over });
const change = (code: string, action: string, reason = "Out of date") =>
  callApi<Answer>("coordinator", "POST", `/online-courses/${code}/${action}`, { reason });
const as = (email: string) => ({
  cookie: `aa_access=1; aa_refresh=${encodeURIComponent(email)}`,
});
const NEWCOMER = as("empty@example.com");
const library = async (headers = {}) =>
  (await callApi<Library>("student", "GET", "/me/online-courses", undefined, headers)).body.courses;

/** Adds a lesson and one question, sends the course for review and approves it. */
async function approve(code: string) {
  const path = `/online-courses/${code}`;
  let { course } = (await callApi<Answer>("admin", "GET", path)).body;
  if (!course.modules.some((m) => m.steps.some((s) => s.kind === "lesson"))) {
    const added = await callApi<Answer>("admin", "POST", `${path}/videos`, {
      version: course.version,
      moduleId: course.modules[0]!.id,
      title: "Start here",
      fileName: "a.mp4",
      contentType: "video/mp4",
      size: 1000,
    });
    course = added.body.course;
    vi.setSystemTime(Date.now() + 20_000);
  }
  const saved = await callApi<Answer>("admin", "PUT", `${path}/draft`, {
    version: course.version,
    modules: course.modules.map((m) => ({
      id: m.id,
      title: `${m.title}.`,
      steps: m.steps.map(({ id, title, files }) => ({ id, title, files })),
    })),
    quizzes: {
      ...course.quizzes,
      "final-quiz": course.quizzes["final-quiz"]?.length
        ? course.quizzes["final-quiz"]
        : [
            {
              id: "q1",
              text: "Who signs?",
              options: [
                { id: "o1", text: "Both sides" },
                { id: "o2", text: "Nobody" },
              ],
              right: ["o1"],
              kind: "single",
              lookAgain: null,
            },
          ],
    },
    rules: course.rules,
    freeLessonId: freeLesson(course)?.id ?? null,
  });
  expect(saved.body.errors).toBeUndefined();
  const { version } = saved.body.course;
  const sent = await callApi<Answer>("admin", "POST", `${path}/submit`, { version, note: "Ready" });
  expect(sent.body.code).toBeUndefined();
  return callApi<Answer>("coordinator", "POST", `${path}/review`, {
    version,
    decision: "approve",
  });
}

describe("a new online course", () => {
  it("gets the next free code from the server, checks every field, and is for the Administrator", async () => {
    expect((await create({}, "coordinator")).status).toBe(403);
    expect((await create({ title: " ", trainerId: "TRN-0", priceCents: 0 })).body.errors).toEqual({
      title: "titleRequired",
      priceCents: "priceInvalid",
    });
    expect((await create({ trainerId: "TRN-0" })).body.errors).toEqual({
      trainerId: "trainerInvalid",
    });
    const [first, second] = [await create({ code: "LAW2601-101" }), await create()];
    expect(first.status).toBe(201);
    const { courses } = (
      await callApi<{ courses: ListedCourse[] }>("admin", "GET", "/online-courses")
    ).body;
    expect(courses).toHaveLength(8);
    expect(new Set(courses.map((c) => c.code)).size).toBe(8);
    expect(second.body.course.code.slice(5, 7)).toBe(
      String(Number(first.body.course.code.slice(5, 7)) + 1).padStart(2, "0"),
    );
    const scheduled = (await readCourses()).map((c) => c.code);
    expect(scheduled).not.toContain(first.body.course.code);
    // Scheduled LAW courses of 2026 count too, and a code that a draft gave up stays taken.
    const highest = Math.max(
      ...scheduled.filter((c) => c.startsWith("LAW26")).map((c) => Number(c.slice(5, 7))),
    );
    expect(Number(first.body.course.code.slice(5, 7))).toBeGreaterThan(highest);
    await writeCourses([]);
    expect(await reservedCodes()).toEqual(expect.arrayContaining(scheduled));
    expect(first.body.course).toMatchObject({
      availability: "new",
      learners: 0,
      canPublish: false,
    });
    const { code } = first.body.course;
    expect((await callApi("admin", "GET", `/online-courses/${code}/results`)).status).toBe(200);
  });

  it("is hidden until its first approval, and then its first lesson is free", async () => {
    const { code } = (await create()).body.course;
    const page = `/me/online-courses/${code}`;
    expect((await callApi("student", "GET", page)).status).toBe(404);
    expect((await callApi("student", "POST", `${page}/order`)).status).toBe(404);
    // Only a review publishes it.
    expect((await change(code, "publish")).body.code).toBe("invalid_status");
    expect((await change(code, "unpublish")).body.code).toBe("invalid_status");
    const gift = await callApi("admin", "POST", "/course-access", {
      studentId: "STU-2026-00003",
      courseCode: code,
      until: null,
      reason: "Gift",
    });
    expect(gift.status).toBe(404);

    expect((await approve(code)).body.course.availability).toBe("published");
    const seen = await callApi<OnlineCourse>("student", "GET", page, undefined, NEWCOMER);
    expect(seen.body.syllabus[0]!.steps.map((s) => s.state)).toEqual(["free", "locked"]);
    expect((await callApi("student", "POST", `${page}/order`, {}, NEWCOMER)).status).toBe(201);
    const free = seen.body.syllabus[0]!.steps[0]!.id;

    // A later first lesson does not take its place.
    const path = `/online-courses/${code}`;
    let { course } = (await callApi<Answer>("admin", "GET", path)).body;
    course = (
      await callApi<Answer>("admin", "POST", `${path}/videos`, {
        version: course.version,
        moduleId: course.modules[0]!.id,
        title: "Before that",
        fileName: "b.mp4",
        contentType: "video/mp4",
        size: 1000,
      })
    ).body.course;
    const steps = course.modules[0]!.steps;
    const [a, b, ...rest] = steps;
    const moved = await callApi<Answer>("admin", "PUT", `${path}/draft`, {
      version: course.version,
      modules: [
        {
          id: course.modules[0]!.id,
          title: "One",
          steps: [b!, a!, ...rest].map(({ id, title, files }) => ({ id, title, files })),
        },
      ],
      quizzes: course.quizzes,
      rules: course.rules,
      freeLessonId: freeLesson(course)!.id,
    });
    expect(moved.status).toBe(200);
    vi.setSystemTime(Date.now() + 20_000);
    expect((await approve(code)).status).toBe(200);
    const after = await callApi<OnlineCourse>("student", "GET", page, undefined, NEWCOMER);
    expect(after.body.syllabus[0]!.steps.map((s) => s.id)[1]).toBe(free);
    expect(after.body.syllabus[0]!.steps.map((s) => s.state)).toEqual(["locked", "free", "locked"]);
  });

  it("cannot be sent for review without a lesson", async () => {
    const { code, version } = (await create()).body.course;
    const sent = await callApi<Answer>("admin", "POST", `/online-courses/${code}/submit`, {
      version,
      note: "Ready",
    });
    expect(sent.body.code).toBe("not_ready");
  });
});

describe("the public catalog", () => {
  const list = async (query = "") =>
    (await callApi<CatalogPage>(null, "GET", `/courses?format=online_video${query}`)).body;
  const codes = async (query = "") => (await list(query)).courses.map((c) => c.code);

  it("shows a new course once it is approved, without its answers", async () => {
    const { code } = (await create()).body.course;
    expect(await codes()).not.toContain(code);
    await approve(code);
    const page = await list();
    expect(page).toMatchObject({ total: 7, categoryCounts: { LAW: 2 } });
    const card = page.courses.find((c) => c.code === code) as unknown as VideoCourse;
    expect(card).toMatchObject({
      title: input.title,
      fee: 49,
      priceCents: 4900,
      lessons: 1,
      durationSeconds: 480,
      createdAt: "2026-12-28",
    });
    expect(JSON.stringify(page)).not.toMatch(/quizzes|Who signs|right|syllabus/);
    expect((await codes("&sort=newest"))[0]).toBe(code);
  });

  it("leaves an unpublished course out of the count, and pages the rest", async () => {
    const all = async () => (await callApi<CatalogPage>(null, "GET", "/courses")).body;
    const before = await all();
    await change("LAW2601-201", "unpublish");
    const after = await all();
    expect(after.total).toBe(before.total - 1);
    expect(after.courses).toHaveLength(before.courses.length);
    expect(after.categoryCounts?.LAW).toBe(before.categoryCounts!.LAW! - 1);
    expect(await list("&category=LAW")).toMatchObject({ total: 0, courses: [] });
  });

  it("filters and sorts by the price saved last", async () => {
    const [first] = await codes("&sort=fee");
    await callApi("admin", "PUT", `/online-courses/${first}/sale`, {
      priceCents: 99_950,
      accessPeriod: { count: 6, unit: "month" },
      passEligible: true,
    });
    expect((await codes("&sort=fee")).at(-1)).toBe(first);
    expect(await codes("&minFee=900")).toEqual([first]);
    expect(await codes("&maxFee=900")).not.toContain(first);
  });
});

describe("an unpublished course", () => {
  it("needs a reason and the right, and says so in the audit log", async () => {
    const path = "/online-courses/LAW2601-201/unpublish";
    expect((await callApi("trainer", "POST", path, { reason: "x" })).status).toBe(403);
    expect((await change("LAW2601-201", "unpublish", " ")).body.errors).toEqual({
      reason: "reasonRequired",
    });
    const { course } = (await change("LAW2601-201", "unpublish")).body;
    expect(course).toMatchObject({ availability: "unpublished", canPublish: true });
    expect((await change("LAW2601-201", "unpublish")).body.code).toBe("invalid_status");
    expect((await auditStore.read())[0]).toMatchObject({
      action: "online_course.unpublished",
      objectId: "LAW2601-201",
      reason: "Out of date",
    });
  });

  it("is gone for everyone who does not have it, and stays open for who has", async () => {
    const had = (await library()).filter((c) => c.access.length > 0);
    expect(had.length).toBeGreaterThan(0);
    const before = await library(NEWCOMER);
    const offered = async () =>
      (await callApi<Library>("student", "GET", "/me/online-courses", undefined, NEWCOMER)).body
        .passOffer?.courseCount ?? 0;
    const inPass = await offered();
    const eligible = before.filter((c) => had.some((h) => h.code === c.code) && c.passEligible);
    for (const { code } of had) await change(code, "unpublish");
    const after = await library();
    for (const { code, access } of had) {
      const now = after.find((c) => c.code === code);
      const bought = access.some((a) => a.source !== "pass");
      if (bought) expect(now).toMatchObject({ published: false, access });
      const page = `/me/online-courses/${code}`;
      expect((await callApi("student", "GET", page, undefined, NEWCOMER)).status).toBe(404);
      const order = await callApi("student", "POST", `${page}/order`, {}, NEWCOMER);
      expect(order.status).toBe(404);
    }
    expect(await offered()).toBe(inPass - eligible.length);
    // The pass keeps AI2601-201, which this student had started, and drops what they never opened.
    expect(after.map((c) => c.code)).toContain("AI2601-201");
    expect(after.length).toBeLessThan(had.length);
    expect(await library(NEWCOMER)).toHaveLength(before.length - had.length);
    await change(had[0]!.code, "publish");
    expect(await library(NEWCOMER)).toHaveLength(before.length - had.length + 1);
  });

  it("stays unpublished when a change to it is approved", async () => {
    await change("LAW2601-201", "unpublish");
    expect((await approve("LAW2601-201")).body.course.availability).toBe("unpublished");
  });
});
