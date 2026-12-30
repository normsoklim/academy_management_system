import type { OnlineLesson } from "@/features/learning/api";

import type { StudioCourseDetail } from "./api";

/** One step of the draft as a student with access would get it; the first step when none is named. */
export function previewLesson(course: StudioCourseDetail, stepId: string | null): OnlineLesson {
  // An empty module cannot be published, so a student never meets one.
  const modules = course.modules.filter((m) => m.steps.length);
  const steps = modules.flatMap((m) => m.steps);
  const step = steps.find((s) => s.id === stepId) ?? steps[0]!;
  return {
    code: course.code,
    courseTitle: course.title,
    id: step.id,
    title: step.title,
    description: null,
    moduleNumber: modules.findIndex((m) => m.steps.includes(step)) + 1,
    durationSeconds: step.durationSeconds,
    captions: course.captions.filter((c) => !step.missingCaptions.includes(c)),
    state: "open",
    positionSeconds: 0,
    watchedSeconds: 0,
    requiredSeconds: Math.ceil((step.durationSeconds * course.rules.watchedPercent) / 100),
    files: step.files,
    syllabus: modules.map((m) => ({
      title: m.title,
      steps: m.steps.map(({ id, kind, title, durationSeconds }) => ({
        id,
        kind,
        title,
        durationSeconds,
        questions: kind === "quiz" ? (course.quizzes[id]?.length ?? 0) : null,
        // Every step opens, also the final quiz that a student has to earn.
        state: "open",
      })),
    })),
  };
}
