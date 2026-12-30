import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CheckoutOrder } from "@/features/checkout/api";
import type { OnlineCourse, OnlineLesson, OnlineQuiz } from "@/features/learning/api";
import { catalog } from "@/features/learning/data";

import { questionsOf } from "./quiz-questions";
import { triesStore } from "./quizzes";
import { callApi, stubStores } from "./test-api";

// Staff see online certificates only with the LMS flag on.
vi.mock("@/lib/features", async (original) => {
  const { features } = await original<typeof import("@/lib/features")>();
  return { features: { ...features, lms: true } };
});

// P3.5-08: nobody gets round the access rules of online courses.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T03:00:00Z") });
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const DAY = 86_400_000;
const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);
/** `who` is a student's name, a staff role, or null for signed out. */
const STAFF = ["trainer", "coordinator", "finance", "admin"] as const;
const as = <T = { code?: string }>(
  who: string | null,
  method: string,
  path: string,
  body?: unknown,
) => {
  const staff = STAFF.find((role) => role === who);
  if (who === null || staff) return callApi<T>(staff ?? null, method, path, body);
  return callApi<T>("student", method, path, body, {
    cookie: `aa_access=1; aa_refresh=${who}%40example.com`,
  });
};

const course = (code: string) => `/me/online-courses/${code}`;
const AI = course("AI2601-201");
const TAX = course("TAX2601-101");
const LESSON = `${AI}/lessons/building-the-slides`;
const QUIZ = `${AI}/quizzes/quiz-decks`;

const stepsOf = (code: string) =>
  catalog.find((c) => c.code === code)!.syllabus.flatMap((m) => m.steps);
const rightAnswers = (code: string, quiz: string) =>
  Object.fromEntries(
    questionsOf(stepsOf(code).find((s) => s.id === quiz)!).map((q) => [q.id, q.right]),
  );
const start = async (who: string, quiz = QUIZ) =>
  (await as<OnlineQuiz>(who, "POST", `${quiz}/attempts`)).body.attempt!.id;

/** Every endpoint that serves or changes protected content, with a request that would work. */
function protectedCalls(lesson: string, quiz: string, attempt: string) {
  const answers = rightAnswers("AI2601-201", "quiz-decks");
  return [
    ["GET", lesson, undefined],
    ["PUT", `${lesson}/progress`, { positionSeconds: 5, played: [[0, 5]] }],
    ["GET", `${lesson}/files/transcript`, undefined],
    ["GET", quiz, undefined],
    ["POST", `${quiz}/attempts`, undefined],
    ["PUT", `${quiz}/attempts/${attempt}`, { answers }],
    ["POST", `${quiz}/attempts/${attempt}/submit`, { answers }],
  ] as const;
}

/** The body is the error code and nothing else, so no title, file or question slips out. */
async function refused(
  who: string | null,
  status: number,
  code: string,
  attempt: string,
  lesson = LESSON,
  quiz = QUIZ,
) {
  for (const [method, path, body] of protectedCalls(lesson, quiz, attempt)) {
    const answer = await as(who, method, path, body);
    expect({ method, path, ...answer }).toEqual({ method, path, status, body: { code } });
  }
}

it.each([
  [null, 401, "unauthorized"],
  ["trainer", 403, "forbidden"],
  ["coordinator", 403, "forbidden"],
  ["finance", 403, "forbidden"],
  ["admin", 403, "forbidden"],
  ["empty", 403, "no_access"],
  ["revoked", 403, "no_access"],
  ["refunded", 403, "no_access"],
] as const)(
  "refuses %s every protected call, even with a real attempt id",
  async (who, status, code) => {
    await refused(who, status, code, await start("student"));
  },
  30_000,
);

async function buy(path: string) {
  const { payToken } = (await as<{ payToken: string }>("empty", "POST", path)).body;
  const paid = await callApi<{ order: CheckoutOrder }>(null, "POST", "/payments", {
    payToken,
    method: "khqr",
  });
  wait(11_000);
  await callApi(null, "GET", `/pay/${payToken}`);
  return paid.body.order;
}
const remove = (what: string) =>
  callApi("admin", "POST", `/admin/course-access/empty@example.com:${what}/remove`, {
    reason: "Test",
  });

const LAW_QUIZ = stepsOf("LAW2601-201").find((s) => s.kind === "quiz")!.id;
// The pass does not cover the AI course, so the pass rows use the LAW one.
const lose: [string, string, (order: CheckoutOrder) => unknown][] = [
  ["a course that expired", `${AI}/order`, () => wait(800 * DAY)],
  [
    "a refunded course",
    `${AI}/order`,
    async (order) => {
      const { status } = await callApi(
        "finance",
        "POST",
        `/admin/payments/${order.payment!.id}/refunds`,
        {
          amountCents: order.quote.totalCents,
          reason: "Asked",
          method: "manual",
          manualReference: "R-1",
        },
        { "Idempotency-Key": crypto.randomUUID() },
      );
      expect(status).toBe(201);
    },
  ],
  [
    "a course staff removed",
    `${AI}/order`,
    async () => {
      expect((await remove("AI2601-201")).status).toBe(200);
    },
  ],
  ["a pass that ended", "/me/learning-pass/order", () => wait(40 * DAY)],
  [
    "a pass staff removed",
    "/me/learning-pass/order",
    async () => {
      expect((await remove("pass")).status).toBe(200);
    },
  ],
];

it.each(lose)(
  "closes everything after %s, and keeps the free preview open",
  async (_, order, end) => {
    const bought = await buy(order);
    const code = order.includes("pass") ? "LAW2601-201" : "AI2601-201";
    const byPass = code !== "AI2601-201";
    const first = `${course(code)}/lessons/${stepsOf(code)[0]!.id}`;
    const lesson = byPass ? `${course(code)}/lessons/${stepsOf(code)[1]!.id}` : LESSON;
    const quiz = byPass ? `${course(code)}/quizzes/${LAW_QUIZ}` : QUIZ;
    const started = await as<OnlineQuiz>("empty", "POST", `${quiz}/attempts`);
    expect(started).toMatchObject({ status: 200 });
    const attempt = started.body.attempt!.id;
    // The control: all of it was open a moment ago.
    // Only the AI lesson has a file to download.
    for (const path of [lesson, quiz, ...(byPass ? [] : [`${lesson}/files/transcript`])])
      expect((await as("empty", "GET", path)).status, path).toBe(200);
    const tries = await triesStore("empty@example.com").read();

    await end(bought);

    await refused("empty", 403, "no_access", attempt, lesson, quiz);
    // A timed try ran out meanwhile, while the course was still open: closed, with its answers kept.
    const kept = (all: typeof tries) =>
      Object.values(all).flatMap((list) => list.map((a) => [a.id, a.answers]));
    expect(kept(await triesStore("empty@example.com").read())).toEqual(kept(tries));
    expect(await as<OnlineLesson>("empty", "GET", first)).toMatchObject({
      status: 200,
      body: { state: "free", files: [] },
    });
    const page = (await as<OnlineCourse>("empty", "GET", course(code))).body;
    expect(page.access).toEqual([]);
    expect(page.syllabus.flatMap((m) => m.steps.map((s) => s.state))).toEqual([
      "free",
      ...stepsOf(code)
        .slice(1)
        .map(() => "locked"),
    ]);
  },
  30_000,
);

it("keeps a course outside the pass closed to a pass holder", async () => {
  const lesson = `${TAX}/lessons/${stepsOf("TAX2601-101")[1]!.id}`;
  const quiz = `${TAX}/quizzes/${stepsOf("TAX2601-101").find((s) => s.kind === "quiz")!.id}`;
  for (const [method, path, body] of protectedCalls(lesson, quiz, "guess"))
    expect({ method, path, ...(await as("student", method, path, body)) }).toEqual({
      method,
      path,
      status: 403,
      body: { code: "no_access" },
    });
});

it("answers course_not_found on every call for an unknown course", async () => {
  const none = course("NOPE0000-000");
  const calls = [
    ["GET", none, undefined],
    ["POST", `${none}/order`, undefined],
    ...protectedCalls(`${none}/lessons/building-the-slides`, `${none}/quizzes/quiz-decks`, "x"),
  ] as const;
  for (const [method, path, body] of calls)
    expect({ method, path, ...(await as("student", method, path, body)) }).toEqual({
      method,
      path,
      status: 404,
      body: { code: "course_not_found" },
    });
});

const lawLesson = stepsOf("LAW2601-201")[1]!.id;
it.each([
  ["a guessed lesson", `${AI}/lessons/lesson-99`, "lesson_not_found"],
  ["a lesson of another course", `${AI}/lessons/${lawLesson}`, "lesson_not_found"],
  ["a quiz id as a lesson", `${AI}/lessons/quiz-decks`, "lesson_not_found"],
  ["a guessed file", `${LESSON}/files/answers`, "file_not_found"],
  [
    "a file of another course",
    `${course("LAW2601-201")}/lessons/${lawLesson}/files/transcript`,
    "file_not_found",
  ],
  ["a guessed quiz", `${AI}/quizzes/quiz-99`, "quiz_not_found"],
  ["a lesson id as a quiz", `${AI}/quizzes/building-the-slides`, "quiz_not_found"],
  ["a quiz of another course", `${course("LAW2601-201")}/quizzes/quiz-decks`, "quiz_not_found"],
])("does not serve %s", async (_, path, code) => {
  expect(await as("student", "GET", path)).toEqual({ status: 404, body: { code } });
});

it("never takes another student's, quiz's or course's attempt", async () => {
  const attempt = await start("student");
  const final = `${course("IT2601-201")}/quizzes/${stepsOf("IT2601-201").at(-1)!.id}`;
  const otherQuiz = `${AI}/quizzes/${stepsOf("AI2601-201").find((s) => s.kind === "quiz" && s.id !== "quiz-decks" && s.id !== "final-quiz")!.id}`;
  const answers = rightAnswers("AI2601-201", "quiz-decks");
  for (const [who, quiz, id] of [
    ["phan.sreyneang", QUIZ, attempt],
    ["student", otherQuiz, attempt],
    ["student", final, attempt],
    ["student", QUIZ, crypto.randomUUID()],
  ] as const)
    for (const [method, path] of [
      ["PUT", `${quiz}/attempts/${id}`],
      ["POST", `${quiz}/attempts/${id}/submit`],
    ] as const)
      expect({ who, path, ...(await as(who, method, path, { answers })) }).toEqual({
        who,
        path,
        status: 404,
        body: { code: "attempt_not_found" },
      });
  // It is still untouched for its owner.
  expect((await as<OnlineQuiz>("student", "GET", QUIZ)).body.attempt).toMatchObject({
    id: attempt,
    answers: {},
  });
});

/** Every property name in an answer, however deep. */
function keysOf(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
}

it("sends no right answer and no video link before a submit", async () => {
  const attempt = await start("student");
  await as("student", "PUT", `${QUIZ}/attempts/${attempt}`, { answers: { q1: ["o1"] } });
  for (const path of [AI, LESSON, QUIZ, "/me/online-courses", "/me/learning"]) {
    const { status, body } = await as("student", "GET", path);
    expect(status, path).toBe(200);
    expect(
      keysOf(body).filter((k) => /^(right|answer|lookAgain|review|.*videoUrl|.*token)$/i.test(k)),
      path,
    ).toEqual([]);
  }
  expect((await as<OnlineQuiz>("student", "GET", QUIZ)).body.result).toBeNull();
});

describe("what the client sends cannot pay or pass", () => {
  const fake = { priceCents: 0, totalCents: 0, amountCents: 0, status: "paid", paid: true };
  const look = async (payToken: string) =>
    (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${payToken}`)).body.order;

  it("prices a course order by itself, and opens nothing", async () => {
    const { status, body } = await as<{ payToken: string }>("empty", "POST", `${TAX}/order`, {
      ...fake,
      courseCode: "AI2601-201",
      paymentStatus: "paid",
    });
    expect(status).toBe(201);
    expect(await look(body.payToken)).toMatchObject({
      courseCode: "TAX2601-101",
      paymentStatus: "pending",
      quote: { totalCents: 2200 },
    });
    await callApi(null, "POST", "/payments", {
      ...fake,
      payToken: body.payToken,
      method: "khqr",
    });
    expect((await look(body.payToken)).paymentStatus).toBe("pending");
    expect((await as<OnlineCourse>("empty", "GET", TAX)).body.access).toEqual([]);
  });

  it("prices a pass order by itself", async () => {
    const { body } = await as<{ payToken: string }>("empty", "POST", "/me/learning-pass/order", {
      ...fake,
      courseCode: "TAX2601-101",
    });
    expect(await look(body.payToken)).toMatchObject({
      courseCode: null,
      paymentStatus: "pending",
      quote: { totalCents: 1200 },
    });
  });

  it("ignores a claimed result of a lesson or a quiz", async () => {
    const lesson = `${AI}/lessons/collecting-responses`;
    await as("student", "GET", lesson);
    expect(
      await as("student", "PUT", `${lesson}/progress`, {
        positionSeconds: 0,
        played: [],
        done: true,
        watchedSeconds: 9999,
      }),
    ).toEqual({ status: 200, body: { done: false, watchedSeconds: 0 } });

    const attempt = await start("student");
    const answers = Object.fromEntries(
      Object.keys(rightAnswers("AI2601-201", "quiz-decks")).map((id) => [id, ["o4"]]),
    );
    const { body } = await as<OnlineQuiz>("student", "POST", `${QUIZ}/attempts/${attempt}/submit`, {
      answers,
      passed: true,
      right: 5,
      passMark: 0,
    });
    expect(body).toMatchObject({ state: "open", result: { passed: false, passMark: 4 } });
  });
});

describe("the certificate PDF", () => {
  const pdf = (number: string) => `/certificates/${number}/pdf`;

  it.each([
    [null, "CERT-2026-00012", 401, "unauthorized"],
    ["trainer", "CERT-2026-00012", 403, "forbidden"],
    ["finance", "CERT-2026-00012", 403, "forbidden"],
    ["revoked", "CERT-2026-00012", 404, "certificate_not_found"],
    ["refunded", "CERT-2026-00012", 404, "certificate_not_found"],
    ["student", "CERT-2026-99999", 404, "certificate_not_found"],
    ["student", "CMP-2026-000002", 404, "certificate_not_found"],
  ] as const)("refuses %s the file %s", async (who, number, status, code) => {
    expect(await as(who, "GET", pdf(number))).toEqual({ status, body: { code } });
  });

  it("is only for the student who earned it", async () => {
    const issued = await callApi<{ certificates: { number: string }[] }>(
      "admin",
      "POST",
      "/admin/certificates",
      { references: ["CMP-2026-000002"] },
    );
    const { number } = issued.body.certificates[0]!;
    expect((await as("waiting", "GET", pdf(number))).status).toBe(200);
    expect(await as("student", "GET", pdf(number))).toEqual({
      status: 404,
      body: { code: "certificate_not_found" },
    });
  });
});
