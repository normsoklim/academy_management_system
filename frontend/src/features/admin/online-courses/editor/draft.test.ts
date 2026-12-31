import { describe, expect, it } from "vitest";

import type { DraftStep, StudioCourseDetail } from "../api";
import {
  addModule,
  addQuiz,
  chooseFree,
  fromCourse,
  isDirty,
  moduleIssues,
  moveStep,
  passCounts,
  removeStep,
  toRequest,
  validate,
} from "./draft";
import { MAX_VIDEO_BYTES, videoSchema } from "./schema";

const step = (id: string, extra: Partial<DraftStep> = {}): DraftStep => ({
  id,
  kind: "lesson",
  title: id,
  durationSeconds: 60,
  final: false,
  free: false,
  video: { status: "ready", percent: 100 },
  missingCaptions: [],
  files: [],
  ...extra,
});
const question = {
  id: "q1",
  kind: "single" as const,
  text: "Why?",
  options: [
    { id: "a", text: "A" },
    { id: "b", text: "B" },
  ],
  right: ["a"],
  lookAgain: null,
};
const course = {
  version: 3,
  modules: [
    {
      id: "m1",
      title: "One",
      steps: [step("s1"), step("s2"), step("f", { kind: "quiz", final: true, video: null })],
    },
  ],
  quizzes: { f: Array.from({ length: 5 }, () => question) },
  rules: {
    watchedPercent: 90,
    passPercent: 70,
    triesPerDay: 3,
    quizMinutes: null,
    approveCertificates: true,
  },
} as unknown as StudioCourseDetail;

describe("course draft", () => {
  it("moves steps but never past the final quiz", () => {
    const moved = moveStep(course.modules, "m1", "s2", -1);
    expect(moved[0]!.steps.map((s) => s.id)).toEqual(["s2", "s1", "f"]);
    expect(moveStep(course.modules, "m1", "s2", 1)).toBe(course.modules);
    expect(moveStep(course.modules, "m1", "f", -1)).toBe(course.modules);
    expect(isDirty({ ...fromCourse(course), modules: moved }, course)).toBe(true);
    expect(isDirty(fromCourse(course), course)).toBe(false);
  });

  it("builds the request and counts what to fix", () => {
    const draft = fromCourse(course);
    expect(toRequest(draft, 3).modules[0]!.steps.map((s) => s.id)).toEqual(["s1", "s2", "f"]);
    const [, added] = addModule(draft.modules, "new-1");
    expect(moduleIssues(added!, {})).toBe(2);
    expect(moduleIssues(draft.modules[0]!, draft.quizzes)).toBe(0);
  });

  it("has one free lesson, and choosing another is an unsaved change", () => {
    const start = { ...fromCourse(course), modules: chooseFree(course.modules, "s1") };
    const next = { ...start, modules: chooseFree(start.modules, "s2") };
    expect(toRequest(fromCourse(course), 3).freeLessonId).toBeNull();
    expect(toRequest(next, 3).freeLessonId).toBe("s2");
    expect(isDirty(next, { ...course, modules: start.modules })).toBe(true);
  });

  it("adds and removes a quiz and keeps the final quiz last", () => {
    const start = { ...fromCourse(course), modules: addModule(course.modules, "m2") };
    const ids = (draft: typeof start) => draft.modules.map((m) => m.steps.map((s) => s.id));
    expect(ids(addQuiz(start, "m1", "new-q"))).toEqual([["s1", "s2", "new-q", "f"], []]);
    const added = addQuiz(start, "m2", "new-q");
    expect(ids(added)).toEqual([
      ["s1", "s2"],
      ["new-q", "f"],
    ]);
    expect(validate(added)).toEqual({
      "modules.1.title": "titleRequired",
      "modules.1.steps.0.title": "titleRequired",
    });
    const removed = removeStep(added, "new-q");
    expect(ids(removed)).toEqual([["s1", "s2"], ["f"]]);
    expect(Object.keys(removed.quizzes)).toEqual(["f"]);
  });

  it("validates like the server", () => {
    const bad = { ...question, right: ["a", "b"] };
    expect(validate({ ...fromCourse(course), quizzes: { f: [bad] } })).toEqual({
      "quizzes.f.0.right": "rightOne",
    });
  });

  it("rounds the pass count up", () => {
    expect(passCounts(fromCourse(course))[0]).toMatchObject({ need: 4, total: 5 });
  });

  it("checks the video file", () => {
    const file = (name: string, size: number) => {
      const f = new File(["x"], name);
      Object.defineProperty(f, "size", { value: size });
      return videoSchema.safeParse({ file: f, title: "T" }).error?.issues[0]?.message;
    };
    expect(file("a.MOV", MAX_VIDEO_BYTES)).toBeUndefined();
    expect(file("a.mp4", MAX_VIDEO_BYTES + 1)).toBe("videoSize");
    expect(file("a.avi", 1)).toBe("videoType");
  });
});
