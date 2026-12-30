import { delay, getResponse, http, HttpResponse, type RequestHandler } from "msw";
import { z } from "zod";

import type { AdminBatch, TrainerOverlap } from "@/features/admin/batches/api";
import { batchSchema, generateSchema, sessionSchema } from "@/features/admin/batches/schema";
import { nextCourseCode } from "@/features/admin/courses/code";
import type { Session } from "@/features/admin/trainer-portal/api";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { BatchStatus } from "@/lib/api/phase2";

import type { StoredAdminCourse } from "../admin-courses";
import { readCourses, writeCourses } from "../courses-store";
import { writeRegistrations } from "../registrations-store";
import {
  loadBatches,
  releasePayments,
  saveRecord,
  view,
  type BatchRecord,
  type Batches,
  type BatchView,
} from "./batches-store";
import { certificatesHandlers } from "./certificates";
import { reservedCodes } from "./published";
import { fieldErrors, pageOf, problem, recordAudit, requirePermission, textError } from "./store";

// Batches, sessions, trainers and roster moves (P2.1-05, P2.1-06 draft).
// shortcut: automatic status changes (full, closed, running) are derived on read and not audited.

const toSession = (record: BatchRecord, s: BatchRecord["sessions"][number]): Session => ({
  ...s,
  attendanceTaken: Object.keys(record.marks[s.id] ?? {}).length > 0,
});
const sessionsOf = ({ record }: BatchView) => record.sessions.map((s) => toSession(record, s));

function toAdminBatch(v: BatchView): AdminBatch {
  const { course, record } = v;
  const { id, code, category, mode, startsAt, endsAt, deadline, capacity, venue } = course;
  return {
    id,
    code,
    courseTitle: course.title,
    category,
    mode,
    status: v.status,
    courseStatus: course.status,
    startsAt,
    endsAt,
    deadline,
    capacity,
    confirmedSeats: v.roster.length,
    heldSeats: v.heldSeats,
    seatsLeft: v.seatsLeft,
    venue,
    meetingUrl: record.meetingUrl,
    trainers: v.trainers,
    sessionCount: record.sessions.length,
    completionRules: record.completionRules,
    updatedAt: course.updatedAt,
  };
}

const STATUSES: BatchStatus[] = [
  "draft",
  "open",
  "full",
  "closed",
  "running",
  "completed",
  "cancelled",
];
const FROM: Record<"open" | "closed" | "completed" | "cancelled", BatchStatus[]> = {
  open: ["closed"],
  closed: ["open", "full"],
  completed: ["running"],
  cancelled: ["open", "full", "closed", "running"],
};
const statusSchema = z.enum(["open", "closed", "completed", "cancelled"]);

type Cookies = Partial<Record<string, string>>;

/** The signed-in staff member and the batch, or the error to return. */
async function find(cookies: Cookies, id: unknown) {
  const me = await requirePermission(cookies, "batches.manage");
  if (me instanceof Response) return me;
  await delay(150);
  const ctx = await loadBatches();
  const course = ctx.courses.find((c) => c.id === id);
  return course ? { me, ctx, batch: view(ctx, course) } : problem(404, "batch_not_found");
}

/** As `find`, for writes that a finished or archived batch no longer takes. */
async function findWritable(cookies: Cookies, id: unknown) {
  const found = await find(cookies, id);
  if (found instanceof Response) return found;
  const { status, course } = found.batch;
  return status === "completed" || status === "cancelled" || course.status === "archived"
    ? problem(409, "invalid_status")
    : found;
}

const body = (request: Request) => request.json().catch(() => null);

function invalid(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return fieldErrors(errors);
}

/** Saves course fields and returns the stored course, also into `ctx`. */
async function saveCourse(ctx: Batches, id: string, patch: Partial<StoredAdminCourse>) {
  const all = await readCourses();
  const index = all.findIndex((c) => c.id === id);
  all[index] = { ...all[index]!, ...patch, updatedAt: new Date().toISOString() };
  await writeCourses(all);
  ctx.courses[ctx.courses.findIndex((c) => c.id === id)] = all[index];
  return all[index];
}

const withinDates = (
  startsAt: string,
  endsAt: string,
  batch: { startsAt: string; endsAt: string },
) =>
  cambodiaDay(startsAt) >= cambodiaDay(batch.startsAt) &&
  cambodiaDay(endsAt) <= cambodiaDay(batch.endsAt);

function overlaps(ctx: Batches, batch: BatchView, sessions: Session[] | BatchRecord["sessions"]) {
  const others = ctx.courses
    .filter((c) => c.id !== batch.course.id)
    .map((c) => view(ctx, c))
    .filter((v) => v.status !== "cancelled");
  return batch.trainers.flatMap((trainer) =>
    others
      .filter((o) => o.trainers.some((t) => t.id === trainer.id))
      .flatMap((o) =>
        sessions.flatMap((s) =>
          o.record.sessions
            .filter(
              (x) =>
                Date.parse(x.startsAt) < Date.parse(s.endsAt) &&
                Date.parse(s.startsAt) < Date.parse(x.endsAt),
            )
            .map((x): TrainerOverlap => ({
              trainerId: trainer.id,
              trainerName: trainer.name,
              sessionId: s.id,
              startsAt: s.startsAt,
              otherBatchCode: o.course.code,
              otherStartsAt: x.startsAt,
            })),
        ),
      ),
  );
}

const otherOfferings = (ctx: Batches, course: StoredAdminCourse) =>
  ctx.courses.filter(
    (c) =>
      c.id !== course.id &&
      c.category === course.category &&
      c.level === course.level &&
      c.part === course.part &&
      c.title === course.title,
  );

/** Asks the certificates mock, which keeps its store to itself. */
async function hasCertificate(request: Request, reference: string) {
  const url = new URL(`/api/v1/certificates?q=${reference}`, request.url);
  const response = await getResponse(
    certificatesHandlers,
    new Request(url, { headers: request.headers }),
    { baseUrl: url.origin },
  );
  const found = (await response?.json()) as
    { certificates?: { reference: string; status: string }[] } | undefined;
  return !!found?.certificates?.some((c) => c.reference === reference && c.status === "valid");
}

const audit = (
  me: Parameters<typeof recordAudit>[0],
  action: string,
  objectId: string,
  changes: { field: string; from: unknown; to: unknown }[] = [],
  reason?: string,
) => recordAudit(me, { action, objectType: "batch", objectId, changes, reason });

const BASE = "/api/v1/batches";
const SESSION = `${BASE}/:id/sessions/:sessionId`;

export const batchesHandlers: RequestHandler[] = [
  http.get(BASE, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "batches.manage");
    if (me instanceof Response) return me;
    await delay(300);
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.trim().toLowerCase();
    const category = params.get("category");
    const trainer = params.get("trainer");
    const status = params.get("status") as BatchStatus;
    const day = (key: string) => {
      const value = params.get(key) ?? "";
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
    };
    const [from, to] = [day("from"), day("to")];
    const ctx = await loadBatches();
    const matching = ctx.courses
      .map((c) => toAdminBatch(view(ctx, c)))
      .filter(
        (b) =>
          (!q || `${b.code} ${b.courseTitle}`.toLowerCase().includes(q)) &&
          // Unknown values are ignored, as the contract says.
          (!ctx.courses.some((c) => c.category === category) || b.category === category) &&
          (!/^TRN-\d{4}-\d{5}$/.test(trainer ?? "") || b.trainers.some((t) => t.id === trainer)) &&
          (!from || cambodiaDay(b.startsAt) >= from) &&
          (!to || cambodiaDay(b.startsAt) <= to),
      )
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
    const statusCounts = Object.fromEntries(
      STATUSES.map((s) => [s, matching.filter((b) => b.status === s).length]),
    );
    const { items, ...page } = pageOf(
      matching.filter((b) => !STATUSES.includes(status) || b.status === status),
      params,
    );
    return HttpResponse.json({ batches: items, ...page, statusCounts });
  }),

  http.get(`${BASE}/:id`, async ({ params, cookies }) => {
    const found = await find(cookies, params.id);
    if (found instanceof Response) return found;
    const { ctx, batch } = found;
    const otherBatches = otherOfferings(ctx, batch.course).map((c) => {
      const { status, seatsLeft } = view(ctx, c);
      return { id: c.id, code: c.code, startsAt: c.startsAt, status, seatsLeft };
    });
    return HttpResponse.json({
      batch: toAdminBatch(batch),
      sessions: sessionsOf(batch),
      otherBatches,
    });
  }),

  http.patch(`${BASE}/:id`, async ({ params, request, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const input = batchSchema.safeParse(await body(request));
    if (!input.success) return invalid(input.error);
    const { meetingUrl, ...fields } = input.data;
    const seatsTaken = batch.roster.length + batch.heldSeats;
    if (fields.capacity < seatsTaken) return problem(409, "capacity_below_seats", { seatsTaken });
    if (batch.record.sessions.some((s) => !withinDates(s.startsAt, s.endsAt, fields)))
      return problem(409, "sessions_outside_dates");

    const { course, record } = batch;
    const year = (iso: string) => Number(cambodiaDay(iso).slice(0, 4));
    let { code } = course;
    if (course.status === "draft" && year(fields.startsAt) !== year(course.startsAt)) {
      const existingCodes = await reservedCodes();
      const { category, level, part } = course;
      code = nextCourseCode({ existingCodes, category, level, part, year: year(fields.startsAt) });
    }
    const before = { ...course, meetingUrl: record.meetingUrl };
    const changes = Object.entries({ ...fields, meetingUrl, code })
      .filter(([field, to]) => before[field as keyof typeof before] !== to)
      .map(([field, to]) => ({ field, from: before[field as keyof typeof before], to }));
    const saved = await saveCourse(ctx, course.id, { ...fields, code });
    record.meetingUrl = meetingUrl;
    await saveRecord(ctx, record);
    if (changes.length) await audit(me, "batch.updated", course.id, changes);
    return HttpResponse.json({ batch: toAdminBatch(view(ctx, saved)) });
  }),

  http.post(`${BASE}/:id/status`, async ({ params, request, cookies }) => {
    const found = await find(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const input = (await body(request)) as { status?: unknown; reason?: unknown } | null;
    if (batch.status === "draft") return problem(409, "invalid_status");
    const parsed = statusSchema.safeParse(input?.status);
    if (!parsed.success) return fieldErrors({ status: "statusInvalid" });
    const next = parsed.data;
    const reason = next === "cancelled" ? String(input?.reason ?? "").trim() : undefined;
    const bad = next === "cancelled" && textError(reason, "reason");
    if (bad) return fieldErrors({ reason: bad });

    const { course, record, status } = batch;
    const archived = course.status === "archived" && (next === "open" || next === "closed");
    if (archived || !FROM[next].includes(status)) return problem(409, "invalid_status");
    if (next === "open" && Date.parse(course.deadline) <= Date.now())
      return problem(409, "deadline_passed");
    const ends = record.sessions.length ? record.sessions.map((s) => s.endsAt) : [course.endsAt];
    if (next === "completed" && ends.some((end) => Date.parse(end) > Date.now()))
      return problem(409, "sessions_remaining");

    record.decision = next === "open" ? null : next;
    if (next === "cancelled") {
      const references = new Set(
        ctx.registrations
          .filter((r) => r.courseCode === course.code && r.status !== "cancelled")
          .map((r) => r.reference),
      );
      const at = new Date().toISOString();
      for (const r of ctx.registrations) {
        if (references.has(r.reference)) Object.assign(r, { status: "cancelled", updatedAt: at });
      }
      await writeRegistrations(ctx.registrations);
      await releasePayments(references, course.code);
    }
    await saveRecord(ctx, record);
    const saved = await saveCourse(ctx, course.id, {});
    const after = view(await loadBatches(), saved);
    await audit(
      me,
      "batch.status_changed",
      course.id,
      [{ field: "status", from: status, to: after.status }],
      reason,
    );
    return HttpResponse.json({ batch: toAdminBatch(after) });
  }),

  http.put(`${BASE}/:id/trainers`, async ({ params, request, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const input = z
      .object({ trainerIds: z.array(z.string()).max(10) })
      .safeParse(await body(request));
    const ids = input.success ? input.data.trainerIds : null;
    if (
      !ids ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !ctx.trainers.some((t) => t.id === id))
    )
      return fieldErrors({ trainerIds: "trainerInvalid" });

    const before = batch.trainers.map((t) => t.id);
    batch.record.assistantIds = ids.slice(1);
    await saveRecord(ctx, batch.record);
    const saved = await saveCourse(ctx, batch.course.id, { trainerId: ids[0] ?? null });
    const after = view(ctx, saved);
    await audit(me, "batch.trainers_changed", saved.id, [
      { field: "trainerIds", from: before, to: ids },
    ]);
    return HttpResponse.json({
      batch: toAdminBatch(after),
      warnings: overlaps(ctx, after, after.record.sessions),
    });
  }),

  http.post(`${BASE}/:id/sessions/generate`, async ({ params, request, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const input = generateSchema.safeParse(await body(request));
    if (!input.success) return invalid(input.error);
    const { weekdays, startTime, endTime, from, to, replace, ...fields } = input.data;
    const { course, record } = batch;
    if (from < cambodiaDay(course.startsAt)) return fieldErrors({ from: "outsideBatch" });
    if (to > cambodiaDay(course.endsAt)) return fieldErrors({ to: "outsideBatch" });

    const days: string[] = [];
    for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
      const date = new Date(t);
      if (weekdays.includes(date.getUTCDay() || 7)) days.push(date.toISOString().slice(0, 10));
    }
    if (!days.length) return problem(400, "no_sessions");
    if (days.length > 100) return problem(400, "too_many_sessions");
    if (record.sessions.length && !replace) return problem(409, "sessions_exist");
    if (sessionsOf(batch).some((s) => s.attendanceTaken)) return problem(409, "attendance_exists");

    const removed = record.sessions.length;
    record.sessions = days.map((day) => ({
      id: `ses-${crypto.randomUUID()}`,
      startsAt: `${day}T${startTime}:00+07:00`,
      endsAt: `${day}T${endTime}:00+07:00`,
      ...fields,
    }));
    await saveRecord(ctx, record);
    await audit(me, "sessions.generated", course.id, [
      { field: "sessionCount", from: removed, to: days.length },
    ]);
    const after = view(ctx, course);
    return HttpResponse.json(
      { sessions: sessionsOf(after), warnings: overlaps(ctx, after, record.sessions) },
      { status: 201 },
    );
  }),

  http.post(`${BASE}/:id/sessions`, async ({ params, request, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const input = sessionSchema.safeParse(await body(request));
    if (!input.success) return invalid(input.error);
    const { course, record } = batch;
    if (!withinDates(input.data.startsAt, input.data.endsAt, course))
      return fieldErrors({ startsAt: "outsideBatch" });
    const added = { id: `ses-${crypto.randomUUID()}`, ...input.data };
    record.sessions.push(added);
    await saveRecord(ctx, record);
    await audit(me, "session.created", course.id, [
      { field: added.id, from: null, to: added.startsAt },
    ]);
    return HttpResponse.json(
      { session: toSession(record, added), warnings: overlaps(ctx, view(ctx, course), [added]) },
      { status: 201 },
    );
  }),

  http.patch(SESSION, async ({ params, request, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const { course, record } = batch;
    const session = record.sessions.find((s) => s.id === params.sessionId);
    if (!session) return problem(404, "session_not_found");
    const input = sessionSchema.safeParse(await body(request));
    if (!input.success) return invalid(input.error);
    const { startsAt, endsAt } = input.data;
    if (!withinDates(startsAt, endsAt, course)) return fieldErrors({ startsAt: "outsideBatch" });
    const moved =
      Date.parse(startsAt) !== Date.parse(session.startsAt) ||
      Date.parse(endsAt) !== Date.parse(session.endsAt);
    if (moved && toSession(record, session).attendanceTaken)
      return problem(409, "attendance_exists");
    const from = session.startsAt;
    Object.assign(session, input.data);
    await saveRecord(ctx, record);
    await audit(me, "session.updated", course.id, [{ field: session.id, from, to: startsAt }]);
    return HttpResponse.json({
      session: toSession(record, session),
      warnings: overlaps(ctx, view(ctx, course), [session]),
    });
  }),

  http.delete(SESSION, async ({ params, cookies }) => {
    const found = await findWritable(cookies, params.id);
    if (found instanceof Response) return found;
    const { me, ctx, batch } = found;
    const { record } = batch;
    const session = record.sessions.find((s) => s.id === params.sessionId);
    if (!session) return problem(404, "session_not_found");
    if (toSession(record, session).attendanceTaken) return problem(409, "attendance_exists");
    record.sessions = record.sessions.filter((s) => s !== session);
    await saveRecord(ctx, record);
    await audit(me, "session.deleted", record.id, [
      { field: session.id, from: session.startsAt, to: null },
    ]);
    return HttpResponse.json(null);
  }),

  http.post("/api/v1/enrollments/:reference/move", async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "batches.manage");
    if (me instanceof Response) return me;
    await delay(200);
    const ctx = await loadBatches();
    const registration = ctx.registrations.find((r) => r.reference === params.reference);
    if (!registration) return problem(404, "registration_not_found");
    if (registration.status === "cancelled") return problem(409, "invalid_status");
    const { batchId } = ((await body(request)) ?? {}) as { batchId?: unknown };
    const source = ctx.courses.find((c) => c.code === registration.courseCode);
    const target = source && otherOfferings(ctx, source).find((c) => c.id === batchId);
    if (!target) return fieldErrors({ batchId: "batchInvalid" });
    const { status, seatsLeft } = view(ctx, target);
    if (status === "full") return problem(409, "course_full");
    if (target.status === "archived" || !["open", "closed", "running"].includes(status))
      return problem(409, "invalid_status");
    if (seatsLeft === 0) return problem(409, "course_full");
    if (
      ctx.registrations.some(
        (r) =>
          r.courseCode === target.code &&
          r.status !== "cancelled" &&
          r.studentId === registration.studentId,
      )
    )
      return problem(409, "already_enrolled");
    if (await hasCertificate(request, registration.reference))
      return problem(409, "certificate_issued");

    const from = registration.courseCode;
    Object.assign(registration, {
      courseCode: target.code,
      courseTitle: target.title,
      category: target.category,
      startsAt: target.startsAt,
      updatedAt: new Date().toISOString(),
    });
    await writeRegistrations(ctx.registrations);
    await recordAudit(me, {
      action: "enrollment.moved",
      objectType: "enrollment",
      objectId: registration.reference,
      changes: [{ field: "courseCode", from, to: target.code }],
    });
    return HttpResponse.json({ registration });
  }),
];
