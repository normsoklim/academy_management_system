import type { CourseSale, StudioCourseDetail } from "@/features/admin/online-courses/api";
import type { LessonFile } from "@/features/learning/api";
import { catalog, type CatalogCourse } from "@/features/learning/data";

import { questionsOf, type AnsweredQuestion } from "./quiz-questions";
import { mockStore } from "./store";

// The version learners see: the catalog until a change is approved, then the approved draft (D42).
// shortcut: the public catalog still counts lessons and hours from the static data; the API will not.
type Published = Pick<StudioCourseDetail, "modules" | "quizzes" | "rules"> & {
  /** Every watch rule approved so far, oldest first, and when it began. */
  watchRules: { from: number; percent: number }[];
};

/** The files of the catalog, by lesson id. */
export const catalogFiles: Record<string, LessonFile[]> = {
  "building-the-slides": [
    { id: "slide-prompts", title: "Slide prompt template", format: "word", sizeBytes: 40_000 },
    {
      id: "example-deck",
      title: "Example deck, before and after",
      format: "powerpoint",
      sizeBytes: 2_100_000,
    },
    { id: "transcript", title: "Lesson transcript", format: "pdf", sizeBytes: 180_000 },
  ],
};
const noneYet: Record<string, Published> = {};
const publishedStore = mockStore("published-courses", noneYet, catalogFiles);

const noSaleYet: Record<string, CourseSale> = {};
const saleStore = mockStore("course-sale", noSaleYet);

/** Price, access period and pass: what the Administrator saved, or the catalog. */
export async function saleOf(code: string): Promise<CourseSale> {
  const { priceCents, accessPeriod, passEligible } = catalog.find((c) => c.code === code)!;
  return (await saleStore.read())[code] ?? { priceCents, accessPeriod, passEligible };
}
export async function setSale(code: string, sale: CourseSale) {
  await saleStore.write({ ...(await saleStore.read()), [code]: sale });
}

export const defaultRules: Published["rules"] = {
  watchedPercent: 90,
  passPercent: 80,
  triesPerDay: 3,
  quizMinutes: null,
  approveCertificates: true,
};

/** The rules of a course nobody changed. The AI course times its quizzes, to show the timer. */
export const rulesOf = (code: string): Published["rules"] =>
  code === "AI2601-201" ? { ...defaultRules, quizMinutes: 20 } : defaultRules;

const firstWatchRules: Published["watchRules"] = [
  { from: 0, percent: defaultRules.watchedPercent },
];

/** The last approved draft, or nothing while learners still have the catalog. */
export const publishedVersion = async (code: string) => (await publishedStore.read())[code];

/** Learners see this version from now on. */
export async function publish(code: string, version: Omit<Published, "watchRules">) {
  const all = await publishedStore.read();
  const watchRules = [
    ...(all[code]?.watchRules ?? firstWatchRules),
    { from: Date.now(), percent: version.rules.watchedPercent },
  ];
  await publishedStore.write({ ...all, [code]: { ...version, watchRules } });
}

/**
 * The lowest rule since this moment. What was watched by then met it, so the lesson was done, and
 * done stays done when the trainer asks for more later.
 */
export const watchedPercentSince = ({ watchRules }: LiveCourse, savedAt: number) =>
  Math.min(
    ...watchRules
      .filter((_, i) => (watchRules[i + 1]?.from ?? Infinity) > savedAt)
      .map((r) => r.percent),
  );

export type LiveCourse = CatalogCourse & {
  rules: Published["rules"];
  watchRules: Published["watchRules"];
  /** With the right answers: never spread this into a response. */
  quizzes: Record<string, AnsweredQuestion[]>;
  /** Languages a lesson has no captions for, by lesson id. */
  missingCaptions: Record<string, CatalogCourse["captions"]>;
  /** By lesson id. */
  files: Record<string, LessonFile[]>;
  /** The free lesson. A new order of the lessons does not change it. */
  freeId: string;
};

function liveCourse(course: CatalogCourse, version: Published | undefined): LiveCourse {
  const steps = course.syllabus.flatMap((m) => m.steps);
  const freeId = steps[0]!.id;
  if (!version)
    return {
      ...course,
      rules: rulesOf(course.code),
      watchRules: firstWatchRules,
      quizzes: Object.fromEntries(
        steps.filter((s) => s.kind === "quiz").map((s) => [s.id, questionsOf(s)]),
      ),
      missingCaptions: {},
      files: catalogFiles,
      freeId,
    };
  const { modules, quizzes, rules, watchRules } = version;
  return {
    ...course,
    // A version approved before quizzes could be timed has no such rule.
    rules: { ...rules, quizMinutes: rules.quizMinutes ?? null },
    watchRules,
    quizzes,
    missingCaptions: Object.fromEntries(
      modules.flatMap((m) => m.steps).map((s) => [s.id, s.missingCaptions]),
    ),
    files: Object.fromEntries(modules.flatMap((m) => m.steps).map((s) => [s.id, s.files])),
    freeId,
    syllabus: modules.map(({ title, steps }) => ({
      title,
      steps: steps.map(({ id, kind, title, durationSeconds }) => ({
        id,
        kind,
        title,
        durationSeconds,
        questions: kind === "quiz" ? quizzes[id]!.length : null,
      })),
    })),
  };
}

export async function liveCourses() {
  const [published, sales] = await Promise.all([publishedStore.read(), saleStore.read()]);
  return catalog.map((course) =>
    liveCourse({ ...course, ...sales[course.code] }, published[course.code]),
  );
}
export const liveCourseOf = async (code: unknown) =>
  (await liveCourses()).find((c) => c.code === code);
