import type { LearningCourse, LearningStep } from "./api";

export const countSteps = (modules: LearningCourse["modules"]) => ({
  done: modules.reduce((sum, m) => sum + m.stepsDone, 0),
  total: modules.reduce((sum, m) => sum + m.steps, 0),
});

export const stepHref = (code: string, step: Pick<LearningStep, "id" | "kind">) =>
  `/learn/courses/${code}/${step.kind === "quiz" ? "quizzes" : "lessons"}/${step.id}`;

/** Anything done, or a first lesson stopped halfway. */
export const isStarted = (course: Pick<LearningCourse, "modules" | "next">) =>
  countSteps(course.modules).done > 0 || (course.next?.positionSeconds ?? 0) > 0;
