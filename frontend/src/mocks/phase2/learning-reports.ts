import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { buildOnlineIncome, parseFinanceFilters } from "@/features/admin/finance/report";
import type { LearningReport } from "@/features/admin/reports/api";
import { parseReportFilters, type ReportFilters } from "@/features/admin/reports/compute";
import { catalog, type CatalogCourse } from "@/features/learning/data";

import { paymentsStore } from "./payments";
import { allCourses } from "./published";
import { requirePermission } from "./store";

type Event = {
  day: string;
  learner: string;
  code: string;
  kind: "lesson" | "quiz_passed" | "quiz_failed" | "course";
};

const LAST_DAY = "2026-12-30";

// shortcut: fixed sample activity, it does not follow what the demo student does; the API will count
// real progress.
export const sampleEvents: Event[] = Array.from({ length: 24 }, (_, i) => i).flatMap((i) => {
  const learner = `learner-${i + 1}`;
  // Every third learner takes a second course.
  const courses = [catalog[i % catalog.length]!];
  if (i % 3 === 0) courses.push(catalog[(i + 2) % catalog.length]!);
  return courses.flatMap((course, n) => {
    const events: Event[] = [];
    let time = Date.UTC(2026, 9, 1 + ((i * 7 + n * 23) % 75));
    const add = (kind: Event["kind"]) => {
      const day = new Date(time).toISOString().slice(0, 10);
      if (day <= LAST_DAY) events.push({ day, learner, code: course.code, kind });
    };
    const steps = course.syllabus.flatMap((m) => m.steps);
    steps.forEach((step, s) => {
      time += ((i + s) % 4) * 86_400_000;
      if (step.kind === "lesson") return add("lesson");
      if ((i + s) % 3 === 0) add("quiz_failed");
      add("quiz_passed");
    });
    // The loop drops what lies after the last day, so only a full run finished the course.
    if (events.filter((e) => e.kind !== "quiz_failed").length === steps.length) add("course");
    return events;
  });
});

function counts(events: Event[]) {
  const of = (kind: Event["kind"]) => events.filter((e) => e.kind === kind).length;
  const tries = of("quiz_passed") + of("quiz_failed");
  return {
    activeLearners: new Set(events.map((e) => e.learner)).size,
    lessonsFinished: of("lesson"),
    quizTries: tries,
    quizPassPercent: tries > 0 ? Math.round((of("quiz_passed") / tries) * 100) : null,
    coursesFinished: of("course"),
  };
}

function learningReport(
  courses: CatalogCourse[],
  { from, to, category, groupBy }: ReportFilters,
): LearningReport {
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const events = sampleEvents.filter(
    (e) =>
      (!from || e.day >= from) &&
      (!to || e.day <= to) &&
      (!category || byCode.get(e.code)!.category === category),
  );
  const groups = (key: (e: Event) => string) =>
    [...Map.groupBy(events, key)].sort(([a], [b]) => a.localeCompare(b));

  return {
    summary: counts(events),
    byPeriod: groups((e) => e.day.slice(0, groupBy === "day" ? 10 : 7)).map(([period, list]) => {
      const { activeLearners, lessonsFinished, quizTries, coursesFinished } = counts(list);
      return { period, activeLearners, lessonsFinished, quizTries, coursesFinished };
    }),
    byCourse: groups((e) => e.code).map(([code, list]) => {
      const { title, category } = byCode.get(code)!;
      return { code, title, category, ...counts(list) };
    }),
  };
}

export const learningReportsHandlers: RequestHandler[] = [
  http.get("/api/v1/reports/learning", async ({ request, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "academy.manage");
    if (me instanceof Response) return me;
    const filters = parseReportFilters(new URL(request.url).searchParams);
    return HttpResponse.json(learningReport(await allCourses(), filters));
  }),

  http.get("/api/v1/reports/online-income", async ({ request, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "finance.view");
    if (me instanceof Response) return me;
    const filters = parseFinanceFilters(new URL(request.url).searchParams);
    return HttpResponse.json(buildOnlineIncome(await paymentsStore.read(), filters));
  }),
];
