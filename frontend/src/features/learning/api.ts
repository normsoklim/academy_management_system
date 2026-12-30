import type { Course } from "@/features/catalog/data";
import { apiFetch } from "@/lib/api/client";
import type { CoursePrice } from "@/lib/api/phase2";

import type { Played } from "./watch";

// The online LMS (Phase 3 draft in docs/api-contract.md). The API decides what a student may open.
export type LearningPass = {
  status: "active" | "grace" | "cancelled";
  currentPeriodEnd: string;
  graceUntil: string | null;
  courseCount: number;
  /** What this student pays to renew now. Null when they cannot renew now. */
  renewalPriceCents: number | null;
};
export type LearningStep = {
  id: string;
  kind: "lesson" | "quiz";
  title: string;
  /** Both count from 1. */
  moduleNumber: number;
  stepNumber: number;
  /** 0 for a quiz, and for a lesson that was not opened yet. */
  positionSeconds: number;
  durationSeconds: number;
  thumbnailUrl: string | null;
};
export const CATEGORIES = ["AI", "LAW", "TAX", "HR", "IT", "BUS"] as const;
type CertificateStatus = "not_ready" | "awaiting_approval" | "issued";
export type LearningCourse = {
  code: string;
  title: string;
  category: (typeof CATEGORIES)[number];
  /** False for a course that is no longer offered, but that this student can still open. */
  published: boolean;
  completedAt: string | null;
  /** Every way in that works now. Empty when locked. */
  access: { source: "purchase" | "pass" | "grant"; expiresAt: string | null }[];
  /**
   * Why a started course cannot be opened any more. Progress is kept. `revoked` is only for access
   * that an Admin took away; every other one can be bought again.
   */
  locked: "expired" | "pass_ended" | "not_in_pass" | "refunded" | "revoked" | null;
  /** Lessons and quizzes together. */
  modules: { title: string; steps: number; stepsDone: number }[];
  /** Null when the course is completed or locked. */
  next: LearningStep | null;
  certificate: {
    status: CertificateStatus;
    lessonsDone: number;
    lessons: number;
    quizzesPassed: number;
    quizzes: number;
    finalQuiz: "locked" | "open" | "passed" | null;
    /** False: the certificate is issued at once, without an Administrator. */
    approval: boolean;
    remainingSeconds: number;
  };
};
/** Bought or granted courses, and pass courses once started. Last opened first. */
export type MyLearning = { courses: LearningCourse[]; pass: LearningPass | null };

export const getMyLearning = () => apiFetch<MyLearning>("/me/learning");

/**
 * One certificate of an online course. Every field is kept as it was when the certificate was
 * issued, so a later course or trainer edit does not change it.
 */
export type LearningCertificate = {
  number: string;
  status: "valid" | "revoked";
  courseCode: string;
  courseTitle: string;
  category: LearningCourse["category"];
  studentName: string;
  trainerName: string;
  completedAt: string;
  issuedAt: string;
  revokedAt: string | null;
  /** Lessons and quizzes together, the final quiz included. */
  lessons: number;
  quizzes: number;
  /** Full `/verify/<token>` link. */
  verificationUrl: string;
};
export type LearningCertificates = {
  certificates: LearningCertificate[];
  /** First course in `getMyLearning` order that has no certificate yet. */
  next: LearningCourse | null;
};

export const getLearningCertificates = () =>
  apiFetch<LearningCertificates>("/me/learning/certificates");

/** One published online course, for the student who asks. */
export type LibraryCourse = Pick<
  LearningCourse,
  | "code"
  | "title"
  | "category"
  | "published"
  | "completedAt"
  | "access"
  | "locked"
  | "modules"
  | "next"
> & {
  /** The id is null for a team of the Academy. */
  trainer: { id: string | null; name: string };
  lessons: number;
  /** With the final quiz. */
  quizzes: number;
  durationSeconds: number;
  priceCents: number;
  /** What this student pays now, with the discount that applies: member or promotion (D17, D35). */
  yourPriceCents: number;
  /** The running promotion, as in the public catalog. `priceCents` is null when it gives this visitor nothing. */
  promotion: CoursePrice["promotion"];
  passEligible: boolean;
  /** How long a purchase opens the course (D37). */
  accessPeriod: { count: number; unit: "day" | "month" };
  certificateStatus: CertificateStatus;
};
export type Library = {
  courses: LibraryCourse[];
  pass: LearningPass | null;
  /** Null while the pass is not on sale. */
  passOffer: { priceCents: number; courseCount: number } | null;
};

export const getLibrary = () => apiFetch<Library>("/me/online-courses");

/** The course page. `modules` counts the steps, `syllabus` names them. */
export type OnlineCourse = LibraryCourse & {
  description: string;
  level: Course["level"];
  language: "km" | "en";
  captions: ("km" | "en")[];
  /** What can be downloaded, in one line. */
  materials: string | null;
  finalQuiz: boolean;
  /** Whether finishing the course earns a certificate. */
  certificate: boolean;
  syllabus: {
    title: string;
    steps: {
      id: string;
      kind: "lesson" | "quiz";
      title: string;
      /** 0 for a quiz. */
      durationSeconds: number;
      /** Null for a lesson. */
      questions: number | null;
      /** `free` is a preview lesson of a course this student cannot open. */
      state: "free" | "locked" | "open" | "done";
    }[];
  }[];
  pass: LearningPass | null;
  passOffer: Library["passOffer"];
  /** Departments of the courses that the pass opens. */
  passCategories: LearningCourse["category"][];
};

export const getOnlineCourse = (code: string) =>
  apiFetch<OnlineCourse>(`/me/online-courses/${encodeURIComponent(code)}`);

/** One lesson that this student may watch. Playback comes from its own endpoint later (P3.1-04). */
export type OnlineLesson = {
  code: string;
  courseTitle: string;
  id: string;
  title: string;
  description: string | null;
  /** Counts from 1. */
  moduleNumber: number;
  durationSeconds: number;
  captions: OnlineCourse["captions"];
  /** `free` is a preview: nothing is saved. */
  state: "free" | "open" | "done";
  /** Where to start: 0 after the end was reached. */
  positionSeconds: number;
  /** Seconds that were really played, each counted once. */
  watchedSeconds: number;
  /** The lesson is done at this many watched seconds (D41). */
  requiredSeconds: number;
  files: LessonFile[];
  syllabus: OnlineCourse["syllabus"];
};
export type LessonFile = {
  id: string;
  title: string;
  format: "pdf" | "word" | "powerpoint" | "excel";
  sizeBytes: number;
};

const lessonPath = (code: string, id: string) =>
  `/me/online-courses/${encodeURIComponent(code)}/lessons/${encodeURIComponent(id)}`;

export const getLesson = (code: string, id: string) => apiFetch<OnlineLesson>(lessonPath(code, id));

/** `keepalive` lets the request finish while the page closes. */
export const saveProgress = (
  { code, id }: Pick<OnlineLesson, "code" | "id">,
  body: { positionSeconds: number; played: Played[] },
  keepalive: boolean,
) =>
  apiFetch<{ watchedSeconds: number; done: boolean }>(`${lessonPath(code, id)}/progress`, {
    method: "PUT",
    body: JSON.stringify(body),
    keepalive,
  });

export const lessonFilePath = ({ code, id }: Pick<OnlineLesson, "code" | "id">, fileId: string) =>
  `${lessonPath(code, id)}/files/${encodeURIComponent(fileId)}`;

/**
 * One quiz that this student may take. A trainer writes the questions, and the API grades them: the
 * right options are never sent for a try that is still open.
 */
export type OnlineQuiz = {
  code: string;
  courseTitle: string;
  id: string;
  title: string;
  /** Counts from 1. */
  moduleNumber: number;
  /** The last quiz of the course. A failed try gives only the score. */
  final: boolean;
  /** `done` is passed. */
  state: "open" | "done";
  questionCount: number;
  /** Right answers needed. */
  passMark: number;
  /** Null is no limit; then `triesLeft` is null too. */
  triesPerDay: number | null;
  triesLeft: number | null;
  /** Set when no try is left today. */
  nextTryAt: string | null;
  /** Time limit of the open try, else of the next one. Null is no limit. */
  minutes: number | null;
  attempt: {
    id: string;
    /** True or false is a `single` with two options. */
    questions: {
      id: string;
      kind: "single" | "multiple";
      text: string;
      options: { id: string; text: string }[];
    }[];
    answers: QuizAnswers;
    /** From the server, so a wrong clock here does not matter. Null is no limit. */
    secondsLeft: number | null;
  } | null;
  /** The try that passed, else the last one handed in. */
  result: {
    attemptId: string;
    right: number;
    questionCount: number;
    passMark: number;
    passed: boolean;
    submittedAt: string;
    /** The time ran out: the server handed in the answers saved by then. */
    timedOut: boolean;
    review:
      | {
          questionId: string;
          text: string;
          right: boolean;
          /** The right options. Null for a wrong answer until the quiz is passed. */
          answer: string[] | null;
          lookAgain: string | null;
        }[]
      | null;
  } | null;
  syllabus: OnlineCourse["syllabus"];
};
/** Option ids by question id. */
export type QuizAnswers = Record<string, string[]>;

type QuizKey = Pick<OnlineQuiz, "code" | "id">;
const quizPath = ({ code, id }: QuizKey) =>
  `/me/online-courses/${encodeURIComponent(code)}/quizzes/${encodeURIComponent(id)}`;

export const getQuiz = (quiz: QuizKey) => apiFetch<OnlineQuiz>(quizPath(quiz));

/** Gives the open try back when there is one. */
export const startQuiz = (quiz: QuizKey) =>
  apiFetch<OnlineQuiz>(`${quizPath(quiz)}/attempts`, { method: "POST" });

export const saveAnswers = (quiz: QuizKey, attemptId: string, answers: QuizAnswers) =>
  apiFetch<void>(`${quizPath(quiz)}/attempts/${attemptId}`, {
    method: "PUT",
    body: JSON.stringify({ answers }),
    keepalive: true,
  });

export const submitQuiz = (quiz: QuizKey, attemptId: string, answers: QuizAnswers) =>
  apiFetch<OnlineQuiz>(`${quizPath(quiz)}/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });

/**
 * Opens the pay link of a course, or gives the one that is still open. The API sets the price. Null
 * when there is nothing to pay: then the course is open.
 */
/** `promoCode` left out keeps the code of the open order, null removes it. */
export const orderCourse = (code: string, promoCode?: string | null) =>
  apiFetch<{ payToken: string | null }>(`/me/online-courses/${encodeURIComponent(code)}/order`, {
    method: "POST",
    body: promoCode === undefined ? undefined : JSON.stringify({ promoCode }),
  });
/** The same for a new pass, or for its next month. */
export const orderPass = () =>
  apiFetch<{ payToken: string }>("/me/learning-pass/order", { method: "POST" });
