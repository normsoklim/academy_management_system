import type { CourseSale, StudioCourseDetail } from "@/features/admin/online-courses/api";
import type { LessonFile } from "@/features/learning/api";
import { catalog, type CatalogCourse } from "@/features/learning/data";

import { readCourses } from "../courses-store";
import { questionsOf, type AnsweredQuestion } from "./quiz-questions";
import { mockStore } from "./store";

// The version learners see: the catalog until a change is approved, then the approved draft (D42).
// shortcut: the public catalog still counts lessons and hours from the static data; the API will not.
type Published = Pick<StudioCourseDetail, "modules" | "quizzes" | "rules"> & {
  /** Every watch rule approved so far, oldest first, and when it began. */
  watchRules: { from: number; percent: number }[];
  /** The free lesson of a course made here, fixed by its first approved version. */
  freeId?: string;
};

/** Courses the Administrator made (D59). Their lessons are only in the studio until approved. */
const createdStore = mockStore<CatalogCourse[]>("created-courses", []);
export const allCourses = async () => [...catalog, ...(await createdStore.read())];
export const courseOf = async (code: unknown) => (await allCourses()).find((c) => c.code === code);
export async function addCourse(course: CatalogCourse) {
  await createdStore.write([...(await createdStore.read()), course]);
}
const issuedStore = mockStore<string[]>("issued-codes", []);
/**
 * Every code ever used, scheduled or online, also of deleted courses: none is given twice (D1).
 * Whatever makes or replaces a code reads this first, so a code a draft gives up is kept here.
 */
export async function reservedCodes() {
  const now = [...(await readCourses()), ...(await allCourses())].map((c) => c.code);
  const all = [...new Set([...(await issuedStore.read()), ...now])];
  await issuedStore.write(all);
  return all;
}

/** Courses taken offline, by code. */
const unpublishedStore = mockStore<Record<string, boolean>>("unpublished-courses", {});
export async function setUnpublished(code: string, value: boolean) {
  await unpublishedStore.write({ ...(await unpublishedStore.read()), [code]: value });
}
export async function availabilityOf(code: string): Promise<StudioCourseDetail["availability"]> {
  if (!catalog.some((c) => c.code === code) && !(await publishedVersion(code))) return "new";
  return (await unpublishedStore.read())[code] ? "unpublished" : "published";
}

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
  const { priceCents, accessPeriod, passEligible } = (await courseOf(code))!;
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
  const freeId =
    all[code]?.freeId ??
    catalog.find((c) => c.code === code)?.syllabus[0]!.steps[0]!.id ??
    version.modules.flatMap((m) => m.steps).find((s) => s.kind === "lesson")!.id;
  await publishedStore.write({ ...all, [code]: { ...version, watchRules, freeId } });
}
/** Null while a new course was never published. */
export const freeIdOf = async (code: string) =>
  catalog.find((c) => c.code === code)?.syllabus[0]!.steps[0]!.id ??
  (await publishedVersion(code))?.freeId ??
  null;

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
  /** False once it was taken offline: whoever could open it still can. */
  published: boolean;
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

function liveCourse(
  course: CatalogCourse,
  version: Published | undefined,
  published: boolean,
): LiveCourse {
  const steps = course.syllabus.flatMap((m) => m.steps);
  const freeId = steps[0]?.id ?? version!.freeId!;
  if (!version)
    return {
      ...course,
      published,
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
    published,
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
  const [courses, versions, sales, offline] = await Promise.all([
    allCourses(),
    publishedStore.read(),
    saleStore.read(),
    unpublishedStore.read(),
  ]);
  return courses
    .filter((c) => c.syllabus.length > 0 || versions[c.code])
    .map((course) =>
      liveCourse(
        { ...course, ...sales[course.code] },
        versions[course.code],
        !offline[course.code],
      ),
    );
}
export const liveCourseOf = async (code: unknown) =>
  (await liveCourses()).find((c) => c.code === code);
