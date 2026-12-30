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
  /** Fixed at the start, so a later rule change never touches this try. Not on old tries. */
  minutes?: number | null;
  endsAt?: string | null;
  timedOut?: boolean;
};
/** By `course/quiz`, oldest first. */
type Tries = Record<string, Attempt[]>;
type Step = LiveCourse["syllabus"][number]["steps"][number];

const noTries: Tries = {};
export const triesStore = (email: string) => mockStore(`quiz-tries:${email}`, noTries);

// shortcut: one queue for each browser tab; the backend needs a transaction and a unique open try.
function newQueue() {
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  };
}
export const oneAtATime = newQueue();

// Its own queue: reading a course closes tries too, also from inside the quiz queue.
const oneWrite = newQueue();
export const updateTries = (email: string, change: (all: Tries) => Tries) =>
  oneWrite(async () => {
    const store = triesStore(email);
    const next = change(await store.read());
    await store.write(next);
    return next;
  });

export const isExpired = (a: Attempt, now = Date.now()) =>
  !a.submittedAt && Boolean(a.endsAt) && Date.parse(a.endsAt!) <= now;

/**
 * A try whose time is up is handed in as saved, at the moment it ran out. One that no longer
 * `counts` (its quiz is closed to the student) is dropped, so it neither passes nor uses a try.
 */
export function closeExpired(
  all: Tries,
  counts: (key: string, endsAt: string, now: Tries) => boolean,
): Tries {
  const now = Date.now();
  // In the order they ended: a quiz that passed this way can open the final quiz.
  const ended = Object.entries(all)
    .flatMap(([key, tries]) => tries.filter((a) => isExpired(a, now)).map((a) => ({ key, a })))
    .sort((x, y) => Date.parse(x.a.endsAt!) - Date.parse(y.a.endsAt!));
  let next = all;
  for (const { key, a } of ended) {
    const closed = counts(key, a.endsAt!, next)
      ? [{ ...a, submittedAt: a.endsAt!, timedOut: true }]
      : [];
    const { [key]: tries, ...rest } = next;
    const left = tries!.flatMap((t) => (t.id === a.id ? closed : [t]));
    next = left.length ? { ...rest, [key]: left } : rest;
  }
  return next;
}

const isRight = (q: AnsweredQuestion, answers: Answers) => {
  const given = answers[q.id] ?? [];
  return given.length === q.right.length && q.right.every((id) => given.includes(id));
};
const rightCount = (a: Attempt) => a.questions.filter((q) => isRight(q, a.answers)).length;
const isPassed = (a: Attempt) => a.submittedAt !== null && rightCount(a) >= a.passMark;
/** Whole percent of right answers. */
export const scoreOf = (a: Attempt) => Math.round((rightCount(a) / a.questions.length) * 100);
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
  const minutes = rules.quizMinutes;
  return {
    id: crypto.randomUUID(),
    questions,
    passMark: Math.ceil((questions.length * rules.passPercent) / 100),
    answers: {},
    submittedAt: null,
    minutes,
    endsAt: minutes ? new Date(Date.now() + minutes * 60_000).toISOString() : null,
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
    timedOut: attempt.timedOut ?? false,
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
    minutes: open ? (open.minutes ?? null) : course.rules.quizMinutes,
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
          secondsLeft: open.endsAt
            ? Math.max(0, Math.ceil((Date.parse(open.endsAt) - Date.now()) / 1000))
            : null,
        }
      : null,
    result: shown ? resultOf(shown, final) : null,
    syllabus,
  };
}
