import type { LearningCourse, LessonFile, OnlineCourse } from "@/features/learning/api";
import { apiFetch } from "@/lib/api/client";
import { fetchAllPages } from "@/lib/api/phase2";

import type { NewCourseInput } from "./editor/schema";

// Course studio (Phase 3 draft in docs/api-contract.md). Learners see the live version; every edit
// is kept in one draft until the Academic Team approves it (D42).
export type StudioState = "live" | "editing" | "in_review";
export type StudioCourse = Pick<LearningCourse, "code" | "title" | "category"> & {
  /** The id is null for a team of the Academy. */
  trainer: { id: string | null; name: string };
  /** What the draft is doing. Whether learners can find the course is `availability`. */
  state: StudioState;
  /** `new` was never published. An `unpublished` one stays open for whoever had it (D59). */
  availability: "new" | "published" | "unpublished";
  learners: number;
  finished: number;
  /** Mean score of every quiz try that was handed in. Null when there is none. */
  averageQuizPercent: number | null;
  /** What the trainer said about the change. Set while in review. */
  submitted: { at: string; by: string; note: string } | null;
  /** Why the last change was sent back. Null once it is sent again. */
  sentBack: { at: string; by: string; comment: string } | null;
  /** Goes up with every save. Send back the one you read. */
  version: number;
  canEdit: boolean;
  canReview: boolean;
  /** May take a published course offline, or put an unpublished one back. */
  canPublish: boolean;
};

export type DraftQuestion = {
  id: string;
  kind: "single" | "multiple";
  text: string;
  options: { id: string; text: string }[];
  /** Ids of all the right options. Staff only: never sent to a student before the quiz is graded. */
  right: string[];
  /** What to read again after a wrong answer. */
  lookAgain: string | null;
};
export type DraftStep = {
  id: string;
  kind: "lesson" | "quiz";
  title: string;
  /** 0 for a quiz, and while a video is processed. */
  durationSeconds: number;
  /** The last quiz of the course. It stays the last step. */
  final: boolean;
  /**
   * The free preview lesson of this draft. It cannot be removed: choose another one first. None in a
   * new course until someone chooses; its first lesson then counts at the approval (D60).
   */
  free: boolean;
  /** Null for a quiz. */
  video: { status: "ready" | "processing" | "failed"; percent: number } | null;
  /** Languages the lesson has no captions for, though the course promises them. */
  missingCaptions: ("km" | "en")[];
  /** What learners can download with a lesson. Empty for a quiz. */
  files: LessonFile[];
};
export type DraftModule = { id: string; title: string; steps: DraftStep[] };
export type CourseRules = {
  /** A lesson counts once this much of it was watched (D41). */
  watchedPercent: 80 | 90 | 100;
  passPercent: 60 | 70 | 80;
  /** Null is no limit. */
  triesPerDay: 1 | 3 | null;
  /** Time for each quiz try. Null is no limit. */
  quizMinutes: 10 | 20 | 30 | null;
  approveCertificates: boolean;
};
/** One difference between the version learners see and the draft in review. */
export type CourseChange =
  | { kind: "added" | "removed"; what: "module" | "lesson" | "quiz"; title: string }
  | { kind: "renamed"; what: "module" | "lesson" | "quiz"; from: string; title: string }
  /** The steps are in another order, or one went to another module. */
  | { kind: "order" }
  | { kind: "question"; change: "added" | "removed" | "changed"; quiz: string; text: string }
  /** Another answer counts as right now. Comes on top of `question` when the text changed too. */
  | { kind: "right_answer"; quiz: string; text: string; from: string[]; to: string[] }
  | { kind: "question_order"; quiz: string }
  /** Another lesson opens without paying. `from` is null for a course that was never published. */
  | { kind: "free_lesson"; from: string | null; title: string }
  | { kind: "file"; change: "added" | "removed"; lesson: string; title: string }
  /** Languages this lesson has no captions for, though learners have them now or were promised them. */
  | { kind: "captions_missing"; title: string; languages: DraftStep["missingCaptions"] }
  | {
      [R in keyof CourseRules]: { kind: "rule"; rule: R; from: CourseRules[R]; to: CourseRules[R] };
    }[keyof CourseRules];
/** `changes` is empty unless this person can review the course now. */
export type ListedCourse = StudioCourse & { changes: CourseChange[] };
export type StudioCourseDetail = StudioCourse & {
  modules: DraftModule[];
  /** By step id. */
  quizzes: Record<string, DraftQuestion[]>;
  rules: CourseRules;
  /** Languages the course promises captions in. */
  captions: OnlineCourse["captions"];
  /** Not part of the draft: a change counts at once, without a review. */
  sale: CourseSale;
  /** Only an Administrator. */
  canEditSale: boolean;
};
export type CourseSale = Pick<OnlineCourse, "priceCents" | "accessPeriod" | "passEligible">;
/**
 * Everything a trainer can change. An id that starts with `new-` is a new module or a new quiz. A
 * lesson or quiz that is left out is removed, and so is a file. A new file has its own request.
 */
export type CourseDraft = {
  version: number;
  modules: {
    id: string;
    title: string;
    steps: { id: string; title: string; files: { id: string }[] }[];
  }[];
  quizzes: StudioCourseDetail["quizzes"];
  rules: CourseRules;
  /** A lesson of `modules`. Null only while a new course has no choice yet. */
  freeLessonId: string | null;
};

export type CourseResults = Pick<StudioCourse, "code" | "title" | "learners" | "finished"> & {
  asOf: string;
  activeLast30Days: number;
  lessonsFinished: number;
  /** Of the learners who took a quiz. Null when nobody did. */
  quizPassPercent: number | null;
  /** From the first activity to the end of the course. Null when nobody finished. */
  averageDaysToFinish: number | null;
  modules: {
    title: string;
    steps: (Pick<DraftStep, "id" | "kind" | "title" | "durationSeconds"> & { finished: number })[];
  }[];
  /** Where most learners stop: the step, and who finished the one before it. */
  biggestDrop: { stepId: string; before: number; after: number } | null;
  quizzes: {
    id: string;
    title: string;
    took: number;
    /** Tries handed in, also when the time ran out. */
    attempts: number;
    /** Mean score of those tries. Null when there is none. */
    averagePercent: number | null;
    passedFirstTry: number;
    passed: number;
    mostMissed: string | null;
  }[];
};

/** One student in one course. No contact details, payments or answers (D59). */
export type StudentRow = {
  studentId: string;
  name: string;
  stepsDone: number;
  /** Lessons and quizzes together. */
  steps: number;
  completedAt: string | null;
  /** Null when it was not recorded. */
  lastActiveAt: string | null;
};
export type StudentProgress = StudentRow & {
  course: { code: string; title: string };
  certificateStatus: LearningCourse["certificate"]["status"];
  /** False when the access ended. The progress is kept. */
  canOpen: boolean;
  modules: {
    title: string;
    steps: {
      id: string;
      kind: "lesson" | "quiz";
      title: string;
      done: boolean;
      /** Null for a quiz. */
      watchedPercent: number | null;
      /** Tries handed in. Null for a lesson. */
      attempts: number | null;
      /** Best score. Null for a lesson, and without a try. */
      bestPercent: number | null;
    }[];
  }[];
};

const path = (code: string) => `/online-courses/${encodeURIComponent(code)}`;
const send = <T>(url: string, method: "POST" | "PUT", body: unknown) =>
  apiFetch<T>(url, { method, body: JSON.stringify(body) });
type Answer = { course: StudioCourseDetail };

/** A trainer gets their own courses; Trainer Management and the Administrator get all of them. */
export const getStudioCourses = () => apiFetch<{ courses: ListedCourse[] }>("/online-courses");
/** Administrator only: it sets the price. The server makes the code. */
export const createCourse = (input: NewCourseInput) =>
  send<Answer>("/online-courses", "POST", input);
/** Takes a course offline, or puts it back. Nobody loses access. */
export const setPublished = (code: string, published: boolean, reason: string) =>
  send<Answer>(`${path(code)}/${published ? "publish" : "unpublish"}`, "POST", { reason });
export const getStudioCourse = (code: string) => apiFetch<Answer>(path(code));
export const saveDraft = (code: string, draft: CourseDraft) =>
  send<Answer>(`${path(code)}/draft`, "PUT", draft);
export const saveSale = (code: string, sale: CourseSale) =>
  send<Answer>(`${path(code)}/sale`, "PUT", sale);
export const submitDraft = (code: string, body: { version: number; note: string }) =>
  send<Answer>(`${path(code)}/submit`, "POST", body);
export const reviewDraft = (
  code: string,
  body: { version: number } & (
    { decision: "approve" } | { decision: "send_back"; comment: string }
  ),
) => send<Answer>(`${path(code)}/review`, "POST", body);
/** Makes the lesson and gives the address the browser uploads the file to (P3.1-03). */
export const addVideo = (
  code: string,
  body: {
    version: number;
    moduleId: string;
    title: string;
    fileName: string;
    contentType: string;
    size: number;
  },
) => send<Answer & { uploadUrl: string }>(`${path(code)}/videos`, "POST", body);
/** Adds a file to a lesson and gives the address the browser uploads it to (P3.1-05). */
export const addFile = (
  code: string,
  body: {
    version: number;
    lessonId: string;
    title: string;
    fileName: string;
    size: number;
  },
) => send<Answer & { uploadUrl: string }>(`${path(code)}/files`, "POST", body);
/** A file of the draft, for staff who may open the course. */
export const draftFilePath = (code: string, fileId: string) =>
  `${path(code)}/files/${encodeURIComponent(fileId)}`;
export const getCourseResults = (code: string) =>
  apiFetch<{ results: CourseResults }>(`${path(code)}/results`);
/** Everyone who has or had the course, last active first. */
export const getCourseStudents = (code: string) =>
  fetchAllPages<StudentRow>(`${path(code)}/students`, "students");
export const getStudentProgress = (code: string, studentId: string) =>
  apiFetch<{ progress: StudentProgress }>(
    `${path(code)}/students/${encodeURIComponent(studentId)}`,
  );
