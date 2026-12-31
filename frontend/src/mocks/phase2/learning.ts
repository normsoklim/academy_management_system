import { delay, http, HttpResponse, type RequestHandler } from "msw";
import { z } from "zod";

import type {
  LearningCertificates,
  LearningCourse,
  LearningPass,
  LearningStep,
  Library,
  LibraryCourse,
  MyLearning,
  OnlineCourse,
  OnlineLesson,
} from "@/features/learning/api";
import { catalog } from "@/features/learning/data";
import { creditPlayed, playedSeconds, TOP_SPEED, type Played } from "@/features/learning/watch";

import { accessChanges, accessId } from "./access-changes";
import { grantsOf } from "./access-grants";
import { sampleFile } from "./sample-file";
import { certificateStore, finishOnline } from "./certificates";
import {
  boughtBy,
  learningOrder,
  oneLine,
  PASS_GRACE_MS,
  passAfter,
  settleLearning,
  type BoughtPass,
  type Purchase,
} from "./learning-orders";
import { onlineQuote } from "./online-prices";
import {
  liveCourseOf,
  liveCourses,
  saleOf,
  watchedPercentSince,
  type LiveCourse,
} from "./published";
import { readPromoCode } from "./promo-codes";
import {
  answersFit,
  closeExpired,
  isExpired,
  newTry,
  oneAtATime,
  openTry,
  passedTry,
  quizView,
  sameAnswers,
  scoreOf,
  triesLeft,
  triesStore,
  updateTries,
} from "./quizzes";
import { fieldErrors, mockStore, problem, requirePermission } from "./store";
import { passPriceCents } from "./system";

// Online LMS (Phase 3 draft). Kept beside the Phase 2 mocks to share their sign-in checks and tests.
// Any student has the learning of the design. phan.sreyneang@example.com has no pass,
// passended@example.com lost it, newpass@example.com has started nothing with it,
// granted@example.com got the HR course from the Academy, revoked@example.com lost the AI course,
// refunded@example.com got the money for it back, waiting@example.com has a certificate to be approved,
// gracepass@example.com must pay for the next month, cancelledpass@example.com
// stopped, nopasssale@example.com cannot buy a pass.
// empty@example.com has nothing yet and profilefail@example.com gets an error.
const at = (date: string) => `${date}T09:00:00+07:00`;

type SeedPass = Omit<LearningPass, "courseCount">;

// What every student of the design has done: the first `done` steps, and what the player saved since.
type Watching = {
  /** The lesson opened last. */
  last?: string;
  lessons: Record<string, { position: number; played: Played[]; done?: boolean; savedAt?: number }>;
};
type Progress = Partial<Watching> & {
  /** Ids of the quizzes passed since. */
  passed?: string[];
  code: string;
  done: number;
  completedAt?: string;
  status: LearningCourse["certificate"]["status"];
};
const progress: Progress[] = [
  {
    code: "AI2601-201",
    done: 9,
    status: "not_ready",
    last: "building-the-slides",
    lessons: { "building-the-slides": { position: 408, played: [[0, 408]] } },
  },
  { code: "HR2601-201", done: 2, status: "not_ready" },
  { code: "IT2601-201", done: 8, status: "issued", completedAt: at("2026-12-02") },
];
const thumbnails: Record<string, string> = {
  "building-the-slides": "/sample-lesson-thumbnail.png",
};

// The courses watched since, last opened first, and the clock that limits watched time.
type Watcher = {
  courses: (Watching & { code: string })[];
  /** Watched time is paid for up to here. Can lie a little ahead of now. */
  creditedUntil: number;
  /** First opening of each lesson. */
  openedAt: Record<string, number>;
};
const newWatcher: Watcher = { courses: [], creditedUntil: 0, openedAt: {} };
// One store for each student, so two of them never overwrite each other.
const watchStore = (email: string) => mockStore(`lesson-progress:${email}`, newWatcher);

// D41, proposed: a lesson is done once this much of it was played, 90% unless the trainer changed it.
const required = (
  course: LiveCourse,
  seconds: number,
  percent: number = course.rules.watchedPercent,
) => Math.ceil((seconds * percent) / 100);

/** The finished steps, by id: lessons can be finished in any order. */
function doneSteps(course: LiveCourse, mine: Progress | undefined) {
  const steps = course.syllabus.flatMap((m) => m.steps);
  // `done` counts in the first order, which a trainer may have changed since.
  const first = catalog.find((c) => c.code === course.code)?.syllabus.flatMap((m) => m.steps) ?? [];
  const seeded = new Set(first.slice(0, mine?.done ?? 0).map((s) => s.id));
  return new Set(
    steps
      .filter(
        (s) =>
          seeded.has(s.id) ||
          // Done stays done, also when the trainer asks for more later.
          mine?.lessons?.[s.id]?.done ||
          mine?.passed?.includes(s.id) ||
          (s.kind === "lesson" &&
            playedSeconds(mine?.lessons?.[s.id]?.played ?? []) >=
              required(
                course,
                s.durationSeconds,
                watchedPercentSince(course, mine?.lessons?.[s.id]?.savedAt ?? 0),
              )),
      )
      .map((s) => s.id),
  );
}

// shortcut: the end dates of the sample pass and the sample AI course come from the design and are
// only shown, so the demo keeps working after them. Bought and given access does end.
const activePass: SeedPass = {
  status: "active",
  currentPeriodEnd: at("2027-01-14"),
  graceUntil: null,
  renewalPriceCents: null,
};
/** Ended the day before it is paid, so it can be renewed on whatever day the mocks run. */
const gracePass = (priceCents: number | null, paidAt = Date.now()): SeedPass => {
  const end = paidAt - 86_400_000;
  return {
    ...activePass,
    status: "grace",
    currentPeriodEnd: new Date(end).toISOString(),
    graceUntil: new Date(end + PASS_GRACE_MS).toISOString(),
    renewalPriceCents: priceCents,
  };
};
const passes: Record<string, SeedPass> = {
  "cancelledpass@example.com": { ...activePass, status: "cancelled" },
};

const only: Record<string, string[]> = {
  "empty@example.com": [],
  "nopasssale@example.com": [],
  "newpass@example.com": [],
  "phan.sreyneang@example.com": ["AI2601-201"],
  "granted@example.com": ["HR2601-201"],
  "revoked@example.com": ["AI2601-201"],
  "refunded@example.com": ["AI2601-201"],
  "waiting@example.com": ["IT2601-201"],
};

const lost: Record<string, "revoked" | "refunded"> = {
  "revoked@example.com": "revoked",
  "refunded@example.com": "refunded",
};

/** The pass after the months paid here. Null when the last one is over. */
function paidPass(
  before: SeedPass | null,
  bought: BoughtPass,
  priceCents: number | null,
): SeedPass | null {
  const paid = passAfter(before?.currentPeriodEnd ?? null, bought);
  if (!paid) return before;
  if (!paid.open) return null;
  const { end } = paid;
  const grace = Date.parse(end) <= Date.now();
  return {
    ...activePass,
    status: grace ? "grace" : "active",
    currentPeriodEnd: end,
    graceUntil: grace ? new Date(Date.parse(end) + PASS_GRACE_MS).toISOString() : null,
    renewalPriceCents: grace ? priceCents : null,
  };
}

/** What this account may open and has done. Settles its open payments, unless that was just done. */
async function studentOf(email: string, settled = false) {
  if (!settled) await settleLearning(email);
  const live = await liveCourses();
  const bought = await boughtBy(email);
  const noPass = [
    "empty",
    "phan.sreyneang",
    "passended",
    "granted",
    "revoked",
    "refunded",
    "nopasssale",
  ];
  const priceCents = await passPriceCents();
  const seedPass = noPass.includes(email.replace("@example.com", ""))
    ? null
    : email === "gracepass@example.com"
      ? gracePass(priceCents, bought.pass.months[0] && Date.parse(bought.pass.months[0].sentAt))
      : (passes[email] ?? activePass);
  const grants = await grantsOf(email);
  const changes = await accessChanges.read();
  const changeOf = (code: string | null) => changes[accessId(email, code)];
  const passRemoved = Boolean(changeOf(null)?.removedAt);
  const courseCount = live.filter((c) => c.published && c.passEligible).length;
  const ownPass = passRemoved ? null : paidPass(seedPass, bought.pass, priceCents);
  const pass: LearningPass | null = ownPass && {
    ...ownPass,
    courseCount,
    // A pass that opens nothing is not sold.
    renewalPriceCents: courseCount ? ownPass.renewalPriceCents : null,
  };
  const passOffer =
    passRemoved || !courseCount || priceCents === null || email === "nopasssale@example.com"
      ? null
      : { priceCents, courseCount };
  const removed = (course: LiveCourse) => Boolean(changeOf(course.code)?.removedAt);
  const { courses: watched } = await watchStore(email).read();
  const seeds = progress
    .filter(({ code }) => only[email]?.includes(code) ?? true)
    .map((p) =>
      email === "waiting@example.com"
        ? { ...p, status: "awaiting_approval" as const, completedAt: at("2026-12-24") }
        : p,
    );
  let tries = await triesStore(email).read();
  const started = (code: string) =>
    seeds.some((p) => p.code === code) ||
    watched.some((w) => w.code === code) ||
    Object.keys(tries).some((key) => key.startsWith(`${code}/`));
  const access = (course: LiveCourse): LearningCourse["access"] => {
    const mine = seeds.some((p) => p.code === course.code);
    const paid = bought.courses.find((b) => b.code === course.code);
    const ways: LearningCourse["access"] = [];
    if (mine && course.code === "AI2601-201" && !lost[email])
      ways.push({ source: "purchase", expiresAt: at("2027-03-16") });
    if (paid?.expiresAt && !paid.lost && !removed(course))
      ways.push({ source: "purchase", expiresAt: paid.expiresAt });
    // Two gifts can be open after an ended one was extended: the longest counts, null has no end.
    const given = grants
      .filter((g) => g.code === course.code && g.open)
      .sort((a, b) => (b.until ?? "9").localeCompare(a.until ?? "9"))[0];
    if (given) ways.push({ source: "grant", expiresAt: given.until });
    if (mine && email === "granted@example.com") ways.push({ source: "grant", expiresAt: null });
    // Taken offline: the pass keeps it for who had started it (D59, proposed).
    if (pass && course.passEligible && (course.published || started(course.code)))
      ways.push({ source: "pass", expiresAt: null });
    return ways;
  };
  if (
    Object.values(tries)
      .flat()
      .some((a) => isExpired(a))
  ) {
    // shortcut: judged when first read after the end, not at the end itself; the backend does both.
    tries = await updateTries(email, (all) =>
      closeExpired(all, (key, endsAt, now) => {
        const [code, id] = key.split("/");
        const course = live.find((c) => c.code === code);
        if (!course) return false;
        // A purchase that ran out only after the try did was still open at its end.
        // shortcut: a gift or a pass is judged now; the backend knows when each way in ended.
        const open =
          access(course).length > 0 ||
          (!removed(course) &&
            bought.courses.some(
              (b) => b.code === code && b.lost !== "refunded" && (b.expiresAt ?? "") >= endsAt,
            ));
        if (!open) return false;
        const steps = course.syllabus.flatMap((m) => m.steps);
        if (id !== steps.at(-1)!.id) return true;
        const seed = seeds.find((p) => p.code === code);
        const finished = doneSteps(course, {
          ...(seed ?? { code: course.code, done: 0, status: "not_ready" }),
          lessons: { ...seed?.lessons, ...watched.find((w) => w.code === code)?.lessons },
          passed: steps.filter((s) => passedTry(now[`${code}/${s.id}`])).map((s) => s.id),
        });
        return steps.slice(0, -1).every((s) => finished.has(s.id));
      }),
    );
  }
  const quizOnly = [...new Set(Object.keys(tries).map((key) => key.split("/")[0]!))]
    .filter((code) => !watched.some((w) => w.code === code))
    .map((code) => ({ code, last: undefined, lessons: {} }));
  // Passing the final quiz completes the course: it only opens after everything else. Then an Admin
  // approves the certificate (D41).
  // A bought or given course is listed before its first lesson. One given by mistake disappears again.
  const got = [...bought.courses, ...grants.filter((g) => !g.removed)].map((c) => c.code);
  const unopened = [...new Set(got)]
    .filter((code) => ![...watched, ...quizOnly, ...seeds].some((c) => c.code === code))
    .map((code): Progress => ({ code, done: 0, status: "not_ready" }));
  const withQuizzes = (p: Progress): Progress => {
    const course = live.find((c) => c.code === p.code)!;
    const passed = course.syllabus
      .flatMap((m) => m.steps)
      .filter((s) => passedTry(tries[`${p.code}/${s.id}`]))
      .map((s) => s.id);
    const final = passedTry(tries[`${p.code}/${course.syllabus.at(-1)!.steps.at(-1)!.id}`]);
    return {
      ...p,
      passed,
      ...(final && !p.completedAt
        ? { completedAt: final.submittedAt!, status: "awaiting_approval" as const }
        : {}),
    };
  };
  const certified = (await certificateStore.read()).filter((c) => c.online?.email === email);
  // Also after it was revoked: the page then shows the certificate as revoked.
  const withCertificate = (p: Progress): Progress =>
    p.completedAt && certified.some((c) => c.courseCode === p.code)
      ? { ...p, status: "issued" }
      : p;
  const done: Progress[] = [
    // shortcut: a try does not become the step opened last; the backend keeps one order for both.
    ...[...watched, ...quizOnly].map(({ code, last, lessons }) => {
      const seed = seeds.find((p) => p.code === code);
      return {
        ...(seed ?? { code, done: 0, status: "not_ready" as const }),
        last: last ?? seed?.last,
        lessons: { ...seed?.lessons, ...lessons },
      };
    }),
    ...unopened,
    ...seeds.filter((p) => ![...watched, ...quizOnly].some((w) => w.code === p.code)),
  ]
    .map(withQuizzes)
    .map(withCertificate)
    .sort((a, b) => Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)));

  const locked = (course: LiveCourse): LearningCourse["locked"] =>
    access(course).length > 0 || !done.some((p) => p.code === course.code)
      ? null
      : removed(course)
        ? "revoked"
        : (bought.courses.find((b) => b.code === course.code)?.lost ??
          lost[email] ??
          // Also after a gift was taken back: the student may still buy the course.
          (grants.some((g) => g.code === course.code)
            ? "expired"
            : pass || !course.passEligible
              ? "not_in_pass"
              : "pass_ended"));
  return { live, pass, passOffer, passRemoved, access, locked, removed, done };
}

type Student = Awaited<ReturnType<typeof studentOf>>;
type Me = Exclude<Awaited<ReturnType<typeof requirePermission>>, Response>;

/** The final quiz only opens after everything else, so passing it finishes the course. Once. */
async function finishCourse(me: Me, course: LiveCourse, tries: Parameters<typeof passedTry>[0]) {
  const passed = passedTry(tries);
  if (!passed) return;
  const steps = course.syllabus.flatMap((m) => m.steps);
  const lessons = steps.filter((s) => s.kind === "lesson").length;
  await finishOnline(
    {
      studentId: me.id,
      name: me.name,
      courseCode: course.code,
      courseTitle: course.title,
      completedAt: passed.submittedAt!,
      online: {
        email: me.email,
        category: course.category,
        trainerName: course.trainer.name,
        lessons,
        quizzes: steps.length - lessons,
      },
    },
    course.rules.approveCertificates,
  );
}

/**
 * Nobody hands in a try that ran out, so the student's next page finishes the course. Not part of
 * studentOf: the order routes call that inside the checkout queue, and finishing takes another one.
 */
async function finishTimedOut(me: Me) {
  const all = await triesStore(me.email).read();
  if (
    !Object.values(all)
      .flat()
      .some((a) => a.timedOut || isExpired(a))
  )
    return;
  const { live } = await studentOf(me.email);
  const tries = await triesStore(me.email).read();
  for (const course of live) {
    const final = tries[`${course.code}/${course.syllabus.at(-1)!.steps.at(-1)!.id}`];
    if (passedTry(final)?.timedOut) await finishCourse(me, course, final);
  }
}

/** What both lists and the course page say about one course, so they cannot disagree. */
function progressOf(course: LiveCourse, { access, locked, done }: Student) {
  const mine = done.find((p) => p.code === course.code);
  const ways = access(course);
  const finished = doneSteps(course, mine);
  const modules = course.syllabus.map(({ title, steps }) => ({
    title,
    steps: steps.length,
    stepsDone: steps.filter((s) => finished.has(s.id)).length,
  }));
  const left = course.syllabus.flatMap(({ steps }, m) =>
    steps
      .map(({ id, kind, title, durationSeconds }, i) => ({
        id,
        kind,
        title,
        durationSeconds,
        moduleNumber: m + 1,
        stepNumber: i + 1,
        positionSeconds: mine?.lessons?.[id]?.position ?? 0,
        thumbnailUrl: thumbnails[id] ?? null,
      }))
      .filter((s) => !finished.has(s.id)),
  );
  const next: LearningStep | null = ways.length
    ? (left.find((s) => s.id === mine?.last) ?? left[0] ?? null)
    : null;
  return {
    code: course.code,
    title: course.title,
    category: course.category,
    published: course.published,
    completedAt: mine?.completedAt ?? null,
    access: ways,
    locked: locked(course),
    modules,
    next,
  };
}

function certificateOf(
  course: LiveCourse,
  mine: Progress | undefined,
): LearningCourse["certificate"] {
  const finished = doneSteps(course, mine);
  const steps = course.syllabus.flatMap((m) => m.steps);
  const final = steps.at(-1)!;
  const lessons = steps.filter((s) => s.kind === "lesson");
  const quizzes = steps.filter((s) => s.kind === "quiz" && s !== final);
  const isDone = (s: { id: string }) => finished.has(s.id);
  return {
    status: mine?.status ?? "not_ready",
    lessonsDone: lessons.filter(isDone).length,
    lessons: lessons.length,
    quizzesPassed: quizzes.filter(isDone).length,
    quizzes: quizzes.length,
    finalQuiz: isDone(final) ? "passed" : finished.size === steps.length - 1 ? "open" : "locked",
    approval: course.rules.approveCertificates,
    remainingSeconds: lessons
      .filter((s) => !isDone(s))
      .reduce(
        (sum, s) => sum + s.durationSeconds - playedSeconds(mine?.lessons?.[s.id]?.played ?? []),
        0,
      ),
  };
}

/** What staff see of one student in one course (D59). Null when the student never had it. */
export async function progressFor(email: string, course: LiveCourse) {
  const student = await studentOf(email);
  const mine = student.done.find((p) => p.code === course.code);
  if (!mine) return null;
  const finished = doneSteps(course, mine);
  const tries = await triesStore(email).read();
  const handedIn = (id: string) =>
    (tries[`${course.code}/${id}`] ?? []).filter((a) => a.submittedAt);
  const modules = course.syllabus.map(({ title, steps }) => ({
    title,
    steps: steps.map((s) => {
      const saved = mine.lessons?.[s.id];
      const done = finished.has(s.id);
      const scores = handedIn(s.id).map(scoreOf);
      return {
        id: s.id,
        kind: s.kind,
        title: s.title,
        done,
        // The first steps of the design are done without a record of what was played.
        watchedPercent:
          s.kind === "quiz"
            ? null
            : done && !saved
              ? 100
              : Math.min(
                  100,
                  Math.round((playedSeconds(saved?.played ?? []) / s.durationSeconds) * 100) || 0,
                ),
        attempts: s.kind === "quiz" ? scores.length : null,
        bestPercent: scores.length ? Math.max(...scores) : null,
      };
    }),
  }));
  const times = [
    ...Object.values(mine.lessons ?? {}).map((l) => l.savedAt ?? 0),
    ...course.syllabus
      .flatMap((m) => m.steps)
      .flatMap((s) => handedIn(s.id).map((a) => Date.parse(a.submittedAt!))),
  ];
  const last = Math.max(0, ...times);
  return {
    modules,
    steps: modules.reduce((sum, m) => sum + m.steps.length, 0),
    stepsDone: finished.size,
    completedAt: mine.completedAt ?? null,
    /** Null when it was never recorded. */
    lastActiveAt: last ? new Date(last).toISOString() : null,
    certificateStatus: mine.status,
    canOpen: student.access(course).length > 0,
  };
}

async function learningOf(email: string): Promise<MyLearning> {
  const student = await studentOf(email);
  return {
    pass: student.pass,
    courses: student.done.map((mine) => {
      const course = student.live.find((c) => c.code === mine.code)!;
      return { ...progressOf(course, student), certificate: certificateOf(course, mine) };
    }),
  };
}

export async function certificatesOf(email: string, origin: string): Promise<LearningCertificates> {
  const { courses } = await learningOf(email);
  const issued = new Set(
    courses.filter((c) => c.certificate.status === "issued").map((c) => c.code),
  );
  const all = (await certificateStore.read()).flatMap((c) =>
    c.online ? [{ ...c, ...c.online }] : [],
  );
  const own = all.filter((c) => c.email === email);
  const ofDesign = all.filter(
    (c) =>
      c.email === null &&
      issued.has(c.courseCode) &&
      !own.some((o) => o.courseCode === c.courseCode),
  );
  return {
    certificates: [...own, ...ofDesign]
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number))
      .map((c) => ({
        number: c.number,
        status: c.status,
        courseCode: c.courseCode,
        courseTitle: c.courseTitle,
        category: c.category as LearningCourse["category"],
        studentName: c.studentName,
        trainerName: c.trainerName,
        completedAt: c.completedAt!,
        issuedAt: c.issuedAt,
        revokedAt: c.revokedAt,
        lessons: c.lessons,
        quizzes: c.quizzes,
        verificationUrl: `${origin}/verify/${c.token}`,
      })),
    // A closed course cannot be worked on; one that waits for approval is already finished.
    next:
      courses.find(
        ({ certificate: { status }, locked }) =>
          status === "awaiting_approval" || (status !== "issued" && !locked),
      ) ?? null,
  };
}

async function libraryCourse(
  course: LiveCourse,
  student: Student,
  email: string,
): Promise<LibraryCourse> {
  const { quote, promotion } = await onlineQuote(course, email);
  const steps = course.syllabus.flatMap((m) => m.steps);
  const lessons = steps.filter((s) => s.kind === "lesson").length;
  return {
    ...progressOf(course, student),
    trainer: course.trainer,
    lessons,
    quizzes: steps.length - lessons,
    durationSeconds: steps.reduce((sum, s) => sum + s.durationSeconds, 0),
    priceCents: course.priceCents,
    yourPriceCents: quote.totalCents,
    promotion,
    passEligible: course.passEligible,
    accessPeriod: course.accessPeriod,
    certificateStatus: student.done.find((p) => p.code === course.code)?.status ?? "not_ready",
  };
}

async function libraryOf(email: string): Promise<Library> {
  const student = await studentOf(email);
  return {
    pass: student.pass,
    passOffer: student.passOffer,
    courses: await Promise.all(
      student.live
        .filter((c) => c.published || student.access(c).length > 0)
        .map((course) => libraryCourse(course, student, email)),
    ),
  };
}

async function onlineCourse(course: LiveCourse, email: string): Promise<OnlineCourse> {
  const student = await studentOf(email);
  const summary = await libraryCourse(course, student, email);
  const open = summary.access.length > 0;
  const finished = doneSteps(
    course,
    student.done.find((p) => p.code === course.code),
  );
  const final = course.syllabus.at(-1)!.steps.at(-1)!;
  const allButFinal = finished.size >= summary.lessons + summary.quizzes - 1;
  return {
    ...summary,
    description: course.description,
    level: course.level,
    language: course.language,
    captions: course.captions,
    materials: course.materials,
    finalQuiz: true,
    certificate: true,
    syllabus: course.syllabus.map(({ title, steps }) => ({
      title,
      steps: steps.map((step) => {
        // One lesson is the free preview (D60). The final quiz opens after everything else.
        const state = !open
          ? step.id === course.freeId
            ? "free"
            : "locked"
          : finished.has(step.id)
            ? "done"
            : step === final && !allButFinal
              ? "locked"
              : "open";
        return { ...step, state };
      }),
    })),
    pass: student.pass,
    passOffer: student.passOffer,
    passCategories: student.live
      .filter((c) => c.published && c.passEligible)
      .map((c) => c.category),
  };
}

/** Unpublished, and not open to this student: the answer is the same as for no course. */
const isHidden = (course: LiveCourse, access: LearningCourse["access"]) =>
  !course.published && access.length === 0;

const lessonTexts: Record<string, string> = {
  "building-the-slides":
    "Turn the outline from the last lesson into five clear slides. Dr. KEO Dara shows the prompt he uses, then fixes what the AI gets wrong.",
  "reviewing-before-you-send":
    "A five-minute check that catches wrong numbers, invented sources and crowded slides before your deck goes out.",
};

/** The lesson this student may watch, or the error to return. Every lesson endpoint asks this. */
async function openLesson(
  cookies: Parameters<typeof requirePermission>[0],
  params: Record<string, string | readonly string[] | undefined>,
) {
  const me = await requirePermission(cookies, "own.records");
  if (me instanceof Response) return me;
  if (me.email === "profilefail@example.com") return problem(500, "server_error");
  const course = await liveCourseOf(params.code);
  if (!course) return problem(404, "course_not_found");
  const { syllabus, access } = await onlineCourse(course, me.email);
  if (isHidden(course, access)) return problem(404, "course_not_found");
  const moduleIndex = syllabus.findIndex((m) =>
    m.steps.some((s) => s.kind === "lesson" && s.id === params.id),
  );
  const step = syllabus[moduleIndex]?.steps.find((s) => s.id === params.id);
  if (!step) return problem(404, "lesson_not_found");
  const { state } = step;
  if (state === "locked") return problem(403, "no_access");
  return { me, course, syllabus, moduleNumber: moduleIndex + 1, step, state };
}

/** The quiz this student may take, or the error to return. Every quiz endpoint asks this. */
async function openQuiz(
  cookies: Parameters<typeof requirePermission>[0],
  params: Record<string, string | readonly string[] | undefined>,
) {
  const me = await requirePermission(cookies, "own.records");
  if (me instanceof Response) return me;
  if (me.email === "profilefail@example.com") return problem(500, "server_error");
  const course = await liveCourseOf(params.code);
  if (!course) return problem(404, "course_not_found");
  const { syllabus, access } = await onlineCourse(course, me.email);
  if (isHidden(course, access)) return problem(404, "course_not_found");
  const step = syllabus
    .flatMap((m) => m.steps)
    .find((s) => s.kind === "quiz" && s.id === params.id);
  if (!step) return problem(404, "quiz_not_found");
  if (access.length === 0) return problem(403, "no_access");
  if (step.state === "locked") return problem(403, "quiz_locked");
  const store = triesStore(me.email);
  const all = await store.read();
  const key = `${course.code}/${step.id}`;
  const tries = all[key] ?? [];
  return {
    me,
    course,
    tries,
    step,
    done: step.state === "done",
    save: (next: typeof tries) => updateTries(me.email, (now) => ({ ...now, [key]: next })),
    /** False when the try was closed meanwhile: another page may have found its time up. */
    change: async (id: string, change: Partial<(typeof tries)[number]>) => {
      let changed = false as boolean;
      const now = await updateTries(me.email, (all) => ({
        ...all,
        [key]: (all[key] ?? []).map((a) => {
          if (a.id !== id || a.submittedAt || isExpired(a)) return a;
          changed = true;
          return { ...a, ...change };
        }),
      }));
      return changed ? now[key]! : null;
    },
    /** Read again after a write: a pass changes the course. */
    view: async (attemptId?: string) => {
      const { syllabus } = await onlineCourse(course, me.email);
      const now = (await store.read())[key] ?? [];
      const { state } = syllabus.flatMap((m) => m.steps).find((s) => s.id === step.id)!;
      const shown = now.find((a) => a.id === attemptId);
      return HttpResponse.json(quizView(course, syllabus, step, state === "done", now, shown));
    },
  };
}
const answersSchema = z.object({ answers: z.record(z.string(), z.array(z.string()).max(50)) });

// One allowance for a slow connection, and how much unused time a later save may still use.
const ALLOWANCE_SECONDS = 5;
const CARRY_MS = 10_000;

/** D55, proposed: the time to pay, as for joining the membership. */
const twoDays = () => new Date(Date.now() + 2 * 86_400_000).toISOString();
const orderAnswer = (order: Awaited<ReturnType<typeof learningOrder>>) =>
  order instanceof Response
    ? order
    : HttpResponse.json({ payToken: order.payToken }, { status: order.created ? 201 : 200 });

export const learningHandlers: RequestHandler[] = [
  http.get("/api/v1/me/learning", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    await finishTimedOut(me);
    return HttpResponse.json(await learningOf(me.email));
  }),

  http.get("/api/v1/me/learning/certificates", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    await finishTimedOut(me);
    return HttpResponse.json(await certificatesOf(me.email, new URL(request.url).origin), {
      headers: { "Cache-Control": "no-store" },
    });
  }),

  http.get("/api/v1/me/online-courses", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    await finishTimedOut(me);
    return HttpResponse.json(await libraryOf(me.email));
  }),

  http.get("/api/v1/me/online-courses/:code", async ({ cookies, params }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    const course = await liveCourseOf(params.code);
    if (!course) return problem(404, "course_not_found");
    await finishTimedOut(me);
    const found = await onlineCourse(course, me.email);
    return isHidden(course, found.access)
      ? problem(404, "course_not_found")
      : HttpResponse.json(found);
  }),

  http.post("/api/v1/me/online-courses/:code/order", async ({ request, cookies, params }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    const course = await liveCourseOf(params.code);
    if (!course) return problem(404, "course_not_found");
    const code = await readPromoCode(request);
    if (code instanceof Response) return code;
    return orderAnswer(
      await learningOrder(
        me,
        "online_course",
        course.code,
        async (openCode) => {
          // Taken offline, also while this waited: only an order made before can still be paid.
          if (!(await liveCourseOf(course.code))?.published) return "keep";
          const student = await studentOf(me.email, true);
          if (student.removed(course) || student.locked(course) === "revoked")
            return problem(409, "access_revoked");
          if (student.access(course).some((a) => a.source !== "pass"))
            return problem(409, "already_owned");
          // Read here, so a price saved while this waited counts.
          const { priceCents, accessPeriod } = await saleOf(course.code);
          const { quote, codeError } = await onlineQuote(
            { ...course, priceCents },
            me.email,
            code === undefined ? openCode : code,
          );
          // A code kept from the open order that no longer counts is dropped without a word.
          if (code && codeError) return fieldErrors({ promoCode: codeError });
          return {
            kind: "online_course",
            courseCode: course.code,
            title: course.title,
            quote,
            accessPeriod,
            payBy: twoDays(),
          } satisfies Purchase;
        },
        code,
      ),
    );
  }),

  http.post("/api/v1/me/learning-pass/order", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    if (me.email === "profilefail@example.com") return problem(500, "server_error");
    return orderAnswer(
      await learningOrder(me, "learning_pass", null, async () => {
        const { pass, passOffer, passRemoved } = await studentOf(me.email, true);
        if (passRemoved) return problem(409, "pass_unavailable");
        const priceCents = pass ? pass.renewalPriceCents : passOffer?.priceCents;
        if (pass && pass.status !== "grace" && priceCents === null)
          return problem(409, "already_active");
        if (priceCents == null) return problem(409, "pass_unavailable");
        return {
          kind: "learning_pass",
          courseCode: null,
          title: "Learning pass",
          // D35: the member discount never applies to the pass.
          quote: oneLine("learning_pass", null, "Learning pass", priceCents, null),
          payBy: pass?.graceUntil ?? twoDays(),
        } satisfies Purchase;
      }),
    );
  }),

  http.get("/api/v1/me/online-courses/:code/lessons/:id", async ({ cookies, params }) => {
    await delay(300);
    const found = await openLesson(cookies, params);
    if (found instanceof Response) return found;
    const { me, course, syllabus, moduleNumber, step, state } = found;
    await finishTimedOut(me);
    const watcher = await watchStore(me.email).read();
    const key = `${course.code}/${step.id}`;
    if (state !== "free" && !watcher.openedAt[key])
      await watchStore(me.email).write({
        ...watcher,
        openedAt: { ...watcher.openedAt, [key]: Date.now() },
      });
    const student = await studentOf(me.email);
    const saved =
      state === "free"
        ? undefined
        : student.done.find((p) => p.code === course.code)?.lessons?.[step.id];
    const position = saved?.position ?? 0;
    return HttpResponse.json({
      code: course.code,
      courseTitle: course.title,
      id: step.id,
      title: step.title,
      description: lessonTexts[step.id] ?? null,
      moduleNumber,
      durationSeconds: step.durationSeconds,
      captions: course.captions.filter((c) => !course.missingCaptions[step.id]?.includes(c)),
      state,
      positionSeconds: position >= step.durationSeconds ? 0 : position,
      watchedSeconds: Math.floor(playedSeconds(saved?.played ?? [])),
      requiredSeconds: required(course, step.durationSeconds),
      files: state === "free" ? [] : (course.files[step.id] ?? []),
      syllabus,
    } satisfies OnlineLesson);
  }),

  http.put(
    "/api/v1/me/online-courses/:code/lessons/:id/progress",
    async ({ cookies, params, request }) => {
      const found = await openLesson(cookies, params);
      if (found instanceof Response) return found;
      const { me, course, step, state } = found;
      if (state === "free") return problem(403, "no_access");
      const second = z.number().min(0).max(step.durationSeconds);
      const parsed = z
        .object({
          positionSeconds: second,
          played: z.array(z.tuple([second, second]).refine(([from, to]) => from < to)).max(200),
        })
        .safeParse(await request.json().catch(() => null));
      if (!parsed.success) return problem(400, "validation_error");

      const student = await studentOf(me.email);
      const before = student.done.find((p) => p.code === course.code)?.lessons?.[step.id];
      const watcher = await watchStore(me.email).read();
      const now = Date.now();
      const anchor = Math.max(
        watcher.creditedUntil,
        watcher.openedAt[`${course.code}/${step.id}`] ?? now,
      );
      const limit = Math.max(0, ((now - anchor) / 1000) * TOP_SPEED + ALLOWANCE_SECONDS);
      const played = creditPlayed(before?.played ?? [], parsed.data.played, limit);
      const seconds = playedSeconds(played);
      const credited = seconds - playedSeconds(before?.played ?? []);
      const done = state === "done" || seconds >= required(course, step.durationSeconds);
      // Moving the slider does not start a course: something has to be watched.
      if (seconds > 0) {
        const mine = watcher.courses.find((c) => c.code === course.code);
        const lesson = { position: parsed.data.positionSeconds, played, done, savedAt: now };
        await watchStore(me.email).write({
          ...watcher,
          creditedUntil: Math.max(now - CARRY_MS, anchor + (credited / TOP_SPEED) * 1000),
          courses: [
            {
              code: course.code,
              last: step.id,
              lessons: { ...mine?.lessons, [step.id]: lesson },
            },
            ...watcher.courses.filter((c) => c !== mine),
          ],
        });
      }
      return HttpResponse.json({
        watchedSeconds: Math.floor(seconds),
        done,
      });
    },
  ),

  http.get(
    "/api/v1/me/online-courses/:code/lessons/:id/files/:fileId",
    async ({ cookies, params }) => {
      const found = await openLesson(cookies, params);
      if (found instanceof Response) return found;
      if (found.state === "free") return problem(403, "no_access");
      const file = found.course.files[found.step.id]?.find((f) => f.id === params.fileId);
      if (!file) return problem(404, "file_not_found");
      return sampleFile(file, found.course.title);
    },
  ),

  http.get("/api/v1/me/online-courses/:code/quizzes/:id", async ({ cookies, params }) => {
    await delay(300);
    const found = await openQuiz(cookies, params);
    if (found instanceof Response) return found;
    await finishTimedOut(found.me);
    return found.view();
  }),

  http.post("/api/v1/me/online-courses/:code/quizzes/:id/attempts", ({ cookies, params }) =>
    oneAtATime(async () => {
      const found = await openQuiz(cookies, params);
      if (found instanceof Response) return found;
      const { course, tries, step, done, save, view } = found;
      if (done) return problem(409, "already_passed");
      if (!openTry(tries)) {
        if (triesLeft(tries, course.rules.triesPerDay) === 0) return problem(409, "no_tries_left");
        await save([...tries, newTry(course, step.id)]);
      }
      return view();
    }),
  ),

  http.put(
    "/api/v1/me/online-courses/:code/quizzes/:id/attempts/:attemptId",
    ({ cookies, params, request }) =>
      oneAtATime(async () => {
        const found = await openQuiz(cookies, params);
        if (found instanceof Response) return found;
        const { tries, change } = found;
        const attempt = tries.find((a) => a.id === params.attemptId);
        if (!attempt) return problem(404, "attempt_not_found");
        if (attempt.submittedAt || isExpired(attempt)) return problem(409, "attempt_closed");
        const parsed = answersSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success || !answersFit(attempt, parsed.data.answers, false))
          return problem(400, "validation_error");
        const { answers } = parsed.data;
        if (!(await change(attempt.id, { answers }))) return problem(409, "attempt_closed");
        return new HttpResponse(null, { status: 204 });
      }),
  ),

  http.post(
    "/api/v1/me/online-courses/:code/quizzes/:id/attempts/:attemptId/submit",
    ({ cookies, params, request }) =>
      oneAtATime(async () => {
        const found = await openQuiz(cookies, params);
        if (found instanceof Response) return found;
        const { me, course, step, tries, change, view } = found;
        const attempt = tries.find((a) => a.id === params.attemptId);
        if (!attempt) return problem(404, "attempt_not_found");
        const parsed = answersSchema.safeParse(await request.json().catch(() => null));
        const submitted = Date.now();
        const closed = Boolean(attempt.submittedAt) || isExpired(attempt, submitted);
        if (!parsed.success || !answersFit(attempt, parsed.data.answers, !closed))
          return problem(400, "validation_error");
        const { answers } = parsed.data;
        let now = tries;
        if (!closed) {
          const submittedAt = new Date(submitted).toISOString();
          const changed = await change(attempt.id, { answers, submittedAt });
          if (!changed) return problem(409, "attempt_closed");
          now = changed;
        } else if (!attempt.submittedAt || !sameAnswers(attempt, answers))
          return problem(409, "attempt_closed");
        // Also when handed in again, in case the first time stopped halfway: it is recorded once.
        if (step.id === course.syllabus.at(-1)!.steps.at(-1)!.id)
          await finishCourse(me, course, now);
        return view(attempt.id);
      }),
  ),
];
