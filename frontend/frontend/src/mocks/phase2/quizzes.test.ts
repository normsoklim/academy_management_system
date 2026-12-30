import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { MyLearning, OnlineCourse, OnlineLesson, OnlineQuiz } from "@/features/learning/api";
import { catalog } from "@/features/learning/data";

import { questionsOf } from "./quiz-questions";
import { callApi, stubStores } from "./test-api";

beforeEach(() => {
  stubStores();
  // 16:30 in Phnom Penh.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T09:30:00Z") });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const COURSE = "/me/online-courses/AI2601-201";
const DECKS = `${COURSE}/quizzes/quiz-decks`;
const call = <T = OnlineQuiz>(
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: object,
  name = "student",
) =>
  callApi<T>("student", method, path, body, {
    cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
  });
const start = async (path = DECKS, name?: string) =>
  (await call("POST", `${path}/attempts`, undefined, name)).body.attempt!;

const ai = catalog.find((c) => c.code === "AI2601-201")!;
/** Answers with the first `wrong` questions wrong. */
function answersTo(id: string, wrong = 0) {
  const step = ai.syllabus.flatMap((m) => m.steps).find((s) => s.id === id)!;
  return Object.fromEntries(
    questionsOf(step).map((q, i) => [
      q.id,
      i < wrong ? [q.options.find((o) => !q.right.includes(o.id))!.id] : q.right,
    ]),
  );
}
const submit = (attemptId: string, answers: object, path = DECKS, name?: string) =>
  call("POST", `${path}/attempts/${attemptId}/submit`, { answers }, name);

it("never sends the right answers while a try is open", async () => {
  const { body } = await call("POST", `${DECKS}/attempts`);
  expect(body.attempt!.questions).toHaveLength(5);
  for (const q of body.attempt!.questions)
    expect(Object.keys(q).sort()).toEqual(["id", "kind", "options", "text"]);
  expect(body.result).toBeNull();
  // Starting twice, also at once, gives the same try.
  const again = await Promise.all([start(), start()]);
  expect(again.map((a) => a.id)).toEqual([body.attempt!.id, body.attempt!.id]);
});

it("keeps the answers, and names only the topic of a wrong one", async () => {
  const { id } = await start();
  expect((await call("PUT", `${DECKS}/attempts/${id}`, { answers: { q1: ["o2"] } })).status).toBe(
    204,
  );
  expect((await call("GET", DECKS)).body.attempt!.answers).toEqual({ q1: ["o2"] });
  const { result, triesLeft, state } = (await submit(id, answersTo("quiz-decks", 2))).body;
  expect({ triesLeft, state }).toEqual({ triesLeft: 2, state: "open" });
  expect(result).toMatchObject({ right: 3, passed: false });
  expect(result!.review![0]).toMatchObject({
    right: false,
    answer: null,
    lookAgain: "One idea per slide, from Building the slides",
  });
  expect(result!.review![4]).toMatchObject({
    right: true,
    answer: ["Before asking for any slides"],
  });
});

it("counts a try once, and refuses other answers to a closed one", async () => {
  const { id } = await start();
  const wrong = answersTo("quiz-decks", 5);
  const [a, b] = await Promise.all([submit(id, wrong), submit(id, wrong)]);
  expect(a.body.result).toEqual(b.body.result);
  expect(b.body.triesLeft).toBe(2);
  expect(await submit(id, answersTo("quiz-decks"))).toMatchObject({
    status: 409,
    body: { code: "attempt_closed" },
  });
  expect((await call("PUT", `${DECKS}/attempts/${id}`, { answers: {} })).status).toBe(409);
  // Passing later shows nothing new through the old try.
  await submit((await start()).id, answersTo("quiz-decks"));
  expect((await submit(id, wrong)).body.result!.review!.every((r) => r.answer === null)).toBe(true);
});

it("gives three tries a day, by the clock of Phnom Penh", async () => {
  for (let n = 0; n < 3; n++) await submit((await start()).id, answersTo("quiz-decks", 2));
  expect((await call("GET", DECKS)).body).toMatchObject({
    triesLeft: 0,
    nextTryAt: "2026-12-25T17:00:00.000Z",
  });
  vi.setSystemTime(new Date("2026-12-25T16:59:59Z"));
  expect(await call("POST", `${DECKS}/attempts`)).toMatchObject({
    status: 409,
    body: { code: "no_tries_left" },
  });
  vi.setSystemTime(new Date("2026-12-25T17:00:00Z"));
  expect((await call("POST", `${DECKS}/attempts`)).body).toMatchObject({
    triesLeft: 3,
    nextTryAt: null,
  });
});

it("refuses answers that do not fit, without using a try", async () => {
  const { id } = await start();
  const right = answersTo("quiz-decks");
  for (const answers of [
    {},
    { ...right, q1: [] },
    { ...right, q1: ["o1", "o2"] },
    { ...right, q1: ["o9"] },
    { ...right, q9: ["o1"] },
  ])
    expect((await submit(id, answers)).status).toBe(400);
  expect((await call("GET", DECKS)).body.triesLeft).toBe(3);
  expect((await submit("nope", right)).status).toBe(404);
  // A try belongs to one student and one quiz.
  expect((await submit(id, right, DECKS, "phan.sreyneang")).status).toBe(404);
  expect((await call("GET", `${COURSE}/quizzes/building-the-slides`)).status).toBe(404);
  expect((await call("GET", DECKS, undefined, "revoked")).body).toEqual({ code: "no_access" });
});

const learned = async () =>
  (await call<MyLearning>("GET", "/me/learning")).body.courses.find((c) => c.code === ai.code)!;

/** Finishes every step but the final quiz. */
async function finishTheRest() {
  const steps = (await call<OnlineCourse>("GET", COURSE)).body.syllabus.flatMap((m) => m.steps);
  for (const step of steps.filter((s) => s.state === "open")) {
    if (step.kind === "quiz") {
      const path = `${COURSE}/quizzes/${step.id}`;
      await submit((await start(path)).id, answersTo(step.id), path);
      continue;
    }
    const path = `${COURSE}/lessons/${step.id}`;
    await call<OnlineLesson>("GET", path);
    vi.setSystemTime(Date.now() + step.durationSeconds * 1000);
    await call("PUT", `${path}/progress`, {
      positionSeconds: step.durationSeconds,
      played: [[0, step.durationSeconds]],
    });
  }
}

it("completes the course only after the final quiz, which opens last", async () => {
  const final = `${COURSE}/quizzes/final-quiz`;
  for (const path of [final, `${final}/attempts`])
    expect(await call(path === final ? "GET" : "POST", path)).toMatchObject({
      status: 403,
      body: { code: "quiz_locked" },
    });
  await finishTheRest();
  expect(await learned()).toMatchObject({
    completedAt: null,
    certificate: { finalQuiz: "open", status: "not_ready", quizzesPassed: 3 },
  });

  const failed = await submit((await start(final)).id, answersTo("final-quiz", 3), final);
  expect(failed.body.result).toMatchObject({ right: 7, passed: false, review: null });
  expect((await learned()).completedAt).toBeNull();

  const passed = await submit((await start(final)).id, answersTo("final-quiz", 2), final);
  expect(passed.body).toMatchObject({ state: "done", result: { right: 8, passed: true } });
  // Two options are right in question 2: only one of them, or a wrong one, is not enough.
  expect(passed.body.result!.review![1]).toMatchObject({
    right: false,
    answer: ["A right answer", "Another right answer"],
  });
  expect(await learned()).toMatchObject({
    completedAt: passed.body.result!.submittedAt,
    next: null,
    certificate: { finalQuiz: "passed", status: "awaiting_approval" },
  });
  expect(await call("POST", `${final}/attempts`)).toMatchObject({
    status: 409,
    body: { code: "already_passed" },
  });
});

it.each([
  ["a subset", ["o1"]],
  ["a superset", ["o1", "o2", "o3"]],
])("marks %s of the right options wrong", async (_, q2) => {
  await finishTheRest();
  const final = `${COURSE}/quizzes/final-quiz`;
  const answers = { ...answersTo("final-quiz"), q2 };
  const { body } = await submit((await start(final)).id, answers, final);
  expect(body.result!.right).toBe(9);
});
