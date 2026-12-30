import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { MyLearning, OnlineCourse, OnlineLesson, OnlineQuiz } from "@/features/learning/api";
import { catalog } from "@/features/learning/data";

import { certificateStore } from "./certificates";
import { completionStore } from "./lms-certificates";
import { publish, rulesOf } from "./published";
import { questionsOf } from "./quiz-questions";
import { closeExpired, triesStore } from "./quizzes";
import { originals } from "./studio-seed";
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

const FINAL = `${COURSE}/quizzes/final-quiz`;
const LIMIT_MS = 20 * 60_000;
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const save = (id: string, answers: object, path = DECKS) =>
  call("PUT", `${path}/attempts/${id}`, { answers });
/** The course as learners have it, ready to publish with a change. */
function versionNow() {
  const { modules, quizzes } = structuredClone(originals.find((c) => c.code === ai.code)!);
  return {
    modules: modules.map((m) => ({
      ...m,
      steps: m.steps.map((step) => ({ ...step, free: false })),
    })),
    quizzes,
    rules: rulesOf(ai.code),
  };
}
const certificates = async () =>
  (await certificateStore.read()).filter((c) => c.online?.email === "student@example.com");

it("counts the seconds down, rounded up", async () => {
  expect((await call("GET", DECKS)).body).toMatchObject({ minutes: 20, attempt: null });
  expect((await start()).secondsLeft).toBe(1200);
  later(500);
  expect((await call("GET", DECKS)).body.attempt!.secondsLeft).toBe(1200);
  later(LIMIT_MS - 1000);
  expect((await call("GET", DECKS)).body.attempt!.secondsLeft).toBe(1);
});

it("hands a try in at its end with the answers saved, on the day it ended", async () => {
  vi.setSystemTime(new Date("2026-12-25T16:50:00Z"));
  const { id } = await start();
  const some = { q1: answersTo("quiz-decks").q1! };
  await save(id, some);
  later(LIMIT_MS);
  expect((await save(id, answersTo("quiz-decks"))).body).toEqual({ code: "attempt_closed" });
  expect((await submit(id, answersTo("quiz-decks"))).body).toEqual({ code: "attempt_closed" });
  later(60_000);
  expect((await call("GET", DECKS)).body).toMatchObject({
    attempt: null,
    triesLeft: 2,
    result: { right: 1, passed: false, timedOut: true, submittedAt: "2026-12-25T17:10:00.000Z" },
  });
  expect((await submit(id, answersTo("quiz-decks"))).body).toEqual({ code: "attempt_closed" });
});

it("keeps the time a try started with, and gives an old try no limit", async () => {
  const { id } = await start();
  await publish("AI2601-201", {
    ...versionNow(),
    rules: { ...rulesOf("AI2601-201"), quizMinutes: 10 },
  });
  later(LIMIT_MS - 1000);
  expect((await call("GET", DECKS)).body).toMatchObject({
    minutes: 20,
    attempt: { id, secondsLeft: 1 },
  });

  const store = triesStore("student@example.com");
  const all = await store.read();
  delete all["AI2601-201/quiz-decks"]![0]!.minutes;
  delete all["AI2601-201/quiz-decks"]![0]!.endsAt;
  await store.write(all);
  later(LIMIT_MS);
  expect((await call("GET", DECKS)).body).toMatchObject({
    minutes: null,
    attempt: { id, secondsLeft: null },
  });
  expect((await submit(id, answersTo("quiz-decks"))).body.result!.timedOut).toBe(false);
});

it.each([true, false])(
  "completes the course once when a timed-out final try passes, approval %s",
  async (approve) => {
    if (!approve)
      await publish("AI2601-201", {
        ...versionNow(),
        rules: { ...rulesOf("AI2601-201"), approveCertificates: false },
      });
    await finishTheRest();
    const { id } = await start(FINAL);
    await save(id, answersTo("final-quiz", 2), FINAL);
    later(LIMIT_MS);
    const [a, b] = await Promise.all([learned(), learned()]);
    for (const course of [a, b])
      expect(course.certificate.status).toBe(approve ? "awaiting_approval" : "issued");
    await learned();
    const done = (await completionStore.read()).filter(
      (c) => c.online.email === "student@example.com",
    );
    expect(done).toHaveLength(1);
    expect(await certificates()).toHaveLength(approve ? 0 : 1);
  },
);

it("voids a timed-out final try when a new step locks it", async () => {
  await finishTheRest();
  const { id } = await start(FINAL);
  await save(id, answersTo("final-quiz"), FINAL);
  const version = versionNow();
  const first = version.modules[0]!.steps[0]!;
  version.modules[0]!.steps.push({ ...first, id: "new-lesson" });
  await publish("AI2601-201", version);
  later(LIMIT_MS);
  expect((await learned()).completedAt).toBeNull();
  expect((await triesStore("student@example.com").read())["AI2601-201/final-quiz"]).toBeUndefined();
});

it("voids a try that runs out after access was taken away", async () => {
  await start();
  const revoked = triesStore("revoked@example.com");
  await revoked.write(await triesStore("student@example.com").read());
  later(LIMIT_MS);
  await call("GET", "/me/learning", undefined, "revoked");
  expect(await revoked.read()).toEqual({});
});

it("closes tries in the order they ended, so a quiz that passed first opens the final quiz", () => {
  const attempt = (id: string, endsAt: string) => ({
    id,
    questions: [],
    passMark: 0,
    answers: {},
    submittedAt: null,
    endsAt,
  });
  const all = {
    "c/final": [attempt("b", "2026-12-25T09:20:00.000Z")],
    "c/quiz": [attempt("a", "2026-12-25T09:10:00.000Z")],
  };
  const now = closeExpired(
    all,
    (key, _, closed) => key === "c/quiz" || Boolean(closed["c/quiz"]![0]!.submittedAt),
  );
  expect(now["c/final"]![0]).toMatchObject({
    timedOut: true,
    submittedAt: all["c/final"][0]!.endsAt,
  });
});
