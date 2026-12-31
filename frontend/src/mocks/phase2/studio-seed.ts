import type {
  CourseRules,
  DraftStep,
  StudioCourse,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";
import { catalog, type CatalogCourse } from "@/features/learning/data";

import { catalogFiles, rulesOf } from "./published";
import { questionsOf } from "./quiz-questions";

// What the course studio has on top of the catalog, as in the LMS design.
export type StoredStep = Omit<DraftStep, "free"> & {
  /** When the video was added. */ addedAt?: string;
};
export type StoredCourse = Pick<StudioCourse, "code" | "state" | "submitted" | "sentBack"> & {
  version: number;
  modules: { id: string; title: string; steps: StoredStep[] }[];
  quizzes: StudioCourseDetail["quizzes"];
  rules: CourseRules;
  /** The free lesson someone chose in the draft. Without it the published one stays. */
  freeId?: string;
};

export const numbers: Record<string, { learners: number; finished: number }> = {
  "AI2601-201": { learners: 64, finished: 17 },
  "LAW2601-201": { learners: 41, finished: 12 },
  "TAX2601-101": { learners: 22, finished: 5 },
  "HR2601-201": { learners: 58, finished: 21 },
  "IT2601-201": { learners: 96, finished: 61 },
  "BUS2601-201": { learners: 37, finished: 9 },
};

/** Sample average days from the first activity to the end of the course. */
export const daysToFinish: Record<string, number> = {
  "AI2601-201": 19,
  "LAW2601-201": 23,
  "TAX2601-101": 16,
  "HR2601-201": 21,
  "IT2601-201": 12,
  "BUS2601-201": 27,
};

function seedStep(course: CatalogCourse, step: CatalogCourse["syllabus"][number]["steps"][number]) {
  const lesson = step.kind === "lesson";
  const ai = course.code === "AI2601-201";
  return {
    id: step.id,
    kind: step.kind,
    title: step.title,
    durationSeconds: step.durationSeconds,
    final: step.id === course.syllabus.at(-1)!.steps.at(-1)!.id,
    video: lesson
      ? ai && step.id === "reviewing-before-you-send"
        ? { status: "processing" as const, percent: 64 }
        : { status: "ready" as const, percent: 100 }
      : null,
    missingCaptions: [],
    files: catalogFiles[step.id] ?? [],
  };
}

/** Every course as in the catalog: what learners see until a change is approved. */
export const originals: StoredCourse[] = catalog.map((course) => ({
  code: course.code,
  state:
    course.code === "AI2601-201" ? "editing" : course.code === "TAX2601-101" ? "in_review" : "live",
  submitted:
    course.code === "TAX2601-101"
      ? {
          at: "2026-12-24T09:00:00+07:00",
          by: course.trainer.name,
          note: "Module 2 has a new lesson video and one rewritten quiz question.",
        }
      : null,
  sentBack: null,
  version: 1,
  modules: course.syllabus.map((m, i) => ({
    id: `mod-${i + 1}`,
    title: m.title,
    steps: m.steps.map((s) => seedStep(course, s)),
  })),
  quizzes: Object.fromEntries(
    course.syllabus
      .flatMap((m) => m.steps)
      .filter((s) => s.kind === "quiz")
      .map((s) => [s.id, questionsOf(s)]),
  ),
  rules: rulesOf(course.code),
}));

/** The tax course waits for review with the changes its note names. */
function withTaxChanges(course: StoredCourse): StoredCourse {
  if (course.code !== "TAX2601-101") return course;
  const quiz = "quiz-record-keeping";
  return {
    ...course,
    modules: course.modules.map((m, i) =>
      i !== 1
        ? m
        : {
            ...m,
            steps: m.steps.toSpliced(2, 0, {
              ...m.steps[0]!,
              id: "how-long-to-keep-records",
              title: "How long to keep each record",
              durationSeconds: 435,
            }),
          },
    ),
    quizzes: {
      ...course.quizzes,
      [quiz]: course.quizzes[quiz]!.map((q, i) =>
        i ? q : { ...q, text: `${q.text} Choose the best answer.` },
      ),
    },
  };
}
/** The catalog promises English captions; the draft of the AI course lacks them for one lesson. */
function withCaptionGap(course: StoredCourse): StoredCourse {
  if (course.code !== "AI2601-201") return course;
  return {
    ...course,
    modules: course.modules.map((m) => ({
      ...m,
      steps: m.steps.map((s) =>
        s.id === "building-the-slides" ? { ...s, missingCaptions: ["en" as const] } : s,
      ),
    })),
  };
}
export const seedStudio = originals.map(withTaxChanges).map(withCaptionGap);
