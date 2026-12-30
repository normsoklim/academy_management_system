import { phnomPenhDay } from "@/features/admin/settings/schema";
import type { OnlineCourse, OnlineQuiz } from "@/features/learning/api";

import type { LiveCourse } from "./published";
import type { AnsweredQuestion } from "./quiz-questions";
import { mockStore } from "./store";

// Quiz tries of the online LMS. Grading happens here, never in the page.
type Answers = Record<string, string[]>;
/** A copy of the quiz as it was at the start, so a trainer's edit never changes a grade. */
export type Attempt = {
  id: string;
  questions: AnsweredQuestion[];
  passMark: number;
  answers: Answers;
  submittedAt: string | null;
};
/** By `course/quiz`, oldest first. */
type Tries = Record<string, Attempt[]>;
type Step = LiveCourse["syllabus"][number]["steps"][number];

const noTries: Tries = {};
export const triesStore = (email: string) => mockStore(`quiz-tries:${email}`, noTries);

// shortcut: one queue for each browser tab; the backend needs a transaction and a unique open try.
let queue: Promise<unknown> = Promise.resolve();
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
}

const isRight = (q: AnsweredQuestion, answers: Answers) => {
  const given = answers[q.id] ?? [];
  return given.length === q.right.length && q.right.every((id) => given.includes(id));
};
const rightCount = (a: Attempt) => a.questions.filter((q) => isRight(q, a.answers)).length;
const isPassed = (a: Attempt) => a.submittedAt !== null && rightCount(a) >= a.passMark;
export const passedTry = (tries: Attempt[] | undefined) => tries?.find(isPassed);
export const openTry = (tries: Attempt[] | undefined) => tries?.find((a) => !a.submittedAt);

/** Tries count on the day they were handed in, in Phnom Penh. Null is no limit. */
export function triesLeft(tries: Attempt[], perDay: number | null) {
  if (perDay === null) return null;
  const today = phnomPenhDay();
  const used = tries.filter((a) => a.submittedAt && phnomPenhDay(a.submittedAt) === today).length;
  return Math.max(0, perDay - used);
}

export function newTry({ quizzes, rules }: LiveCourse, quizId: string): Attempt {
  const questions = quizzes[quizId]!;
  return {
    id: crypto.randomUUID(),
    questions,
    passMark: Math.ceil((questions.length * rules.passPercent) / 100),
    answers: {},
    submittedAt: null,
  };
}

/** Known questions and options, each once, and one option at most for a single choice. */
export function answersFit(attempt: Attempt, answers: Answers, complete: boolean) {
  const known = Object.entries(answers).every(([id, given]) => {
    const q = attempt.questions.find((question) => question.id === id);
    return (
      q !== undefined &&
      new Set(given).size === given.length &&
      given.every((option) => q.options.some((o) => o.id === option)) &&
      (q.kind === "multiple" || given.length <= 1)
    );
  });
  return known && (!complete || attempt.questions.every((q) => answers[q.id]?.length));
}

export const sameAnswers = (a: Attempt, answers: Answers) =>
  a.questions.every(
    ({ id }) => [...(a.answers[id] ?? [])].sort().join() === [...(answers[id] ?? [])].sort().join(),
  );

/**
 * A failed final quiz gives only the score: right or wrong for each question would let a student
 * find the answers by trying. Elsewhere a wrong question names the topic, not the answer.
 */
function resultOf(attempt: Attempt, final: boolean): NonNullable<OnlineQuiz["result"]> {
  const passed = isPassed(attempt);
  return {
    attemptId: attempt.id,
    right: rightCount(attempt),
    questionCount: attempt.questions.length,
    passMark: attempt.passMark,
    passed,
    submittedAt: attempt.submittedAt!,
    review:
      final && !passed
        ? null
        : attempt.questions.map((q) => {
            const right = isRight(q, attempt.answers);
            return {
              questionId: q.id,
              text: q.text,
              right,
              answer:
                right || passed
                  ? q.options.filter((o) => q.right.includes(o.id)).map((o) => o.text)
                  : null,
              lookAgain: right ? null : q.lookAgain,
            };
          }),
  };
}

export function quizView(
  course: LiveCourse,
  syllabus: OnlineCourse["syllabus"],
  step: Step,
  done: boolean,
  tries: Attempt[],
  /** The try to give the result of. */
  shown = passedTry(tries) ?? tries.findLast((a) => a.submittedAt),
): OnlineQuiz {
  const open = done ? undefined : openTry(tries);
  const current = open ?? newTry(course, step.id);
  const left = triesLeft(tries, course.rules.triesPerDay);
  const final = step.id === course.syllabus.at(-1)!.steps.at(-1)!.id;
  return {
    code: course.code,
    courseTitle: course.title,
    id: step.id,
    title: step.title,
    moduleNumber: course.syllabus.findIndex((m) => m.steps.some((s) => s.id === step.id)) + 1,
    final,
    state: done ? "done" : "open",
    questionCount: current.questions.length,
    passMark: current.passMark,
    triesPerDay: course.rules.triesPerDay,
    triesLeft: left,
    nextTryAt:
      done || left !== 0
        ? null
        : new Date(Date.parse(`${phnomPenhDay()}T00:00:00+07:00`) + 86_400_000).toISOString(),
    attempt: open
      ? {
          id: open.id,
          questions: open.questions.map(({ id, kind, text, options }) => ({
            id,
            kind,
            text,
            options,
          })),
          answers: open.answers,
        }
      : null,
    result: shown ? resultOf(shown, final) : null,
    syllabus,
  };
}
