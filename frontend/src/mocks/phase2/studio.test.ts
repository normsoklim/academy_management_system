import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CourseDraft,
  CourseResults,
  ListedCourse,
  StudioCourse,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";
import { freeLesson } from "@/features/admin/online-courses/editor/draft";
import type { OnlineCourse, OnlineLesson, OnlineQuiz } from "@/features/learning/api";

import { auditStore } from "./store";
import { numbers } from "./studio-seed";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Answer = { course: StudioCourseDetail; code?: string; errors?: Record<string, string> };
const AI = "/online-courses/AI2601-201";
const LAW = "/online-courses/LAW2601-201";
const TAX = "/online-courses/TAX2601-101";

const get = async (path: string) => (await callApi<Answer>("admin", "GET", path)).body.course;
const draftOf = (c: StudioCourseDetail): CourseDraft => ({
  version: c.version,
  modules: c.modules.map((m) => ({
    id: m.id,
    title: m.title,
    steps: m.steps.map(({ id, title, files }) => ({ id, title, files })),
  })),
  quizzes: c.quizzes,
  rules: c.rules,
  freeLessonId: freeLesson(c)?.id ?? null,
});
const put = (path: string, draft: CourseDraft, as: "trainer" | "admin" = "trainer") =>
  callApi<Answer>(as, "PUT", `${path}/draft`, draft);
const video = (version: number, over: object = {}) =>
  callApi<Answer & { uploadUrl: string }>("admin", "POST", `${LAW}/videos`, {
    version,
    moduleId: "mod-3",
    title: "Signing online",
    fileName: "a.mp4",
    contentType: "video/mp4",
    size: 1000,
    ...over,
  });
const submit = (path: string, version: number, note = "New video") =>
  callApi<Answer>("admin", "POST", `${path}/submit`, { version, note });

describe("course studio mocks", () => {
  it("keeps a lesson done that a lower rule finished, when the rule goes up again", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
    const mine = "/me/online-courses/LAW2601-201";
    const lesson = `${mine}/lessons/what-makes-a-contract`;
    const state = async () =>
      (await callApi<OnlineCourse>("student", "GET", mine)).body.syllabus[0]!.steps[0]!.state;
    const { body } = await callApi<{ durationSeconds: number }>("student", "GET", lesson);
    vi.setSystemTime(Date.now() + 700_000);
    const played = [[0, Math.ceil(body.durationSeconds * 0.85)]];
    await callApi("student", "PUT", `${lesson}/progress`, { positionSeconds: 0, played });
    expect(await state()).toBe("open");
    for (const [watchedPercent, expected] of [
      [100, "open"],
      [80, "done"],
      [100, "done"],
    ] as const) {
      vi.setSystemTime(Date.now() + 1000);
      const draft = draftOf(await get(LAW));
      draft.rules = { ...draft.rules, watchedPercent };
      const { version } = (await put(LAW, draft, "admin")).body.course;
      await submit(LAW, version);
      const review = await callApi("admin", "POST", `${LAW}/review`, {
        version,
        decision: "approve",
      });
      expect(review.status).toBe(200);
      expect(await state()).toBe(expected);
    }
  }, 20_000);

  it("keeps roles out and a trainer to their own courses", async () => {
    for (const as of [null, "student", "finance"] as const)
      expect((await callApi(as, "GET", "/online-courses")).status).toBe(as ? 403 : 401);
    const list = async (as: "trainer" | "coordinator") =>
      (await callApi<{ courses: StudioCourse[] }>(as, "GET", "/online-courses")).body.courses;
    expect((await list("trainer")).map((c) => c.code)).toEqual(["AI2601-201"]);
    expect(await list("coordinator")).toHaveLength(6);
    expect((await callApi("trainer", "GET", LAW)).status).toBe(404);
    expect((await callApi("trainer", "GET", `${LAW}/results`)).status).toBe(404);
    const review = await callApi("trainer", "POST", `${TAX}/review`, { decision: "approve" });
    expect(review.status).toBe(403);
  });

  it("saves a draft once per version and locks it while in review", async () => {
    const course = await get(AI);
    const draft = draftOf(course);
    draft.modules.splice(3, 0, { id: "new-1", title: "Extra", steps: [] });
    const saved = await put(AI, draft);
    expect(saved.body.course.version).toBe(course.version + 1);
    expect(saved.body.course.modules[3]!.id).toMatch(/^mod-/);
    expect((await put(AI, draft)).body.code).toBe("version_conflict");
    const tax = draftOf(await get(TAX));
    expect((await put(TAX, tax, "admin")).body.code).toBe("in_review");
  });

  it("refuses a decision on a version the reviewer did not read, and a quiz with no questions", async () => {
    const { version } = await get(TAX);
    const review = (body: object) => callApi<Answer>("admin", "POST", `${TAX}/review`, body);
    await review({ version, decision: "send_back", comment: "Fix the title" });
    const saved = (await put(TAX, draftOf(await get(TAX)), "admin")).body.course;
    await submit(TAX, saved.version);
    expect((await review({ version, decision: "approve" })).body.code).toBe("version_conflict");

    const law = draftOf(await get(LAW));
    law.quizzes[Object.keys(law.quizzes)[0]!] = [];
    const empty = (await put(LAW, law, "admin")).body.course;
    expect((await submit(LAW, empty.version)).body.code).toBe("not_ready");
  });

  it("lets only one of two saves at once through", async () => {
    const draft = draftOf(await get(AI));
    const both = await Promise.all([put(AI, draft), put(AI, draft)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("validates questions and steps", async () => {
    const draft = draftOf(await get(AI));
    const [first, second] = draft.quizzes["quiz-decks"]!;
    first!.right = ["o1", "o2"];
    first!.text = " ";
    second!.options = second!.options.slice(0, 1);
    draft.modules[0]!.title = "x".repeat(121);
    draft.modules[0]!.steps[0]!.id = "made-up";
    expect((await put(AI, draft)).body.errors).toMatchObject({
      modules: "stepsInvalid",
      "modules.0.title": "titleTooLong",
      "quizzes.quiz-decks.0.text": "textRequired",
      "quizzes.quiz-decks.0.right": "rightOne",
      "quizzes.quiz-decks.1.options": "optionsCount",
      "quizzes.quiz-decks.1.right": "rightRequired",
    });
    const moved = draftOf(await get(AI));
    moved.modules[3]!.steps.reverse();
    expect((await put(AI, moved)).body.errors).toEqual({ modules: "finalNotLast" });
    // One answer must not count for two questions.
    const twice = draftOf(await get(AI));
    twice.quizzes["quiz-decks"]![1]!.id = twice.quizzes["quiz-decks"]![0]!.id;
    expect((await put(AI, twice)).body.errors).toEqual({ quizzes: "quizzesInvalid" });
  });

  it("checks the video and waits for it before review", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    expect((await video(1, { contentType: "video/webm" })).body.errors).toEqual({
      file: "videoType",
    });
    for (const size of [0, 4 * 1024 ** 3 + 1])
      expect((await video(1, { size })).body.errors).toEqual({ file: "videoSize" });
    expect((await video(1, { title: "" })).body.errors).toEqual({ title: "titleRequired" });

    const added = await video(1, { size: 4 * 1024 ** 3 });
    expect(added.status).toBe(201);
    const steps = added.body.course.modules[2]!.steps;
    expect(steps.at(-1)!.final).toBe(true);
    expect(steps.at(-2)!.video!.status).toBe("processing");
    expect((await submit(LAW, 2)).body.code).toBe("not_ready");
    vi.setSystemTime(Date.now() + 20_000);
    expect((await submit(LAW, 2)).body.course.state).toBe("in_review");
  });

  it("refuses a review request with nothing to review or a video still processing", async () => {
    expect((await submit(LAW, 1)).body.code).toBe("nothing_to_review");
    expect((await submit(AI, 1)).body.code).toBe("not_ready");
    expect((await submit(AI, 9)).body.code).toBe("version_conflict");
    expect((await submit(AI, 1, " ")).body.errors).toEqual({ note: "noteRequired" });
  });

  it("approves and sends back, with an audit entry", async () => {
    const review = (path: string, body: object) =>
      callApi<Answer>("coordinator", "POST", `${path}/review`, { version: 1, ...body });
    expect((await review(TAX, { decision: "send_back" })).body.errors).toEqual({
      comment: "commentRequired",
    });
    const back = await review(TAX, { decision: "send_back", comment: "Fix the date" });
    expect(back.body.course).toMatchObject({ state: "editing", submitted: null });
    expect(back.body.course.sentBack!.comment).toBe("Fix the date");
    expect((await review(TAX, { decision: "approve" })).body.code).toBe("invalid_status");

    const again = await submit(TAX, back.body.course.version);
    expect(again.body.course.sentBack).toBeNull();
    expect((await review(TAX, { decision: "approve" })).body.course.state).toBe("live");
    expect((await auditStore.read())[0]).toMatchObject({
      action: "online_course.approved",
      objectId: "TAX2601-101",
    });
  });

  it("shows only a reviewer what changes, against the last approved version", async () => {
    type List = { courses: ListedCourse[] };
    const changes = async (as: "admin" | "coordinator" | "trainer", code: string) =>
      (await callApi<List>(as, "GET", "/online-courses")).body.courses.find((c) => c.code === code)!
        .changes;
    expect((await changes("coordinator", "TAX2601-101")).map((c) => c.kind)).toEqual([
      "added",
      "question",
    ]);
    // The trainer's own course, in review. The video still being processed goes, or it cannot be sent.
    const own = draftOf(await get(AI));
    own.modules.forEach(
      (m) => (m.steps = m.steps.filter((s) => s.id !== "reviewing-before-you-send")),
    );
    const sent = (await put(AI, own)).body.course;
    expect((await submit(AI, sent.version)).status).toBe(200);
    expect(await changes("trainer", "AI2601-201")).toEqual([]);
    expect((await changes("admin", "AI2601-201")).map((c) => c.kind)).toEqual([
      "removed",
      "captions_missing",
    ]);
    const send = async (title: string) => {
      const draft = draftOf(await get(LAW));
      draft.modules[0]!.title = title;
      const { version } = (await put(LAW, draft, "admin")).body.course;
      expect(await changes("admin", "LAW2601-201")).toEqual([]);
      await submit(LAW, version);
      return version;
    };
    const version = await send("First");
    expect(await changes("admin", "LAW2601-201")).toMatchObject([{ title: "First" }]);
    await callApi("admin", "POST", `${LAW}/review`, { version, decision: "approve" });
    await send("Second");
    expect(await changes("admin", "LAW2601-201")).toEqual([
      { kind: "renamed", what: "module", from: "First", title: "Second" },
    ]);
  });

  it("adds and removes the files of a lesson, and learners get them once approved", async () => {
    const lessonId = "no-such-lesson";
    const before = await get(LAW);
    const target = before.modules[0]!.steps.filter((x) => x.kind === "lesson")[1]!;
    const MINE = `/me/online-courses/LAW2601-201/lessons/${target.id}`;
    const seen = async () => (await callApi<OnlineLesson>("student", "GET", MINE)).body.files;
    const add = (body: object, as: "admin" | "trainer" | "student" | "finance" = "admin") =>
      callApi<Answer>(as, "POST", `${LAW}/files`, {
        version: before.version,
        lessonId: target.id,
        title: " Checklist ",
        fileName: "list.PDF",
        size: 1000,
        ...body,
      });
    expect((await add({ fileName: "a.docm" })).body.errors).toEqual({ file: "fileType" });
    expect((await add({ size: 0 })).body.errors).toEqual({ file: "fileSize" });
    expect((await add({ size: 51 * 1024 ** 2 })).body.errors).toEqual({ file: "fileSize" });
    expect((await add({ title: "" })).body.errors).toEqual({ title: "titleRequired" });
    expect((await add({ lessonId })).status).toBe(404);
    expect((await add({ lessonId: "quiz-contract-basics" })).status).toBe(404);
    expect((await add({ version: 99 })).body.code).toBe("version_conflict");
    expect((await add({}, "trainer")).status).toBe(404);
    expect((await add({}, "student")).status).toBe(403);
    expect((await add({}, "finance")).status).toBe(403);

    let { course } = (await add({})).body;
    const filesNow = () =>
      course.modules.flatMap((m) => m.steps).find((x) => x.id === target.id)!.files;
    expect(filesNow()).toMatchObject([{ title: "Checklist", format: "pdf", sizeBytes: 1000 }]);
    const file = filesNow()[0]!;
    expect(await seen()).toEqual([]);
    expect((await callApi("student", "GET", `${MINE}/files/${file.id}`)).status).toBe(404);
    expect((await callApi("trainer", "GET", `${LAW}/files/${file.id}`)).status).toBe(404);
    expect((await callApi("student", "GET", `${LAW}/files/${file.id}`)).status).toBe(403);

    // A file nobody uploaded, or one of another lesson, cannot be slipped in with a save.
    const forged = draftOf(course);
    forged.modules[0]!.steps[0]!.files = [file];
    expect((await put(LAW, forged, "admin")).body.errors).toEqual({
      "modules.0.steps.0.files": "filesInvalid",
    });

    const approve = async () => {
      await submit(LAW, course.version);
      const { courses } = (
        await callApi<{ courses: ListedCourse[] }>("admin", "GET", "/online-courses")
      ).body;
      await callApi("admin", "POST", `${LAW}/review`, {
        version: course.version,
        decision: "approve",
      });
      return courses.find((c) => c.code === "LAW2601-201")!.changes;
    };
    const change = { kind: "file", lesson: target.title, title: "Checklist" };
    expect(await approve()).toEqual([{ ...change, change: "added" }]);
    expect(await seen()).toEqual([file]);

    const draft = draftOf(await get(LAW));
    draft.modules.forEach((m) => m.steps.forEach((x) => (x.files = [])));
    course = (await put(LAW, draft, "admin")).body.course;
    expect(await seen()).toEqual([file]);
    expect(await approve()).toEqual([{ ...change, change: "removed" }]);
    expect(await seen()).toEqual([]);
  });

  it("opens another lesson for free once the choice is approved, and then lets go of the old one", async () => {
    const newcomer = { cookie: "aa_access=1; aa_refresh=empty%40example.com" };
    const states = async () =>
      (
        await callApi<OnlineCourse>(
          "student",
          "GET",
          "/me/online-courses/LAW2601-201",
          undefined,
          newcomer,
        )
      ).body.syllabus
        .flatMap((m) => m.steps)
        .filter((s) => s.state === "free");
    const lesson = (id: string) =>
      callApi(
        "student",
        "GET",
        `/me/online-courses/LAW2601-201/lessons/${id}`,
        undefined,
        newcomer,
      );
    const [old, next] = (await get(LAW)).modules[0]!.steps;
    const draft = draftOf(await get(LAW));
    // Not a quiz, not a made-up step, and never none.
    for (const freeLessonId of ["quiz-contract-basics", "made-up", null])
      expect((await put(LAW, { ...draft, freeLessonId }, "admin")).body.errors).toEqual({
        freeLessonId: "freeInvalid",
      });

    const saved = (await put(LAW, { ...draft, freeLessonId: next!.id }, "admin")).body.course;
    expect(freeLesson(saved)!.id).toBe(next!.id);
    expect((await states()).map((s) => s.id)).toEqual([old!.id]);
    expect((await lesson(next!.id)).status).toBe(403);

    // Now the old one can go.
    const without = draftOf(saved);
    without.modules[0]!.steps = without.modules[0]!.steps.filter((s) => s.id !== old!.id);
    const { version } = (await put(LAW, without, "admin")).body.course;
    await submit(LAW, version);
    const { courses } = (
      await callApi<{ courses: ListedCourse[] }>("admin", "GET", "/online-courses")
    ).body;
    expect(courses.find((c) => c.code === "LAW2601-201")!.changes).toContainEqual({
      kind: "free_lesson",
      from: old!.title,
      title: next!.title,
    });
    await callApi("admin", "POST", `${LAW}/review`, { version, decision: "approve" });
    expect((await states()).map((s) => s.id)).toEqual([next!.id]);
    expect((await lesson(next!.id)).status).toBe(200);
    expect(freeLesson(await get(LAW))!.id).toBe(next!.id);
  });

  it("works out the results from the step numbers", async () => {
    const { body } = await callApi<{ results: CourseResults }>("trainer", "GET", `${AI}/results`);
    expect(body.results).toMatchObject({
      lessonsFinished: 495,
      quizPassPercent: 91,
      biggestDrop: { stepId: "building-the-slides", before: 41, after: 33 },
    });
    // A question that waits for review is not in the results yet.
    const tax = await callApi("admin", "GET", `${TAX}/results`);
    expect(JSON.stringify(tax.body)).not.toContain("Choose the best answer");
  });

  it("gives figures that agree with each other, in the list and on every results page", async () => {
    const list = async () =>
      (await callApi<{ courses: ListedCourse[] }>("admin", "GET", "/online-courses")).body.courses;
    const page = async (code: string) =>
      (await callApi<{ results: CourseResults }>("admin", "GET", `/online-courses/${code}/results`))
        .body.results;
    const courses = await list();
    expect(courses).toHaveLength(6);
    for (const course of courses) {
      const { quizzes, averageDaysToFinish, ...results } = await page(course.code);
      expect(averageDaysToFinish).toBeGreaterThan(0);
      for (const q of quizzes) {
        expect(q.attempts).toBeGreaterThanOrEqual(q.took);
        expect(q.took).toBeGreaterThanOrEqual(q.passed);
        expect(q.passed).toBeGreaterThanOrEqual(q.passedFirstTry);
        expect(q.averagePercent).toBeGreaterThanOrEqual(0);
        expect(q.averagePercent).toBeLessThanOrEqual(100);
      }
      const tries = quizzes.reduce((sum, q) => sum + q.attempts, 0);
      const points = quizzes.reduce((sum, q) => sum + q.attempts * q.averagePercent!, 0);
      expect(course.averageQuizPercent).toBe(Math.round(points / tries));
      expect(results.learners).toBe(course.learners);
      expect(await page(course.code)).toEqual({ ...results, quizzes, averageDaysToFinish });
    }
  });

  it("has no averages for a course without learners", async () => {
    const real = numbers["LAW2601-201"]!;
    numbers["LAW2601-201"] = { learners: 0, finished: 0 };
    try {
      const { results } = (
        await callApi<{ results: CourseResults }>("admin", "GET", `${LAW}/results`)
      ).body;
      expect(results.averageDaysToFinish).toBeNull();
      for (const q of results.quizzes)
        expect(q).toMatchObject({ took: 0, attempts: 0, averagePercent: null });
      expect((await get(LAW)).averageQuizPercent).toBeNull();
    } finally {
      numbers["LAW2601-201"] = real;
    }
  });

  it("shows learners a change only once it is approved, and takes nothing finished away", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
    const MINE = "/me/online-courses/LAW2601-201";
    const student = <T>(method: string, path: string, body?: unknown) =>
      callApi<T>("student", method, path, body);
    const seen = async () => (await student<OnlineCourse>("GET", MINE)).body.syllabus;
    // Finish the first lesson at 90%.
    const lesson = `${MINE}/lessons/what-makes-a-contract`;
    await student("GET", lesson);
    vi.setSystemTime(Date.now() + 700_000);
    await student("PUT", `${lesson}/progress`, { positionSeconds: 0, played: [[0, 570]] });
    const before = await seen();
    expect(before[0]!.steps[0]!.state).toBe("done");

    const draft = draftOf(await get(LAW));
    const [first, second] = draft.modules[0]!.steps;
    draft.modules[0]!.steps.splice(0, 2, second!, first!);
    draft.quizzes["quiz-contract-basics"]!.pop();
    draft.quizzes["quiz-contract-basics"]![0]!.text = "Who must sign?";
    draft.rules = {
      watchedPercent: 100,
      passPercent: 60,
      triesPerDay: null,
      quizMinutes: null,
      approveCertificates: true,
    };
    const saved = (await put(LAW, draft, "admin")).body.course;
    await submit(LAW, saved.version);
    expect(await seen()).toEqual(before);
    await callApi("admin", "POST", `${LAW}/review`, {
      version: saved.version,
      decision: "approve",
    });

    const [module] = await seen();
    expect(module!.steps.map((s) => s.id).slice(0, 2)).toEqual([second!.id, first!.id]);
    expect(module!.steps.map((s) => s.state).slice(0, 2)).toEqual(["open", "done"]);
    const quiz = (
      await student<OnlineQuiz>("POST", `${MINE}/quizzes/quiz-contract-basics/attempts`)
    ).body;
    expect(quiz).toMatchObject({
      questionCount: 4,
      passMark: 3,
      triesPerDay: null,
      triesLeft: null,
    });
    expect(quiz.attempt!.questions[0]!.text).toBe("Who must sign?");
    expect(JSON.stringify([quiz, await seen()])).not.toMatch(/"right"|missingCaptions/);
    // The free lesson is still the same one.
    const guest = await callApi<OnlineCourse>("student", "GET", MINE, undefined, {
      cookie: "aa_access=1; aa_refresh=empty%40example.com",
    });
    expect(guest.body.syllabus[0]!.steps[1]!.state).toBe("free");
  }, 20_000);

  it("renames and removes steps and adds a quiz, and learners see it once approved", async () => {
    const MINE = "/me/online-courses/LAW2601-201";
    const seen = async () =>
      (await callApi<OnlineCourse>("student", "GET", MINE)).body.syllabus.flatMap((m) => m.steps);
    const before = await seen();
    const draft = draftOf(await get(LAW));
    const quiz = "quiz-contract-basics";
    const [free, second] = draft.modules[0]!.steps;
    const question = draft.quizzes[quiz]![0]!;
    second!.title = " Signing well ";
    draft.modules[0]!.steps = draft.modules[0]!.steps.filter((s) => s.id !== quiz);
    delete draft.quizzes[quiz];
    draft.modules[0]!.steps.push({ id: "new-q", title: "Quick check", files: [] });
    draft.quizzes["new-q"] = [question];

    // The free lesson and the final quiz stay, and a quiz never comes without its questions.
    for (const id of [free!.id, before.at(-1)!.id]) {
      const without = structuredClone(draft);
      without.modules.forEach((m) => (m.steps = m.steps.filter((s) => s.id !== id)));
      delete without.quizzes[id];
      expect((await put(LAW, without, "admin")).body.errors).toMatchObject(
        id === free!.id ? { freeLessonId: "freeInvalid" } : { modules: "stepsInvalid" },
      );
    }
    const lost = structuredClone(draft);
    delete lost.quizzes["new-q"];
    expect((await put(LAW, lost, "admin")).body.errors).toEqual({ quizzes: "quizzesInvalid" });

    const saved = (await put(LAW, draft, "admin")).body.course;
    const added = saved.modules[0]!.steps.at(-1)!;
    expect(added).toMatchObject({ kind: "quiz", title: "Quick check", final: false });
    expect(added.id).toMatch(/^quiz-/);
    expect(saved.quizzes[added.id]).toEqual([question]);
    expect(saved.quizzes[quiz]).toBeUndefined();
    expect(await seen()).toEqual(before);

    await submit(LAW, saved.version);
    await callApi("admin", "POST", `${LAW}/review`, {
      version: saved.version,
      decision: "approve",
    });
    const after = await seen();
    expect(after.map((s) => s.id)).not.toContain(quiz);
    expect(after.map((s) => s.title)).toEqual(
      expect.arrayContaining(["Signing well", "Quick check"]),
    );
    expect((await callApi("student", "GET", `${MINE}/quizzes/${quiz}`)).status).toBe(404);
    const taken = await callApi<OnlineQuiz>(
      "student",
      "POST",
      `${MINE}/quizzes/${added.id}/attempts`,
    );
    expect(taken.body).toMatchObject({ questionCount: 1 });
  });
});
