import { http, HttpResponse, type RequestHandler } from "msw";

import type { StudentProgress, StudentRow } from "@/features/admin/online-courses/api";

import { studentUser } from "../session";
import { accessList } from "./course-access";
import { progressFor } from "./learning";
import { liveCourseOf, type LiveCourse } from "./published";
import { pageOf, problem } from "./store";
import { found } from "./studio";

// shortcut: the sample student accounts share one student id, so this one stands for STU-2026-00003.
const LEARNER = "student@example.com";

/**
 * Fixed made-up learning for a student of the sample list, steps done in order. Nothing is done yet
 * by a student who was given or bought the course here.
 */
function sampleProgress(studentId: string, course: LiveCourse, inSample: boolean) {
  const all = course.syllabus.flatMap((m) => m.steps);
  let seed = 0;
  if (inSample)
    for (const char of `${studentId}/${course.code}`) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const stepsDone = seed % (all.length + 1);
  const half = 20 + (seed % 60);
  let index = 0;
  let touched = stepsDone > 0;
  const modules = course.syllabus.map(({ title, steps }) => ({
    title,
    steps: steps.map((s) => {
      const i = index++;
      const done = i < stepsDone;
      // Only the step after the last done one can be begun.
      const next = i === stepsDone && seed % 2 === 1;
      if (next) touched = true;
      const quiz = s.kind === "quiz";
      const pass = course.rules.passPercent;
      return {
        id: s.id,
        kind: s.kind,
        title: s.title,
        done,
        watchedPercent: quiz ? null : done ? 100 : next ? half : 0,
        attempts: !quiz ? null : done ? 1 + ((seed + i) % 2) : next ? 1 : 0,
        bestPercent: !quiz
          ? null
          : done
            ? Math.min(100, pass + ((seed + i * 7) % 21))
            : next
              ? pass - 20
              : null,
      };
    }),
  }));
  const day = String(1 + (seed % 28)).padStart(2, "0");
  const lastActiveAt = touched ? new Date(`2026-12-${day}T09:00:00+07:00`).toISOString() : null;
  const finished = stepsDone === all.length;
  return {
    modules,
    steps: all.length,
    stepsDone,
    completedAt: finished ? lastActiveAt : null,
    lastActiveAt,
    certificateStatus: finished ? ("issued" as const) : ("not_ready" as const),
  };
}

/** Everyone who has or had the course, by student id. Named fields only: no contact or payment. */
async function studentsOf(code: string) {
  const course = await liveCourseOf(code);
  const students = new Map<string, StudentProgress>();
  if (!course) return students;
  const access = await accessList();
  // shortcut: a row waiting for Finance does not count, also when it is a renewal.
  const had = access.filter((a) => a.courseCode === code && a.status !== "waiting");
  const inSample = new Set(had.filter((a) => a.id.startsWith("access-")).map((a) => a.studentId));
  const learner = studentUser(LEARNER);
  const real = await progressFor(LEARNER, course);
  const names = new Map(had.map((a) => [a.studentId, a.studentName]));
  if (real) names.set(learner.id, learner.name);
  for (const [studentId, name] of names) {
    const open = access.some(
      (a) =>
        a.studentId === studentId &&
        a.status === "active" &&
        (a.courseCode === code || (a.courseCode === null && course.passEligible)),
    );
    const mine =
      studentId === learner.id && real
        ? real
        : { ...sampleProgress(studentId, course, inSample.has(studentId)), canOpen: open };
    students.set(studentId, {
      studentId,
      name,
      stepsDone: mine.stepsDone,
      steps: mine.steps,
      completedAt: mine.completedAt,
      lastActiveAt: mine.lastActiveAt,
      course: { code: course.code, title: course.title },
      certificateStatus: mine.certificateStatus,
      canOpen: mine.canOpen,
      modules: mine.modules,
    });
  }
  return students;
}

const rowOf = ({
  studentId,
  name,
  stepsDone,
  steps,
  completedAt,
  lastActiveAt,
}: StudentProgress): StudentRow => ({
  studentId,
  name,
  stepsDone,
  steps,
  completedAt,
  lastActiveAt,
});

export const studentProgressHandlers: RequestHandler[] = [
  http.get("/api/v1/online-courses/:code/students", async ({ cookies, params, request }) => {
    const ctx = await found(cookies, params.code, "online.edit");
    if (ctx instanceof Response) return ctx;
    const query = new URL(request.url).searchParams;
    const q = (query.get("q") ?? "").trim().toLowerCase();
    const rows = [...(await studentsOf(ctx.course.code)).values()]
      .map(rowOf)
      .filter((s) => `${s.name}\n${s.studentId}`.toLowerCase().includes(q))
      // Last active first; never active last.
      .sort(
        (a, b) =>
          (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? "") ||
          a.name.localeCompare(b.name),
      );
    query.set("pageSize", query.get("limit") ?? "");
    const { items, page, total, pageSize } = pageOf(rows, query);
    return HttpResponse.json({
      students: items,
      page,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  }),
  http.get("/api/v1/online-courses/:code/students/:studentId", async ({ cookies, params }) => {
    const ctx = await found(cookies, params.code, "online.edit");
    if (ctx instanceof Response) return ctx;
    const progress = (await studentsOf(ctx.course.code)).get(String(params.studentId));
    return progress ? HttpResponse.json({ progress }) : problem(404, "student_not_found");
  }),
];
