import { delay, http, HttpResponse } from "msw";

import type {
  Assessments,
  Attendance,
  BatchAttendance,
  RosterRow,
  Session,
  TrainerBatch,
} from "@/features/admin/trainer-portal/api";
import {
  marksSchema,
  resultsSchema,
  type ResultsInput,
} from "@/features/admin/trainer-portal/schema";
import { khDay } from "@/features/admin/trainer-portal/shared";
import { parseReportFilters } from "@/features/admin/reports/compute";
import type { AttendanceReport } from "@/features/admin/reports/api";

import {
  attendanceRate,
  attendanceTally,
  loadBatches,
  saveRecord,
  view,
  type BatchView,
} from "./batches-store";
import { fieldErrors, problem, recordAudit, requirePermission } from "./store";

const toSession = (b: BatchView, s: BatchView["record"]["sessions"][number]): Session => ({
  ...s,
  attendanceTaken: Object.keys(b.record.marks[s.id] ?? {}).length > 0,
});

function toBatch(b: BatchView): TrainerBatch {
  const { id, code, title, category, mode, startsAt, endsAt, venue } = b.course;
  const { sessions, meetingUrl, completionRules } = b.record;
  const next = b.status !== "cancelled" && sessions.find((s) => new Date(s.endsAt) > new Date());
  return {
    id,
    code,
    courseTitle: title,
    category,
    mode,
    status: b.status,
    startsAt,
    endsAt,
    venue,
    meetingUrl,
    confirmedSeats: b.roster.length,
    sessionCount: sessions.length,
    nextSession: next ? { id: next.id, startsAt: next.startsAt } : null,
    assessment: completionRules.assessment,
  };
}

/** Only the three fields a trainer may see (D30). */
const sorted = (b: BatchView): RosterRow[] =>
  b.roster
    .map(({ reference, name, organization }) => ({ reference, name, organization }))
    .sort((a, b) => a.name.localeCompare(b.name));
const notFound = () => problem(404, "batch_not_found");

type Cookies = Partial<Record<string, string>>;

/** The batches assigned to this trainer account, which is linked to its TRN- profile by name. */
async function assigned(name: string) {
  const ctx = await loadBatches();
  const trainerId = ctx.trainers.find((t) => t.name === name)?.id;
  return ctx.courses
    .map((c) => view(ctx, c))
    .filter((b) => b.status !== "draft" && b.trainers.some((t) => t.id === trainerId));
}

/** The batch this person may mark, or the error to return. */
async function markable(cookies: Cookies, id: unknown) {
  const me = await requirePermission(cookies, "attendance.mark");
  if (me instanceof Response) return me;
  const ctx = await loadBatches();
  const course = ctx.courses.find((c) => c.id === id);
  if (!course) return notFound();
  const batch = view(ctx, course);
  if (me.role === "trainer") {
    const trainerId = ctx.trainers.find((t) => t.name === me.name)?.id;
    if (batch.status === "draft" || !batch.trainers.some((t) => t.id === trainerId))
      return notFound();
  }
  return { me, ctx, batch };
}

const attendanceOf = (b: BatchView, s: BatchView["record"]["sessions"][number]): Attendance => ({
  session: toSession(b, s),
  rows: sorted(b).map((r) => ({ ...r, status: b.record.marks[s.id]?.[r.reference] ?? null })),
});
const assessmentsOf = (b: BatchView): Assessments => ({
  completionRules: b.record.completionRules,
  rows: sorted(b).map((r) => ({ ...r, result: b.record.results[r.reference] ?? null })),
});

const ATTENDANCE = "/api/v1/batches/:id/sessions/:sessionId/attendance";
const ASSESSMENTS = "/api/v1/batches/:id/assessments";

export const trainerHandlers = [
  http.get("/api/v1/trainer/batches", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.batches");
    if (me instanceof Response) return me;
    await delay(300);
    const batches = (await assigned(me.name))
      .map(toBatch)
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
    return HttpResponse.json({ batches });
  }),

  http.get("/api/v1/trainer/batches/:id", async ({ cookies, params }) => {
    const me = await requirePermission(cookies, "own.batches");
    if (me instanceof Response) return me;
    await delay(300);
    const found = (await assigned(me.name)).find((b) => b.course.id === params.id);
    if (!found) return notFound();
    return HttpResponse.json({
      batch: toBatch(found),
      sessions: found.record.sessions.map((s) => toSession(found, s)),
      roster: sorted(found),
    });
  }),

  http.get(ATTENDANCE, async ({ cookies, params }) => {
    const found = await markable(cookies, params.id);
    if (found instanceof Response) return found;
    await delay(300);
    const session = found.batch.record.sessions.find((s) => s.id === params.sessionId);
    if (!session) return problem(404, "session_not_found");
    return HttpResponse.json(attendanceOf(found.batch, session));
  }),

  http.patch(ATTENDANCE, async ({ cookies, params, request }) => {
    const found = await markable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch: b } = found;
    const session = b.record.sessions.find((s) => s.id === params.sessionId);
    if (!session) return problem(404, "session_not_found");
    if (b.status === "draft" || b.status === "cancelled") return problem(409, "invalid_status");
    if (khDay(session.startsAt) > khDay(new Date())) return problem(409, "session_not_started");
    const input = marksSchema.safeParse(await request.json().catch(() => null));
    const enrolled = new Set(b.roster.map((r) => r.reference));
    if (!input.success || input.data.marks.some((m) => !enrolled.has(m.reference))) {
      return fieldErrors({ marks: "marksInvalid" });
    }
    const marks = (b.record.marks[session.id] ??= {});
    const changes = input.data.marks
      .filter((m) => marks[m.reference] !== m.status)
      .map((m) => ({ field: m.reference, from: marks[m.reference] ?? null, to: m.status }));
    for (const m of input.data.marks) marks[m.reference] = m.status;
    await saveRecord(ctx, b.record);
    if (changes.length) {
      await recordAudit(me, {
        action: "attendance.marked",
        objectType: "attendance",
        objectId: session.id,
        changes,
      });
    }
    return HttpResponse.json(attendanceOf(b, session));
  }),

  http.get("/api/v1/batches/:id/attendance", async ({ cookies, params }) => {
    const me = await requirePermission(cookies, "batches.manage");
    if (me instanceof Response) return me;
    await delay(300);
    const ctx = await loadBatches();
    const course = ctx.courses.find((c) => c.id === params.id);
    if (!course) return notFound();
    const b = view(ctx, course);
    const body: BatchAttendance = {
      sessions: b.record.sessions.map((s) => toSession(b, s)),
      rows: b.roster
        .map(({ reference, studentId, name, organization }) => {
          const tally = attendanceTally(b, [reference]);
          return {
            reference,
            studentId,
            name,
            organization,
            marks: Object.fromEntries(
              b.record.sessions.map((s) => [s.id, b.record.marks[s.id]?.[reference] ?? null]),
            ),
            attended: tally.present + tally.late,
            unmarked: tally.unmarked,
            attendanceRate: attendanceRate(tally),
          };
        })
        .sort((x, y) => x.name.localeCompare(y.name)),
      attendanceRate: attendanceRate(attendanceTally(b)),
    };
    return HttpResponse.json(body);
  }),

  http.get("/api/v1/reports/students/overview", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "batches.manage");
    if (me instanceof Response) return me;
    await delay(300);
    const { from, to, category } = parseReportFilters(new URL(request.url).searchParams);
    const ctx = await loadBatches();
    const summary = { sessions: 0, present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
    const byBatch: AttendanceReport["byBatch"] = [];
    for (const course of ctx.courses) {
      const b = view(ctx, course);
      if (b.status === "cancelled" || (category && course.category !== category)) continue;
      const tally = attendanceTally(b, undefined, (s) => {
        const day = khDay(s.endsAt);
        return (!from || day >= from) && (!to || day <= to);
      });
      if (!tally.sessions) continue;
      for (const key of Object.keys(summary) as (keyof typeof summary)[])
        summary[key] += tally[key];
      byBatch.push({
        batchId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        category: course.category,
        status: b.status,
        sessions: tally.sessions,
        participants: b.roster.length,
        attendanceRate: attendanceRate(tally),
        unmarked: tally.unmarked,
      });
    }
    byBatch.sort((x, y) => x.courseCode.localeCompare(y.courseCode));
    const body: AttendanceReport = {
      summary: { ...summary, attendanceRate: attendanceRate(summary) },
      byBatch,
    };
    return HttpResponse.json(body);
  }),

  http.get(ASSESSMENTS, async ({ cookies, params }) => {
    const found = await markable(cookies, params.id);
    if (found instanceof Response) return found;
    await delay(300);
    if (found.batch.record.completionRules.assessment === "none") {
      return problem(409, "assessment_not_required");
    }
    return HttpResponse.json(assessmentsOf(found.batch));
  }),

  http.patch(ASSESSMENTS, async ({ cookies, params, request }) => {
    const found = await markable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch: b } = found;
    const { assessment, passMark } = b.record.completionRules;
    if (assessment === "none") return problem(409, "assessment_not_required");
    if (b.status !== "running" && b.status !== "completed") return problem(409, "invalid_status");
    const input = resultsSchema(assessment).safeParse(await request.json().catch(() => null));
    const results = input.success ? (input.data as ResultsInput).results : [];
    const enrolled = new Set(b.roster.map((r) => r.reference));
    if (!results.length || results.some((r) => !enrolled.has(r.reference))) {
      return fieldErrors({ results: "resultsInvalid" });
    }
    const changes = [];
    for (const row of results) {
      const next =
        "score" in row
          ? { score: row.score, passed: row.score >= (passMark ?? 0) }
          : { score: null, passed: row.passed };
      const old = b.record.results[row.reference] ?? null;
      if (old?.score === next.score && old.passed === next.passed) continue;
      changes.push({ field: row.reference, from: old, to: next });
      b.record.results[row.reference] = next;
    }
    await saveRecord(ctx, b.record);
    if (changes.length) {
      await recordAudit(me, {
        action: "assessment.recorded",
        objectType: "assessment",
        objectId: b.course.id,
        changes,
      });
    }
    return HttpResponse.json(assessmentsOf(b));
  }),
];
