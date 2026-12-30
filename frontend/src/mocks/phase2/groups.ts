import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { courses } from "@/features/catalog/data";
import {
  GROUP_STATUSES,
  type AdminGroupRegistration,
  type Attendee,
  type GroupStatus,
} from "@/features/admin/groups/api";
import { rejectSchema } from "@/features/admin/groups/schema";
import { groupSchema, type GroupInput } from "@/features/group-registration/schema";
import type { AdminRegistration } from "@/lib/api/client";
import type { Quote } from "@/lib/api/phase2";

import { readRegistrations, writeRegistrations } from "../registrations-store";
import { hasActiveSession, mockUser, sessionEmail, sessionExpired, unauthorized } from "../session";
import { loadBatches, view, type Batches } from "./batches-store";
import { orderStatus } from "./checkout";
import {
  isAttemptOf,
  oneAtATime,
  oneSeatChangeAtATime,
  openOrder,
  ordersStore,
  paymentsStore,
} from "./checkout-store";
import { seedPayments } from "./payments-seed";
import { seatQuote } from "./course-prices";
import { isMember } from "./memberships";
import { publicSeatFields } from "./public-seats";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";
import { readSettings } from "./system";

export type StoredGroup = AdminGroupRegistration & {
  attendees: (Attendee & { reference: string | null })[];
  quote: Quote | null;
  paymentId: string | null;
};

type Contact = [name: string, slug: string, phone: string];
const people: Record<string, Contact> = {
  malis: ["SOK Malis", "student", "012-000-042"],
  sopheak: ["CHAN Sopheak", "sopheak.chan", "012-000-107"],
  rotha: ["PICH Rotha", "rotha.pich", "012-000-111"],
  sreypov: ["MAO Sreypov", "sreypov.mao", "012-000-115"],
  vuthy: ["TEP Vuthy", "vuthy.tep", "012-000-123"],
  chanthou: ["OUK Chanthou", "chanthou.ouk", "012-000-131"],
  dalin: ["KIM Dalin", "dalin.kim", "012-000-140"],
  visal: ["HENG Visal", "visal.heng", "012-000-141"],
};

function seed(
  number: number,
  status: GroupStatus,
  courseCode: string,
  organizer: keyof typeof people,
  attendeeKeys: (keyof typeof people)[],
  extra: Partial<StoredGroup> & { percentOff?: number; firstReference?: number } = {},
): StoredGroup {
  const course = courses.find((c) => c.code === courseCode)!;
  const contact = (key: keyof typeof people) => {
    const [name, slug, phone] = people[key];
    return { name, email: `${slug}@example.com`, phone, organization: "Example Co., Ltd" };
  };
  const count = extra.attendeeCount ?? attendeeKeys.length;
  const percentOff = extra.percentOff ?? 0;
  const subtotal = course.fee * 100 * count;
  const discount = Math.round((subtotal * percentOff) / 100);
  const byQuote = status === "quote_requested" || status === "rejected";
  const quote: Quote | null = byQuote
    ? null
    : {
        kind: "group",
        currency: "USD",
        lines: [
          {
            courseCode,
            title: course.title,
            quantity: count,
            unitPriceCents: course.fee * 100,
            discountCents: discount,
            totalCents: subtotal - discount,
          },
        ],
        subtotalCents: subtotal,
        discountCents: discount,
        totalCents: subtotal - discount,
        isMember: false,
        discounts: percentOff
          ? [
              {
                source: "group",
                promotionId: null,
                name: "Group discount",
                percentOff,
                amountCents: discount,
                applied: true,
                reason: null,
              },
            ]
          : [],
        freeCourses: [],
      };
  const day = String(21 - number).padStart(2, "0");
  return {
    id: `GRP-2026-${String(number).padStart(6, "0")}`,
    status,
    courseCode,
    courseTitle: course.title,
    startsAt: course.startsAt,
    organizer: contact(organizer),
    attendeeCount: count,
    totalCents: quote?.totalCents ?? null,
    createdAt: extra.createdAt ?? `2026-12-${day}T09:00:00+07:00`,
    decidedAt: status === "rejected" ? `2026-12-${day}T15:00:00+07:00` : null,
    decidedBy: status === "rejected" ? { id: "usr-admin", name: "Administrator" } : null,
    reason: null,
    attendees: attendeeKeys.map((key, i) => ({
      ...contact(key),
      position: "Officer",
      reference: byQuote
        ? null
        : extra.firstReference
          ? `ENR-2026-${String(extra.firstReference + i).padStart(6, "0")}`
          : `ENR-2026-${number}${i}`.padEnd(15, "0"),
    })),
    quote,
    paymentId: extra.paymentId ?? null,
    ...(extra.reason ? { reason: extra.reason } : {}),
  };
}

export const seedGroups: StoredGroup[] = [
  // Groups 1 and 2 are the ones behind the sample group payments in ./payments-seed.
  seed(1, "paid", "HR2701-101", "sopheak", ["sopheak", "rotha", "sreypov"], {
    percentOff: 10,
    paymentId: "PAY-2026-000010",
    firstReference: 101,
    createdAt: "2026-12-16T09:30:00+07:00",
  }),
  seed(2, "paid", "TAX2702-201", "vuthy", ["vuthy", "chanthou"], {
    paymentId: "PAY-2026-000012",
    firstReference: 104,
    createdAt: "2026-12-17T08:30:00+07:00",
  }),
  seed(3, "expired", "LAW2702-301", "visal", ["visal", "dalin"], { percentOff: 5 }),
  seed(4, "quote_requested", "TAX2701-101", "rotha", [], { attendeeCount: 30 }),
  seed(5, "quote_requested", "BUS2701-101", "malis", [], { attendeeCount: 24 }),
  // shortcut: its transfer waits for Finance, so the hold does not end; it has no sample payment.
  seed(6, "awaiting_payment", "HR2701-101", "chanthou", ["chanthou", "dalin"], { percentOff: 5 }),
  seed(7, "paid", "IT2701-101", "sopheak", ["sopheak", "visal"], {
    percentOff: 5,
    paymentId: "PAY-2026-000901",
  }),
  seed(8, "rejected", "IT2702-201", "vuthy", [], {
    attendeeCount: 22,
    reason: "The organizer asked to move to a later batch.",
  }),
  seed(9, "expired", "TAX2703-101", "rotha", ["rotha", "visal"], { percentOff: 5 }),
];

export const groupStore = mockStore<StoredGroup[]>("group-registrations", seedGroups, seedPayments);

/** The list with each group's status and payment taken from its order. */
async function readGroups() {
  const all = await groupStore.read();
  const orders = (await ordersStore.read()).filter((o) => o.type === "group");
  for (const group of all) {
    const order = orders.find((o) => o.reference === group.id);
    if (!order) continue;
    const status = await orderStatus(order.payToken);
    // Read again: the check may have closed it. Late money leaves a closed order under review.
    const { closed: ended } = (await ordersStore.read()).find(
      (o) => o.payToken === order.payToken,
    )!;
    // An ended hold cancelled every seat, so money accepted later does not make the group paid.
    group.status = ended
      ? "expired"
      : status === "paid" || status === "partially_refunded" || status === "refunded"
        ? "paid"
        : "awaiting_payment";
    const attempts = (await paymentsStore.read()).filter(isAttemptOf(order));
    const paid = attempts.find((p) =>
      ["paid", "partially_refunded", "refunded"].includes(p.status),
    );
    group.paymentId = paid?.id ?? order.paymentIds.at(-1) ?? null;
  }
  return all;
}

const holdsSeats = (g: StoredGroup) => g.status === "awaiting_payment" || g.status === "paid";

/** Seeded groups' attendees have no registration records, so the batch cannot count them. */
// shortcut: only this mock counts them, not the public course answer; give the seeds records if that shows.
function unrecorded(ctx: Batches, all: StoredGroup[], courseCode: string) {
  const known = new Set<string | null>([
    ...ctx.registrations.map((r) => r.reference),
    // Their payment says these seats were given up.
    ...ctx.payments.flatMap((p) =>
      p.enrollments.filter((e) => e.status === "cancelled").map((e) => e.reference),
    ),
  ]);
  return all
    .filter((g) => g.courseCode === courseCode && holdsSeats(g))
    .flatMap((g) => g.attendees)
    .filter((a) => !known.has(a.reference));
}

function seatsLeft(ctx: Batches, all: StoredGroup[], courseCode: string) {
  const course = ctx.courses.find((c) => c.code === courseCode);
  if (!course) return 0;
  return Math.max(0, view(ctx, course).seatsLeft - unrecorded(ctx, all, courseCode).length);
}

const closed = (ctx: Batches, courseCode: string) => {
  const course = ctx.courses.find((c) => c.code === courseCode);
  return !course || publicSeatFields(ctx, course).status === "closed";
};

function isEnrolled(ctx: Batches, all: StoredGroup[], group: StoredGroup, email: string) {
  const key = email.toLowerCase();
  const own = new Set(group.attendees.map((a) => a.reference));
  return (
    ctx.registrations.some(
      (r) =>
        r.courseCode === group.courseCode &&
        r.email.toLowerCase() === key &&
        r.status !== "cancelled" &&
        !own.has(r.reference),
    ) ||
    unrecorded(
      ctx,
      all.filter((g) => g.id !== group.id),
      group.courseCode,
    ).some((a) => a.email.toLowerCase() === key)
  );
}

const nextNumber = (ids: string[]) => Math.max(0, ...ids.map((id) => Number(id.split("-")[2]))) + 1;

/** One pending enrollment per attendee and the order to pay them, or null when nothing is due. */
async function enroll(ctx: Batches, group: StoredGroup) {
  const course = ctx.courses.find((c) => c.code === group.courseCode)!;
  const all = await readRegistrations();
  const now = group.createdAt;
  let reference = nextNumber(all.map((r) => r.reference));
  let student = nextNumber(all.map((r) => r.studentId));
  const free = group.totalCents === 0;
  const added = group.attendees.map((attendee): AdminRegistration => {
    attendee.reference = `ENR-2026-${String(reference++).padStart(6, "0")}`;
    const known = all.find((r) => r.email.toLowerCase() === attendee.email.toLowerCase());
    const { name, email, phone, organization, position } = attendee;
    return {
      name,
      email,
      phone,
      organization,
      position,
      reference: attendee.reference,
      studentId: known?.studentId ?? `STU-2026-${String(student++).padStart(5, "0")}`,
      status: free ? "confirmed" : "pending",
      enrolledAt: now,
      updatedAt: now,
      courseCode: course.code,
      courseTitle: course.title,
      category: course.category,
      startsAt: course.startsAt,
    };
  });
  await writeRegistrations([...added, ...all]);
  if (free) return null;
  const { khqrHoldMinutes } = await readSettings();
  const { name, email } = group.organizer;
  return openOrder({
    type: "group",
    reference: group.id,
    title: course.title,
    courseCode: course.code,
    startsAt: course.startsAt,
    quote: group.quote!,
    payBy: new Date(Date.parse(now) + khqrHoldMinutes * 60_000).toISOString(),
    payer: { name, email, studentId: null },
    membershipId: null,
    enrollments: added.map((r) => ({ reference: r.reference, name: r.name })),
    // shortcut: a fixed link, as the mock sends no email. The real one is random (see the contract).
    payToken: `demo-${group.id}`,
  });
}

async function register(input: GroupInput, asMember: boolean) {
  const { courseCode, organizer, attendees, attendeeCount } = input;
  if (!courses.some((c) => c.code === courseCode)) return problem(404, "course_not_found");
  return oneSeatChangeAtATime(async () => {
    const createdAt = new Date().toISOString();
    const priced = await seatQuote({ code: courseCode, asMember, at: createdAt, attendeeCount });
    const quote = priced === "quote_required" ? null : priced.quote;
    // Loaded before queueing: it settles due orders, which queues too.
    const loaded = await loadBatches();
    return oneAtATime(async () => {
      const all = await groupStore.read();
      const ctx: Batches = {
        ...loaded,
        registrations: await readRegistrations(),
        orders: await ordersStore.read(),
        payments: await paymentsStore.read(),
      };
      const course = ctx.courses.find((c) => c.code === courseCode);
      if (!course) return problem(404, "course_not_found");
      if (closed(ctx, courseCode)) return problem(409, "registration_closed");
      const group: StoredGroup = {
        id: `GRP-2026-${String(nextNumber(all.map((g) => g.id))).padStart(6, "0")}`,
        status: !quote ? "quote_requested" : quote.totalCents === 0 ? "paid" : "awaiting_payment",
        courseCode,
        courseTitle: course.title,
        startsAt: course.startsAt,
        organizer,
        attendeeCount,
        totalCents: quote?.totalCents ?? null,
        createdAt,
        decidedAt: null,
        decidedBy: null,
        reason: null,
        attendees: attendees.map((a) => ({ ...a, reference: null })),
        quote,
        paymentId: null,
      };
      if (quote) {
        const emails = attendees
          .map((a) => a.email)
          .filter((email) => isEnrolled(ctx, all, group, email));
        if (emails.length) return problem(409, "already_enrolled", { emails });
        const left = seatsLeft(ctx, all, courseCode);
        if (left < attendeeCount) return problem(409, "course_full", { seatsLeft: left });
      }
      const order = quote && (await enroll(ctx, group));
      await groupStore.write([...all, group]);
      return HttpResponse.json(
        {
          id: group.id,
          status: group.status,
          quote,
          holdUntil: order?.payBy ?? null,
          payToken: order?.payToken ?? null,
        },
        { status: 201 },
      );
    });
  });
}

function summary(group: StoredGroup): AdminGroupRegistration {
  const copy: Partial<StoredGroup> = { ...group };
  delete copy.attendees;
  delete copy.quote;
  delete copy.paymentId;
  return copy as AdminGroupRegistration;
}

const BASE = "/api/v1/group-registrations";
const notFound = () => problem(404, "group_not_found");

export const groupsHandlers: RequestHandler[] = [
  http.post("/api/v1/group-registrations", async ({ request, cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    const signedIn = await hasActiveSession(cookies);
    if (signedIn && (await mockUser(sessionEmail(cookies))).role !== "student")
      return problem(403, "forbidden");
    const parsed = groupSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const { path, message } of parsed.error.issues) errors[path.join(".")] ??= message;
      return fieldErrors(errors);
    }
    await delay(700);
    if (parsed.data.organizer.email.endsWith("@fail.example.com"))
      return new HttpResponse(null, { status: 500 });
    return register(parsed.data, signedIn && (await isMember(sessionEmail(cookies))));
  }),
  http.get(BASE, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "groups.manage");
    if (me instanceof Response) return me;
    await delay(300);
    const params = new URL(request.url).searchParams;
    const statuses = params
      .getAll("status")
      .filter((s) => (GROUP_STATUSES as readonly string[]).includes(s));
    const course = params.get("course");
    const inCourse = (await readGroups()).filter((g) => !course || g.courseCode === course);
    const rows = inCourse
      .filter((g) => !statuses.length || statuses.includes(g.status))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const { items, ...paging } = pageOf(rows, params);
    return HttpResponse.json({
      groupRegistrations: items.map(summary),
      ...paging,
      statusCounts: Object.fromEntries(
        GROUP_STATUSES.map((s) => [s, inCourse.filter((g) => g.status === s).length]),
      ),
    });
  }),
  http.get(`${BASE}/:id`, async ({ params, cookies }) => {
    const me = await requirePermission(cookies, "groups.manage");
    if (me instanceof Response) return me;
    await delay(300);
    const all = await readGroups();
    const group = all.find((g) => g.id === params.id);
    if (!group) return notFound();
    const ctx = await loadBatches();
    return HttpResponse.json({
      groupRegistration: summary(group),
      attendees: group.attendees.map((a) => ({
        ...a,
        alreadyEnrolled: isEnrolled(ctx, all, group, a.email),
      })),
      quote: group.quote,
      seatsLeft: seatsLeft(ctx, all, group.courseCode),
      paymentId: group.paymentId,
    });
  }),
  http.post(`${BASE}/:id/reject`, async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "groups.manage");
    if (me instanceof Response) return me;
    const body = await request.json().catch(() => null);
    return oneAtATime(async () => {
      const all = await groupStore.read();
      const group = all.find((g) => g.id === params.id);
      if (!group) return notFound();
      if (group.status !== "quote_requested") return problem(409, "invalid_status");
      const parsed = rejectSchema.safeParse(body);
      if (!parsed.success) {
        const tooLong = parsed.error.issues[0]?.message === "reasonTooLong";
        return fieldErrors({ reason: tooLong ? "reasonTooLong" : "reasonRequired" });
      }
      const from = group.status;
      group.status = "rejected";
      group.decidedAt = new Date().toISOString();
      group.decidedBy = person(me);
      group.reason = parsed.data.reason;
      await groupStore.write(all);
      await recordAudit(me, {
        action: "group_registration.rejected",
        objectType: "group_registration",
        objectId: group.id,
        changes: [{ field: "status", from, to: group.status }],
        reason: group.reason,
      });
      return HttpResponse.json({ groupRegistration: summary(group) });
    });
  }),
];
