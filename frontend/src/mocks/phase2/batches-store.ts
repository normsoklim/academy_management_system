import type { Session } from "@/features/admin/trainer-portal/api";
import type { AttendanceStatus } from "@/features/admin/trainer-portal/schema";
import { features } from "@/lib/features";
import type { AdminRegistration } from "@/lib/api/client";
import type {
  AdminPaymentDetail,
  AssessmentResult,
  BatchStatus,
  CompletionRules,
} from "@/lib/api/phase2";

import type { StoredAdminCourse } from "../admin-courses";
import { readCourses } from "../courses-store";
import { readRegistrations } from "../registrations-store";
import { readTrainers } from "../trainers-store";
import { settleAndClose, settleDueOrders } from "./checkout";
import { inReview, oneAtATime, ordersStore, paymentsStore, setEnrollment } from "./checkout-store";
import { withRefundDue } from "./payments-seed";
import { mockStore } from "./store";
import { readSettings } from "./system";

// The operational side of an admin course: a batch has the same id as its course. A course gets a
// record on its first write; without one it has no sessions, marks or results.
export type BatchRecord = {
  id: string;
  /** The lead trainer is the course's `trainerId`; these are the others. */
  assistantIds: string[];
  /** What staff decided. Every other status is derived from the course, dates and seats. */
  decision: "closed" | "completed" | "cancelled" | null;
  meetingUrl: string | null;
  completionRules: CompletionRules;
  sessions: Omit<Session, "attendanceTaken">[];
  marks: Record<string, Record<string, AttendanceStatus>>;
  results: Record<string, AssessmentResult>;
};

function record(
  courseNumber: number,
  code: string,
  assessment: CompletionRules["assessment"],
  days: [string, string, string, string][],
): BatchRecord {
  return {
    id: `crs-2026-${String(courseNumber).padStart(5, "0")}`,
    assistantIds: [],
    decision: null,
    meetingUrl: null,
    completionRules: {
      minAttendance: 80,
      assessment,
      passMark: assessment === "score" ? 60 : null,
    },
    sessions: days.map(([day, from, to, topic], i) => ({
      id: `ses-${code}-${i + 1}`,
      startsAt: `${day}T${from}:00+07:00`,
      endsAt: `${day}T${to}:00+07:00`,
      topic,
      location: null,
      meetingUrl: null,
    })),
    marks: {},
    results: {},
  };
}

const done = record(1, "AI2601-101", "pass_fail", [
  ["2026-12-20", "08:30", "12:00", "Prompting basics"],
  ["2026-12-20", "13:00", "16:00", "Research summaries and decks"],
]);
done.decision = "completed";
done.marks = Object.fromEntries(
  done.sessions.map((s) => [s.id, { "ENR-2026-000013": "present", "ENR-2026-000015": "late" }]),
);
done.results = { "ENR-2026-000013": { score: null, passed: true } };

const running = record(2, "AI2602-101", "score", [
  ["2026-12-21", "17:30", "19:30", "Prompting basics"],
  ["2026-12-22", "17:30", "19:30", "Research summaries"],
  ["2026-12-23", "17:30", "19:30", "Documents to slides"],
  ["2026-12-24", "17:30", "19:30", "Daily habits and review"],
]);
// One session in another room, so the override of the batch venue shows.
running.sessions[1]!.location = "Room 3B, Example Building";
running.marks = {
  [running.sessions[0]!.id]: {
    "ENR-2026-000011": "present",
    "ENR-2026-000016": "absent",
    "ENR-2026-000017": "excused",
    "ENR-2026-000018": "present",
  },
};

const workflows = record(3, "AI2701-201", "none", [
  ["2027-01-13", "17:30", "20:00", "Mapping a workflow"],
  ["2027-01-20", "17:30", "20:00", "Connecting forms and email"],
]);
workflows.meetingUrl = "https://meet.example.com/ai2701-201";
const webinar = record(4, "AI2702-101", "none", []);
webinar.meetingUrl = "https://meet.example.com/ai2702-101";

export const seedTrainerBatches: BatchRecord[] = [
  done,
  running,
  workflows,
  record(5, "LAW2701-101", "none", [["2027-01-09", "08:30", "16:00", "Company types"]]),
  webinar,
];

export const trainerStore = mockStore("batch-records", seedTrainerBatches);

export async function loadBatches() {
  await settleDueOrders();
  const [courses, records, registrations, trainers, orders, payments, settings] = await Promise.all(
    [
      readCourses(),
      trainerStore.read(),
      readRegistrations(),
      readTrainers(),
      ordersStore.read(),
      paymentsStore.read(),
      readSettings(),
    ],
  );
  return {
    courses: courses.filter((c) => !c.deleted),
    records,
    registrations,
    trainers: trainers.filter((t) => !t.deleted),
    orders,
    payments,
    defaultRules: settings.defaultCompletionRules,
  };
}
export type Batches = Awaited<ReturnType<typeof loadBatches>>;

/** A pending enrollment holds a seat until its order is closed, or while Finance is checking. */
const holdsSeat = (ctx: Batches, r: AdminRegistration) =>
  r.status === "pending" &&
  (ctx.orders.some((o) => !o.closed && o.enrollments.some((e) => e.reference === r.reference)) ||
    ctx.payments.some(
      (p) => inReview(p) && p.enrollments.some((e) => e.reference === r.reference),
    ));

export function view(ctx: Batches, course: StoredAdminCourse) {
  const record: BatchRecord = ctx.records.find((r) => r.id === course.id) ?? {
    id: course.id,
    assistantIds: [],
    decision: null,
    meetingUrl: null,
    completionRules: ctx.defaultRules,
    sessions: [],
    marks: {},
    results: {},
  };
  const mine = ctx.registrations.filter((r) => r.courseCode === course.code);
  const roster = mine.filter((r) => r.status === "confirmed");
  const heldSeats = mine.filter((r) => holdsSeat(ctx, r)).length;
  const seatsLeft = Math.max(0, course.capacity - roster.length - heldSeats);
  const trainers = [...new Set([course.trainerId, ...record.assistantIds])].flatMap((id) => {
    const found = ctx.trainers.find((t) => t.id === id);
    return found ? [{ id: found.id, name: found.name }] : [];
  });
  const now = Date.now();
  const started = now >= Date.parse(record.sessions[0]?.startsAt ?? course.startsAt);
  const status: BatchStatus =
    course.status === "draft"
      ? "draft"
      : record.decision === "completed" || record.decision === "cancelled"
        ? record.decision
        : started
          ? "running"
          : record.decision === "closed" || now >= Date.parse(course.deadline)
            ? "closed"
            : seatsLeft === 0
              ? "full"
              : "open";
  return { course, record, status, roster, heldSeats, seatsLeft, trainers };
}
export type BatchView = ReturnType<typeof view>;

/** Marks of these people over the sessions that have ended, optionally only some of them. */
export function attendanceTally(
  b: BatchView,
  references = b.roster.map((r) => r.reference),
  include: (session: BatchRecord["sessions"][number]) => boolean = () => true,
) {
  const sessions = b.record.sessions.filter(
    (s) => Date.parse(s.endsAt) <= Date.now() && include(s),
  );
  const tally = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  for (const s of sessions)
    for (const ref of references) tally[b.record.marks[s.id]?.[ref] ?? "unmarked"] += 1;
  return { sessions: sessions.length, ...tally };
}

/** Present and late count as attended; everything else does not. 1 decimal, null when there is nothing to count. */
export function attendanceRate(t: Omit<ReturnType<typeof attendanceTally>, "sessions">) {
  const attended = t.present + t.late;
  const all = attended + t.absent + t.excused + t.unmarked;
  return all ? Math.round((attended / all) * 1000) / 10 : null;
}

export async function saveRecord(ctx: Batches, record: BatchRecord) {
  record.sessions.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (!ctx.records.includes(record)) ctx.records.push(record);
  await trainerStore.write(ctx.records);
}

/** For the public pages: what a visitor may know about a batch. Null when there is no such course. */
export async function publicSeats(courseIdOrCode: string) {
  const ctx = await loadBatches();
  const course = ctx.courses.find((c) => c.id === courseIdOrCode || c.code === courseIdOrCode);
  if (!course) return null;
  const { status, seatsLeft } = view(ctx, course);
  return { batchStatus: status, seatsLeft, deadline: course.deadline };
}

/**
 * What cancelling does to money: unpaid attempts expire, submitted ones go to Finance, paid ones
 * become due a refund. Nothing is paid back here. `cancelledBatch` is the code of a whole batch
 * that was cancelled: then the refund is the full amount (D16).
 */
export const releasePayments = (references: Set<string>, cancelledBatch?: string) =>
  oneAtATime(() => release(references, cancelledBatch));

async function release(references: Set<string>, cancelledBatch?: string) {
  const orders = await ordersStore.read();
  const registrations = await readRegistrations();
  const gone = (ref: string) =>
    references.has(ref) ||
    registrations.some((r) => r.reference === ref && r.status === "cancelled");
  // A free seat follows its paid one (D18); a group stays open while anyone is left.
  const free: string[] = [];
  for (const order of orders) {
    const paidGone = order.type === "enrollment" && references.has(order.reference);
    if (paidGone)
      free.push(...order.enrollments.map((e) => e.reference).filter((r) => !references.has(r)));
    const groupGone =
      order.type === "group" &&
      order.enrollments.some((e) => references.has(e.reference)) &&
      order.enrollments.every((e) => gone(e.reference));
    if (!order.closed && (paidGone || groupGone)) await settleAndClose(order.payToken);
  }
  for (const reference of free)
    await setEnrollment(reference, "cancelled", ["pending", "confirmed"]);
  const all = new Set([...references, ...free]);
  const payments = await paymentsStore.read();
  await paymentsStore.write(
    payments.map((p) => {
      // Sample groups have no registrations to go by. In a real one, a moved attendee stays.
      const wholeGroup =
        p.type === "group" &&
        p.courseCode === cancelledBatch &&
        !p.enrollments.some((e) => registrations.some((r) => r.reference === e.reference));
      if (!wholeGroup && !p.enrollments.some((e) => all.has(e.reference))) return p;
      const enrollments = p.enrollments.map((e) =>
        wholeGroup || all.has(e.reference) ? { ...e, status: "cancelled" as const } : e,
      );
      const nobodyLeft = enrollments.every((e) => e.status === "cancelled");
      const next: AdminPaymentDetail = {
        ...p,
        enrollments,
        status: !nobodyLeft
          ? p.status
          : p.status === "pending"
            ? "expired"
            : p.status === "pending_verification"
              ? "under_review"
              : p.status,
        // Cancelling the free course's batch gives no full refund of the paid one.
        policyRefundCents:
          cancelledBatch && p.courseCode === cancelledBatch
            ? p.refundableCents
            : p.policyRefundCents,
      };
      return withRefundDue(next);
    }),
  );
}

/** Reads the stores directly: `loadBatches` would wait for the queue its caller is in. */
export async function isBatchCancelled(courseCode: string | null) {
  const course = (await readCourses()).find((c) => c.code === courseCode);
  return (await trainerStore.read()).some((r) => r.id === course?.id && r.decision === "cancelled");
}

/** Why `PATCH /api/v1/enrollments/:reference` may not confirm, as a contract code. */
export async function confirmRefusal(registration: AdminRegistration) {
  const ctx = await loadBatches();
  const course = ctx.courses.find((c) => c.code === registration.courseCode);
  if (features.trainerPortal && course) {
    const { status, roster, heldSeats } = view(ctx, course);
    if (status === "completed" || status === "cancelled") return "invalid_status";
    const others = heldSeats - (holdsSeat(ctx, registration) ? 1 : 0);
    if (roster.length + others >= course.capacity) return "course_full";
  }
  if (features.payments) {
    const { reference } = registration;
    // A free seat follows its paid one (D18), so staff confirm the paid seat first.
    const order = ctx.orders.find((o) => o.enrollments.some((e) => e.reference === reference));
    const paidSeat = ctx.registrations.find((r) => r.reference === order?.reference);
    if (paidSeat && paidSeat.reference !== reference && paidSeat.status === "cancelled")
      return "invalid_status";
    const attempts = ctx.payments.filter((p) =>
      p.enrollments.some((e) => e.reference === reference),
    );
    const owes =
      attempts.length > 0 ||
      ctx.orders.some((o) => o.enrollments.some((e) => e.reference === reference));
    if (owes && !attempts.some((p) => p.status === "paid")) return "payment_required";
  }
  return null;
}

/** A batch with people in it must be cancelled or completed before its course is deleted. */
export async function courseInUse(courseId: string) {
  if (!features.trainerPortal) return false;
  const ctx = await loadBatches();
  const course = ctx.courses.find((c) => c.id === courseId);
  if (!course) return false;
  const { status } = view(ctx, course);
  return (
    status !== "completed" &&
    status !== "cancelled" &&
    ctx.registrations.some((r) => r.courseCode === course.code && r.status !== "cancelled")
  );
}
