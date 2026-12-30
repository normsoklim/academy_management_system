import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type {
  LearningCertificates,
  Library,
  MyLearning,
  OnlineCourse,
  OnlineLesson,
} from "@/features/learning/api";

import type { Played } from "@/features/learning/watch";

import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const get = async <T>(path: string, name = "student") =>
  (
    await callApi<T>("student", "GET", path, undefined, {
      cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
    })
  ).body;

it("gives each course steps that add up to its lessons and quizzes", async () => {
  const { courses } = (await callApi<MyLearning>("student", "GET", "/me/learning")).body;
  for (const { code, modules, certificate: c, next, completedAt } of courses) {
    const sum = (key: "steps" | "stepsDone") => modules.reduce((n, m) => n + m[key], 0);
    const final = c.finalQuiz ? 1 : 0;
    expect(c.lessons + c.quizzes + final, code).toBe(sum("steps"));
    const done = c.lessonsDone + c.quizzesPassed + (c.finalQuiz === "passed" ? 1 : 0);
    expect(done, code).toBe(sum("stepsDone"));
    expect(next === null, code).toBe(Boolean(completedAt));
    if (next) expect(modules[next.moduleNumber - 1]!.stepsDone, code).toBe(next.stepNumber - 1);
  }
});

it("keeps the progress of a pass that ended, without a way in", async () => {
  const body = await get<MyLearning>("/me/learning", "passended");
  const lost = body.courses.filter((c) => c.locked);
  expect(lost.map((c) => c.locked)).toEqual(["pass_ended", "pass_ended"]);
  expect(lost.every((c) => c.next === null && c.access.length === 0)).toBe(true);
  expect(lost[0]!.modules[0]!.stepsDone).toBeGreaterThan(0);
});

it("opens pass courses only with a pass, and bought ones without", async () => {
  const open = async (name: string) =>
    (await get<Library>("/me/online-courses", name)).courses
      .filter((c) => c.access.length > 0)
      .map((c) => c.category);
  expect(await open("student")).toEqual(["AI", "LAW", "HR", "IT", "BUS"]);
  expect(await open("phan.sreyneang")).toEqual(["AI"]);
  expect(await open("passended")).toEqual(["AI"]);
  expect(await open("empty")).toEqual([]);
});

const ACCOUNTS = [
  "student",
  "phan.sreyneang",
  "passended",
  "newpass",
  "granted",
  "revoked",
  "refunded",
  "waiting",
  "gracepass",
  "cancelledpass",
  "nopasssale",
  "empty",
];

it.each(ACCOUNTS)("tells %s the same in the library as on My learning", async (name) => {
  const [mine, library] = await Promise.all([
    get<MyLearning>("/me/learning", name),
    get<Library>("/me/online-courses", name),
  ]);
  const inPass = library.courses.filter((c) => c.published && c.passEligible).length;
  for (const pass of [library.pass, library.passOffer])
    if (pass) expect(pass.courseCount).toBe(inPass);
  for (const course of library.courses) {
    const steps = course.modules.reduce((n, m) => n + m.steps, 0);
    expect(steps, course.code).toBe(course.lessons + course.quizzes);
    // A course that cannot be opened gives no lesson away.
    expect(course.next !== null, course.code).toBe(course.access.length > 0 && !course.completedAt);
  }
  for (const { certificate, ...course } of mine.courses)
    expect(library.courses.find((c) => c.code === course.code)).toMatchObject({
      ...course,
      certificateStatus: certificate.status,
    });
});

it("gives a pass its own renewal price, apart from the offer", async () => {
  const library = async (name: string) => get<Library>("/me/online-courses", name);
  expect((await library("student")).pass).toMatchObject({ renewalPriceCents: null });
  expect(await library("gracepass")).toMatchObject({
    pass: { status: "grace", renewalPriceCents: 1000 },
    passOffer: { priceCents: 1200 },
  });
  expect(await library("nopasssale")).toMatchObject({ pass: null, passOffer: null });
  // The member discount is for single courses only (D35).
  expect((await library("nhem.dalin")).passOffer?.priceCents).toBe(1200);
});

it("tells granted, revoked and refunded courses apart", async () => {
  const course = async (name: string) =>
    (await get<MyLearning>("/me/learning", name)).courses.map((c) => [
      c.access.map((a) => a.source),
      c.locked,
    ]);
  expect(await course("granted")).toEqual([[["grant"], null]]);
  expect(await course("revoked")).toEqual([[[], "revoked"]]);
  expect(await course("refunded")).toEqual([[[], "refunded"]]);
});

it("opens only the free lesson of a course without access", async () => {
  const states = async (code: string, name = "student") =>
    (await get<OnlineCourse>(`/me/online-courses/${code}`, name)).syllabus.flatMap((m) =>
      m.steps.map((s) => s.state),
    );
  const tax = await states("TAX2601-101");
  expect([tax[0], new Set(tax.slice(1))]).toEqual(["free", new Set(["locked"])]);
  // Progress of an ended pass opens nothing.
  expect((await states("HR2601-201", "passended")).filter((s) => s !== "locked")).toEqual(["free"]);
  const ai = await states("AI2601-201");
  expect([ai.filter((s) => s === "done").length, ai[9], ai.at(-1)]).toEqual([9, "open", "locked"]);
  expect(new Set(await states("IT2601-201"))).toEqual(new Set(["done"]));
  const unknown = await callApi("student", "GET", "/me/online-courses/NONE");
  expect(unknown.status).toBe(404);
});

it("takes the member discount off a course price (D35)", async () => {
  const { courses } = await get<Library>("/me/online-courses", "nhem.dalin");
  expect(courses[2]).toMatchObject({ priceCents: 2200, yourPriceCents: 1980 });
});

const AI = "/me/online-courses/AI2601-201/lessons";
const call = <T = { code?: string }>(name: string, method: string, path: string, body?: unknown) =>
  callApi<T>("student", method, path, body, {
    cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
  });
const save = (path: string, played: Played[], positionSeconds = 0, name = "student") =>
  call<{ watchedSeconds: number; done: boolean }>(name, "PUT", `${path}/progress`, {
    positionSeconds,
    played,
  });
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

it("opens a lesson where it was stopped", async () => {
  expect(await get<OnlineLesson>(`${AI}/building-the-slides`)).toMatchObject({
    state: "open",
    positionSeconds: 408,
    watchedSeconds: 408,
    requiredSeconds: 828,
  });
});

it("credits no more video than there was time to watch, over all lessons", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const [a, b] = [`${AI}/reviewing-before-you-send`, `${AI}/collecting-responses`];
  await get(a);
  await get(b);
  const forged = (await save(a, [[0, 525]])).body;
  expect(forged.done).toBe(false);
  expect(forged.watchedSeconds).toBeLessThan(10);
  later(400);
  expect((await save(a, [[0, 525]], 525)).body).toMatchObject({ done: true });
  // The same 400 seconds do not count for a second lesson.
  expect((await save(b, [[0, 730]])).body.done).toBe(false);
  // Sending it again changes nothing, and a done lesson stays done.
  expect((await save(a, [], 3)).body).toMatchObject({ done: true });
  expect((await get<OnlineLesson>(a)).positionSeconds).toBe(3);
});

it("gives the allowance once, however often a save is repeated", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const lessons = [`${AI}/reviewing-before-you-send`, `${AI}/collecting-responses`];
  let watched = 0;
  for (const lesson of lessons) {
    await get(lesson);
    for (let i = 0; i < 10; i++) await save(lesson, [[0, 500]]);
    watched += (await get<OnlineLesson>(lesson)).watchedSeconds;
  }
  expect(watched).toBe(5);
});

it("credits all that was played when one save arrives late", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const lesson = `${AI}/collecting-responses`;
  await get(lesson);
  later(10);
  await save(lesson, [[0, 15]]);
  // Sent after 10 seconds, but 8 seconds on the way. The next one is on time.
  later(18);
  await save(lesson, [[15, 30]]);
  later(2);
  expect((await save(lesson, [[30, 45]])).body.watchedSeconds).toBe(45);
});

it("ticks the lesson that was watched, in whatever order", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const lesson = `${AI}/collecting-responses`;
  await get(lesson);
  later(700);
  expect((await save(lesson, [[0, 730]], 730)).body.done).toBe(true);
  const course = await get<OnlineCourse>("/me/online-courses/AI2601-201");
  const done = course.syllabus.map((m) => m.steps.filter((s) => s.state === "done").length);
  expect(done).toEqual([4, 4, 1, 1]);
  expect(course.syllabus[3]!.steps[0]).toMatchObject({ state: "done" });
  const mine = (await get<MyLearning>("/me/learning")).courses[0]!;
  expect(mine.modules).toEqual(course.modules);
  expect(mine.certificate).toMatchObject({ lessonsDone: 8, quizzesPassed: 2, finalQuiz: "locked" });
  // The step opened last is finished, so the first unfinished one is next.
  expect(mine.next).toMatchObject({ id: "building-the-slides", stepNumber: 2 });
});

it("starts a pass course once some of it was watched", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const lesson = "/me/online-courses/LAW2601-201/lessons/what-makes-a-contract";
  const codes = async () =>
    (await get<MyLearning>("/me/learning", "newpass")).courses.map((c) => c.code);
  await get(lesson, "newpass");
  await save(lesson, [], 200, "newpass");
  expect(await codes()).toEqual([]);
  later(20);
  await save(lesson, [[0, 20]], 20, "newpass");
  expect(await codes()).toEqual(["LAW2601-201"]);
  expect((await get<MyLearning>("/me/learning", "newpass")).courses[0]!.next).toMatchObject({
    id: "what-makes-a-contract",
    positionSeconds: 20,
  });
});

it("closes lessons, progress and files to a student without access", async () => {
  const file = `${AI}/building-the-slides/files/transcript`;
  for (const name of ["revoked", "refunded", "empty"]) {
    for (const [method, path] of [
      ["GET", `${AI}/building-the-slides`],
      ["PUT", `${AI}/building-the-slides/progress`],
      ["GET", file],
    ] as const) {
      const { status, body } = await call(name, method, path, method === "PUT" ? {} : undefined);
      expect([name, path, status]).toEqual([name, path, 403]);
      expect(JSON.stringify(body)).not.toMatch(/slides/i);
      expect(body.code).toBe("no_access");
    }
  }
  expect((await call("student", "GET", file)).status).toBe(200);
  expect((await callApi("trainer", "GET", `${AI}/building-the-slides`)).status).toBe(403);
  expect((await callApi(null, "GET", `${AI}/building-the-slides`)).status).toBe(401);

  // The free preview plays, and nothing else.
  const free = `${AI}/what-ai-can-and-cant-do`;
  expect(await get<OnlineLesson>(free, "empty")).toMatchObject({ state: "free", files: [] });
  expect((await save(free, [[0, 5]], 5, "empty")).status).toBe(403);
  expect((await call("empty", "GET", `${free}/files/transcript`)).status).toBe(403);
});

it("refuses what is not there, and time that is not in the lesson", async () => {
  for (const path of [
    `${AI}/none`,
    `${AI}/quiz-decks`,
    `${AI}/reviewing-before-you-send/files/transcript`,
    "/me/online-courses/NONE/lessons/none",
  ])
    expect([path, (await call("student", "GET", path)).status]).toEqual([path, 404]);
  const lesson = `${AI}/building-the-slides`;
  for (const played of [[[5, 5]], [[-1, 5]], [[0, 921]], [[9, 5]]] as Played[][])
    expect((await save(lesson, played)).status).toBe(400);
  expect((await save(lesson, [], 921)).status).toBe(400);
});

it("lists an online certificate with its snapshot details and the next course", async () => {
  const certs = await get<LearningCertificates>("/me/learning/certificates");
  expect(certs.certificates).toEqual([
    {
      number: "CERT-2026-00012",
      status: "valid",
      courseCode: "IT2601-201",
      courseTitle: "Cybersecurity Basics for Every Employee",
      category: "IT",
      studentName: "SOK Malis",
      trainerName: "Mr. SOK Vannak",
      completedAt: "2026-12-02T09:00:00+07:00",
      issuedAt: "2026-12-02T09:00:00+07:00",
      revokedAt: null,
      lessons: 6,
      quizzes: 2,
      verificationUrl: "http://localhost/verify/demo-CERT-2026-00012",
    },
  ]);
  expect(certs.next).toMatchObject({ code: "AI2601-201" });
  expect(certs.next?.certificate).toMatchObject({
    status: "not_ready",
    lessonsDone: 7,
    lessons: 12,
    quizzesPassed: 2,
    quizzes: 3,
    finalQuiz: "locked",
  });
});

it("waits for approval without listing a certificate yet", async () => {
  const certs = await get<LearningCertificates>("/me/learning/certificates", "waiting");
  expect(certs.certificates).toEqual([]);
  expect(certs.next).toMatchObject({
    code: "IT2601-201",
    category: "IT",
    completedAt: "2026-12-24T09:00:00+07:00",
    certificate: {
      status: "awaiting_approval",
      lessonsDone: 6,
      lessons: 6,
      quizzesPassed: 1,
      quizzes: 1,
      finalQuiz: "passed",
    },
  });
});

it("gives a student with no courses no certificates and no next course", async () => {
  expect(await get<LearningCertificates>("/me/learning/certificates", "empty")).toEqual({
    certificates: [],
    next: null,
  });
});

it("answers the signed-out, staff and failing accounts", async () => {
  expect((await callApi(null, "GET", "/me/learning/certificates")).status).toBe(401);
  expect((await callApi("trainer", "GET", "/me/learning/certificates")).status).toBe(403);
  expect(
    (
      await callApi("student", "GET", "/me/learning/certificates", undefined, {
        cookie: "aa_access=1; aa_refresh=profilefail%40example.com",
      })
    ).status,
  ).toBe(500);
});

it("checks and downloads an online certificate", async () => {
  const byToken = await callApi<{ certificate: Record<string, unknown> }>(
    null,
    "GET",
    "/verify/demo-CERT-2026-00012",
  );
  expect(byToken.status).toBe(200);
  expect(byToken.body.certificate).toMatchObject({
    status: "valid",
    studentName: "SOK Malis",
    courseTitle: "Cybersecurity Basics for Every Employee",
    courseCode: "IT2601-201",
  });
  expect(byToken.body.certificate).not.toHaveProperty("startsAt");
  const byNumber = await callApi<{ certificate: Record<string, unknown> }>(
    null,
    "GET",
    "/verify/number/CERT-2026-00012",
  );
  expect(byNumber.body.certificate).toEqual({
    status: "valid",
    courseTitle: "Cybersecurity Basics for Every Employee",
    issuedAt: "2026-12-02T09:00:00+07:00",
  });
  expect((await callApi("student", "GET", "/certificates/CERT-2026-00012/pdf")).status).toBe(200);
});

it("does not send a student back to a course they lost", async () => {
  for (const name of ["revoked", "refunded"])
    expect((await get<LearningCertificates>("/me/learning/certificates", name)).next, name).toBe(
      null,
    );
});

it("keeps an online certificate from other students, and a revoked one from its owner", async () => {
  const pdf = (role: "student" | "coordinator", name?: string) =>
    callApi<{ code: string }>(
      role,
      "GET",
      "/certificates/CERT-2026-00012/pdf",
      undefined,
      name ? { cookie: `aa_access=1; aa_refresh=${name}%40example.com` } : undefined,
    );
  for (const name of ["waiting", "empty"]) expect((await pdf("student", name)).status).toBe(404);

  await callApi("admin", "POST", "/certificates/CERT-2026-00012/revoke", { reason: "Test" });
  const own = await pdf("student");
  expect(own.status).toBe(409);
  expect(own.body.code).toBe("certificate_revoked");
  expect((await pdf("coordinator")).status).toBe(200);
});
