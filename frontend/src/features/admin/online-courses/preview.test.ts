import { expect, it } from "vitest";

import type { DraftStep, StudioCourseDetail } from "./api";
import { previewLesson } from "./preview";

const step = (id: string, over: Partial<DraftStep> = {}): DraftStep => ({
  id,
  kind: "lesson",
  title: id,
  durationSeconds: 100,
  final: false,
  free: false,
  video: { status: "ready", percent: 100 },
  missingCaptions: [],
  files: [],
  ...over,
});
const course = {
  code: "X",
  title: "Course",
  captions: ["en"],
  rules: { watchedPercent: 90 },
  modules: [
    { id: "empty", title: "Empty", steps: [] },
    { id: "a", title: "A", steps: [step("one"), step("two", { missingCaptions: ["en"] })] },
    { id: "b", title: "B", steps: [step("final", { kind: "quiz", final: true })] },
  ],
  quizzes: { final: [{ id: "q", right: ["secret"] }] },
} as unknown as StudioCourseDetail;

it("shows a step of the draft as a student with access gets it", () => {
  const lesson = previewLesson(course, "two");
  expect(lesson).toMatchObject({ id: "two", moduleNumber: 1, captions: [], requiredSeconds: 90 });
  expect(lesson.syllabus.map((m) => m.title)).toEqual(["A", "B"]);
  expect(lesson.syllabus.flatMap((m) => m.steps.map((s) => s.state))).toEqual(
    Array(3).fill("open"),
  );
  expect(JSON.stringify(lesson)).not.toContain("secret");
});

it("starts at the first step when the address names none or an unknown one", () => {
  expect(previewLesson(course, null).id).toBe("one");
  expect(previewLesson(course, "gone").id).toBe("one");
});
