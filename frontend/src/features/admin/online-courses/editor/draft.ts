import type {
  CourseDraft,
  DraftModule,
  DraftQuestion,
  DraftStep,
  StudioCourseDetail,
} from "../api";
import { draftSchema, type FieldError } from "./schema";

export type Draft = Pick<StudioCourseDetail, "modules" | "quizzes" | "rules">;

export const fromCourse = ({ modules, quizzes, rules }: StudioCourseDetail): Draft => ({
  modules,
  quizzes,
  rules,
});

export const toRequest = (draft: Draft, version: number): CourseDraft => ({
  version,
  modules: draft.modules.map((m) => ({
    id: m.id,
    title: m.title,
    steps: m.steps.map(({ id, title, files }) => ({
      id,
      title,
      files: files.map((f) => ({ id: f.id })),
    })),
  })),
  quizzes: draft.quizzes,
  rules: draft.rules,
  freeLessonId: freeLesson(draft)?.id ?? null,
});

export const freeLesson = ({ modules }: Pick<Draft, "modules">) =>
  modules.flatMap((m) => m.steps).find((s) => s.free);

/** Makes this the one lesson that opens without paying. */
export const chooseFree = (modules: DraftModule[], id: string): DraftModule[] =>
  modules.map((m) => ({ ...m, steps: m.steps.map((s) => ({ ...s, free: s.id === id })) }));

export const isDirty = (draft: Draft, course: StudioCourseDetail) =>
  JSON.stringify(toRequest(draft, 0)) !== JSON.stringify(toRequest(fromCourse(course), 0));

/** Errors by dotted path, e.g. `quizzes.q1.0.options.2.text`. */
export function validate(draft: Draft): Record<string, FieldError> {
  const result = draftSchema.safeParse(draft);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((i) => [i.path.join("."), i.message as FieldError]),
  );
}

/** Moves a step inside its group. The final quiz never moves and nothing goes past it. */
export function moveStep(
  modules: DraftModule[],
  moduleId: string,
  stepId: string,
  delta: -1 | 1,
): DraftModule[] {
  const group = modules.find((m) => m.id === moduleId);
  const from = group?.steps.findIndex((s) => s.id === stepId) ?? -1;
  const step = group?.steps[from];
  const other = group?.steps[from + delta];
  if (!group || !step || !other || step.final || other.final) return modules;
  const steps = [...group.steps];
  steps[from] = other;
  steps[from + delta] = step;
  return modules.map((m) => (m === group ? { ...m, steps } : m));
}

export const addModule = (modules: DraftModule[], id: string): DraftModule[] => [
  ...modules,
  { id, title: "", steps: [] },
];

/** Adds a quiz at the end of a module. The final quiz stays the last step of the course. */
export function addQuiz(draft: Draft, moduleId: string, id: string): Draft {
  const quiz: DraftStep = {
    id,
    kind: "quiz",
    title: "",
    durationSeconds: 0,
    final: false,
    free: false,
    video: null,
    missingCaptions: [],
    files: [],
  };
  const final = draft.modules.flatMap((m) => m.steps).find((s) => s.final);
  const from = draft.modules.findIndex((m) => m.steps.some((s) => s.final));
  const to = draft.modules.findIndex((m) => m.id === moduleId);
  const modules = draft.modules.map((m, i) => {
    const steps = m.steps.filter((s) => !s.final);
    if (i === to) steps.push(quiz);
    if (final && i === Math.max(from, to)) steps.push(final);
    return { ...m, steps };
  });
  return { ...draft, modules, quizzes: { ...draft.quizzes, [id]: [] } };
}

/** Takes a lesson or quiz out, with its questions. */
export function removeStep(draft: Draft, id: string): Draft {
  const quizzes = { ...draft.quizzes };
  delete quizzes[id];
  return {
    ...draft,
    modules: draft.modules.map((m) => ({ ...m, steps: m.steps.filter((s) => s.id !== id) })),
    quizzes,
  };
}

export type StepState =
  | { key: "ready" | "failed" | "noQuestions" | "quizFix" }
  | { key: "processing"; percent: number }
  | { key: "captionsKm" | "captionsEn" };

export function stepState(step: DraftStep, questions: DraftQuestion[] = []): StepState {
  if (step.kind === "quiz") {
    if (questions.length === 0) return { key: "noQuestions" };
    const ok = draftSchema.shape.quizzes.safeParse({ [step.id]: questions }).success;
    return { key: ok ? "ready" : "quizFix" };
  }
  if (step.video?.status === "failed") return { key: "failed" };
  if (step.video?.status === "processing")
    return { key: "processing", percent: step.video.percent };
  if (step.missingCaptions.includes("km")) return { key: "captionsKm" };
  if (step.missingCaptions.includes("en")) return { key: "captionsEn" };
  return { key: "ready" };
}

export function moduleIssues(group: DraftModule, quizzes: Draft["quizzes"]) {
  const title = draftSchema.shape.modules.element.safeParse(group).success ? 0 : 1;
  const empty = group.steps.length === 0 ? 1 : 0;
  const steps = group.steps.filter((s) => stepState(s, quizzes[s.id]).key !== "ready").length;
  return title + empty + steps;
}

/** How many right answers pass each quiz, rounded up. */
export function passCounts({ modules, quizzes, rules }: Draft) {
  return modules
    .flatMap((m) => m.steps)
    .filter((s) => s.kind === "quiz")
    .map((s) => {
      const total = quizzes[s.id]?.length ?? 0;
      return {
        id: s.id,
        title: s.title,
        final: s.final,
        total,
        need: Math.ceil((total * rules.passPercent) / 100),
      };
    });
}
