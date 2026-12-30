import { delay, http, HttpResponse, type RequestHandler } from "msw";

import {
  MEMBERSHIP_STATUSES,
  type AdminMembership,
  type MembershipPayment,
  type MembershipStatus,
} from "@/features/admin/memberships/api";
import type { AdminPaymentDetail } from "@/lib/api/phase2";
import { cambodiaDate, daysLeft } from "@/features/admin/memberships/rules";
import { cancelSchema, extendSchema } from "@/features/admin/memberships/schema";
import type { Membership } from "@/features/membership/api";

import { invalid, wantsStaffList } from "../session";
import { fieldErrors, mockStore, pageOf, problem, recordAudit, requirePermission } from "./store";
import { settleAndClose } from "./checkout";
import {
  inReview,
  isAttemptOf,
  membershipQuote,
  oneAtATime,
  openOrder,
  ordersStore,
  paymentsStore,
} from "./checkout-store";
import { seedPayments } from "./payments-seed";
import { publicPlan } from "./system";

// `renewals` backs the report's "renewed" count and is never sent to the screen.
// `payToken` is the open pay link of a join or renewal; the admin screen does not get it.
type Stored = Omit<AdminMembership, "benefitActive"> & {
  renewals: string[];
  payToken?: string | null;
};

const at = (date: string) => `${date}T09:00:00+07:00`;
// The plan price history in ./system: $15 from 1 Oct 2026, $12 before.
const priceOn = (date: string) => (date >= "2026-10-01" ? 1500 : 1200);

type Row = {
  name: string;
  student: number;
  status: MembershipStatus;
  applied: string;
  started?: string;
  end?: string;
  grace?: string;
  cancelled?: string;
  renewals?: string[];
  method?: "bank_transfer";
  saved?: number;
  courses?: number;
  /** Newest first. */
  payments: [string, MembershipPayment["status"]][];
};
// In the order of the design board. Fake people only.
const rows: Row[] = [
  {
    name: "Chan Sreymom",
    student: 34,
    status: "pending_payment",
    applied: "2026-12-22",
    method: "bank_transfer",
    payments: [["2026-12-22", "pending_verification"]],
  },
  {
    name: "Ouk Rotha",
    student: 30,
    status: "grace",
    applied: "2026-11-21",
    started: "2026-11-21",
    end: "2026-12-21",
    grace: "2026-12-24",
    method: "bank_transfer",
    payments: [
      ["2026-12-21", "pending_verification"],
      ["2026-11-21", "paid"],
    ],
  },
  {
    name: "Seng Pisey",
    student: 27,
    status: "active",
    applied: "2026-11-27",
    started: "2026-11-27",
    end: "2026-12-27",
    payments: [["2026-11-27", "paid"]],
  },
  {
    name: "Nhem Dalin",
    student: 36,
    status: "active",
    applied: "2026-11-30",
    started: "2026-11-30",
    end: "2026-12-30",
    saved: 400,
    courses: 1,
    payments: [["2026-11-30", "paid"]],
  },
  {
    name: "Yim Chantha",
    student: 18,
    status: "active",
    applied: "2026-11-02",
    started: "2026-11-02",
    end: "2027-01-02",
    renewals: ["2026-12-02"],
    method: "bank_transfer",
    saved: 800,
    courses: 2,
    payments: [
      ["2026-12-02", "paid"],
      ["2026-11-02", "paid"],
    ],
  },
  {
    name: "Ly Kimheng",
    student: 41,
    status: "active",
    applied: "2026-12-10",
    started: "2026-12-10",
    end: "2027-01-10",
    saved: 400,
    courses: 1,
    payments: [["2026-12-10", "paid"]],
  },
  {
    name: "Mao Vuthy",
    student: 21,
    status: "cancelled",
    applied: "2026-10-28",
    started: "2026-10-28",
    end: "2026-12-28",
    cancelled: "2026-12-10",
    renewals: ["2026-11-28"],
    saved: 400,
    courses: 1,
    payments: [
      ["2026-11-28", "paid"],
      ["2026-10-28", "paid"],
    ],
  },
  {
    name: "Pich Rathana",
    student: 22,
    status: "expired",
    applied: "2026-10-10",
    started: "2026-10-10",
    end: "2026-12-10",
    grace: "2026-12-13",
    renewals: ["2026-11-10"],
    method: "bank_transfer",
    saved: 400,
    courses: 1,
    payments: [
      ["2026-12-10", "failed"],
      ["2026-11-10", "paid"],
      ["2026-10-10", "paid"],
    ],
  },
  {
    name: "Tep Navy",
    student: 16,
    status: "cancelled",
    applied: "2026-09-30",
    started: "2026-09-30",
    end: "2026-11-30",
    cancelled: "2026-11-15",
    renewals: ["2026-10-30"],
    payments: [
      ["2026-10-30", "paid"],
      ["2026-09-30", "paid"],
    ],
  },
];

export const membershipSeed: Stored[] = rows.map((r, index) => {
  const id = `mem-${String(rows.length - index).padStart(6, "0")}`;
  return {
    id,
    studentId: `STU-2026-${String(r.student).padStart(5, "0")}`,
    name: r.name,
    email: `${r.name.toLowerCase().replace(" ", ".")}@example.com`,
    status: r.status,
    priceCents: priceOn(r.payments[0][0]),
    startedAt: r.started ? at(r.started) : null,
    currentPeriodEnd: r.end ? at(r.end) : null,
    graceUntil: r.grace ? at(r.grace) : null,
    cancelledAt: r.cancelled ? at(r.cancelled) : null,
    createdAt: at(r.applied),
    discountPercent: 10,
    paymentMethod: r.method ?? "khqr",
    savedCents: r.saved ?? 0,
    memberCourseCount: r.courses ?? 0,
    reminderSentAt: null,
    payments: r.payments.map(([date, status], n) => ({
      id: `${id}-pay-${r.payments.length - n}`,
      at: at(date),
      amountCents: priceOn(date),
      status,
    })),
    renewals: (r.renewals ?? []).map(at),
    // Pay links of the transfers staff are checking, in checkout-store.ts.
    payToken: r.payments[0][1] === "pending_verification" ? `demo-${id}` : null,
  };
});

export const membershipStore = mockStore<Stored[]>("memberships", membershipSeed, seedPayments);

// shortcut: ignores membershipGraceDays from Settings; read it here if the mock must follow it.
const GRACE_MS = 3 * 86_400_000;

// The dates move a membership on by themselves; the store only keeps what was last written.
// The grace days last while Finance checks a renewal, so nobody is told to join and pay again.
function current(m: Stored, renewalInReview = false): Stored {
  const end = Date.parse(m.currentPeriodEnd ?? "");
  const now = Date.now();
  // A missing end parses to NaN, which leaves the row as it is.
  if (!(end <= now) || m.status === "pending_payment" || m.status === "expired") return m;
  if (m.status === "cancelled") return { ...m, status: "expired" };
  const graceUntil = m.graceUntil ?? new Date(end + GRACE_MS).toISOString();
  return {
    ...m,
    status: renewalInReview || Date.parse(graceUntil) > now ? "grace" : "expired",
    graceUntil,
  };
}

async function readAll() {
  const [all, orders, payments] = await Promise.all([
    membershipStore.read(),
    ordersStore.read(),
    paymentsStore.read(),
  ]);
  const checking = new Set(
    orders
      .filter((o) => !o.closed && payments.some((p) => inReview(p) && isAttemptOf(o)(p)))
      .map((o) => o.membershipId),
  );
  return all.map((m) => current(m, checking.has(m.id)));
}

function view(stored: Stored): AdminMembership {
  const m: AdminMembership & Partial<Stored> = { ...stored, benefitActive: false };
  delete m.renewals;
  delete m.payToken;
  const benefitActive =
    m.status === "active" ||
    m.status === "grace" ||
    (m.status === "cancelled" && Date.parse(m.currentPeriodEnd ?? "") > Date.now());
  return { ...m, benefitActive };
}

/** What the student sees of their own membership. */
async function studentView(stored: Stored): Promise<Membership> {
  const m = view(stored);
  const canRenew = m.benefitActive;
  const open = m.status === "pending_payment" || m.benefitActive;
  return {
    id: m.id,
    status: m.status,
    benefitActive: m.benefitActive,
    priceCents: m.priceCents,
    startedAt: m.startedAt,
    currentPeriodEnd: m.currentPeriodEnd,
    graceUntil: m.graceUntil,
    cancelledAt: m.cancelledAt,
    renewalPriceCents: canRenew ? ((await publicPlan())?.priceCents ?? null) : null,
    canRenew,
    canCancel: m.status === "active" || m.status === "grace",
    payToken: open ? (stored.payToken ?? null) : null,
  };
}

const DAY_MS = 86_400_000;
/** Opens the pay link of a join (48 hours) or a renewal (until the grace days end). */
async function openMembershipOrder(m: Stored, priceCents: number) {
  const end = Date.parse(m.currentPeriodEnd ?? "");
  const payBy =
    m.status === "pending_payment"
      ? Date.now() + 2 * DAY_MS
      : m.status === "grace"
        ? Date.parse(m.graceUntil!)
        : m.status === "cancelled"
          ? end
          : end + GRACE_MS;
  const order = await openOrder({
    type: "membership",
    reference: m.id,
    title: "Monthly membership",
    courseCode: null,
    startsAt: null,
    quote: membershipQuote(priceCents),
    payBy: new Date(payBy).toISOString(),
    payer: { name: m.name, email: m.email, studentId: m.studentId ?? "" },
    membershipId: m.id,
  });
  m.payToken = order.payToken;
}

/** One month later on the same day in Cambodia, or the last day of a shorter month. */
export function addMonth(iso: string) {
  const local = new Date(Date.parse(iso) + 7 * 3_600_000);
  const day = local.getUTCDate();
  local.setUTCDate(1);
  local.setUTCMonth(local.getUTCMonth() + 1);
  const last = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
  local.setUTCDate(Math.min(day, last));
  return new Date(local.getTime() - 7 * 3_600_000).toISOString();
}

export async function isMember(email: string) {
  const m = mine(await readAll(), email);
  return m ? view(m).benefitActive : false;
}

/** A verified payment starts the membership, or adds a month to the old end date. */
export async function membershipPaid(id: string, payment: AdminPaymentDetail) {
  const all = await readAll();
  const m = all.find((item) => item.id === id);
  if (!m || !payment.paidAt) return;
  const joining = !m.currentPeriodEnd;
  if (joining) m.startedAt = payment.paidAt;
  else m.renewals = [...m.renewals, payment.paidAt];
  Object.assign(m, {
    status: "active",
    currentPeriodEnd: addMonth(m.currentPeriodEnd ?? payment.paidAt),
    graceUntil: null,
    cancelledAt: null,
    reminderSentAt: null,
    payToken: null,
    priceCents: payment.amountCents,
    paymentMethod: payment.method,
    payments: [
      { id: payment.id, at: payment.paidAt, amountCents: payment.amountCents, status: "paid" },
      // The waiting row of a transfer is the one that was just paid.
      ...m.payments.filter((p) => p.status !== "pending_verification"),
    ],
  });
  await membershipStore.write(all);
}

/** The pay link ran out: an unpaid join ends, a member keeps the days already paid. */
export async function membershipOrderClosed(id: string, payToken: string | null) {
  const all = await readAll();
  const m = all.find((item) => item.id === id);
  if (!m) return;
  // An old order never closes the link of a newer renewal.
  if ((m.payToken ?? null) === payToken) {
    m.payToken = null;
    if (m.status === "pending_payment") m.status = "expired";
  }
  // A link never closes by itself while staff check a transfer, so this is a rejected one.
  m.payments = m.payments.map((p) =>
    p.status === "pending_verification" ? { ...p, status: "failed" } : p,
  );
  await membershipStore.write(all);
}

/** A refund ends the membership now, and nothing more can be paid on an open renewal. */
export async function membershipRefunded(id: string) {
  const token = (await readAll()).find((item) => item.id === id)?.payToken;
  if (token) await settleAndClose(token);
  const all = await readAll();
  const m = all.find((item) => item.id === id);
  if (!m) return;
  if (view(m).benefitActive) m.currentPeriodEnd = new Date().toISOString();
  Object.assign(m, { status: "expired", graceUntil: null, payToken: null });
  await membershipStore.write(all);
}

/** Closes an open renewal, then cancels. Call it inside `oneAtATime`. */
async function cancelMembership(find: (all: Stored[]) => Stored | undefined) {
  const open = find(await readAll());
  if (!open) return null;
  if (open.status !== "active" && open.status !== "grace") return "invalid";
  if (open.payToken) await settleAndClose(open.payToken);
  const all = await readAll();
  const m = find(all)!;
  const from = m.status;
  Object.assign(m, {
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
    graceUntil: null,
    payToken: null,
  });
  await membershipStore.write(all);
  return { m, from };
}

/** Newest first, so a new join comes before an old expired one. */
const mine = (all: Stored[], email: string) => all.find((m) => m.email === email);

const notFound = () => problem(404, "membership_not_found");
const invalidStatus = () => problem(409, "invalid_status");

export const membershipsHandlers: RequestHandler[] = [
  http.get("/api/v1/memberships", async ({ request, cookies }) => {
    if (!(await wantsStaffList(cookies, "memberships.manage"))) return;
    const params = new URL(request.url).searchParams;
    const q = (params.get("q") ?? "").trim().toLowerCase();
    const matching = (await readAll())
      .map(view)
      .filter((m) => `${m.name} ${m.email} ${m.studentId ?? ""}`.toLowerCase().includes(q));
    const statusCounts: Record<string, number> = {};
    for (const m of matching) statusCounts[m.status] = (statusCounts[m.status] ?? 0) + 1;
    const wanted = params
      .getAll("status")
      .filter((s) => (MEMBERSHIP_STATUSES as readonly string[]).includes(s));
    const { items, ...page } = pageOf(
      wanted.length ? matching.filter((m) => wanted.includes(m.status)) : matching,
      params,
    );
    await delay(300);
    return HttpResponse.json({ memberships: items, ...page, statusCounts });
  }),

  // Student side. Sign in as a seeded member (e.g. nhem.dalin@example.com) to see each state.
  http.get("/api/v1/memberships", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    const m = mine(await readAll(), me.email);
    return HttpResponse.json({ membership: m ? await studentView(m) : null });
  }),

  http.post("/api/v1/memberships/purchase", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.pay");
    if (me instanceof Response) return me;
    await delay(400);
    return oneAtATime(async () => {
      const all = await readAll();
      const existing = mine(all, me.email);
      if (existing?.status === "pending_payment")
        return HttpResponse.json({ membership: await studentView(existing) });
      if (existing && existing.status !== "expired") return problem(409, "already_member");
      const plan = await publicPlan();
      if (!plan) return problem(409, "plan_unavailable");
      // shortcut: an unpaid join ends only when its pay link is opened late; the real API has a job.
      const joined: Stored = {
        id: `mem-${String(all.length + 1).padStart(6, "0")}`,
        studentId: me.id,
        name: me.name,
        email: me.email,
        status: "pending_payment",
        priceCents: plan.priceCents,
        startedAt: null,
        currentPeriodEnd: null,
        graceUntil: null,
        cancelledAt: null,
        createdAt: new Date().toISOString(),
        discountPercent: plan.discountPercent,
        paymentMethod: "khqr",
        savedCents: 0,
        memberCourseCount: 0,
        reminderSentAt: null,
        payments: [],
        renewals: [],
      };
      await openMembershipOrder(joined, plan.priceCents);
      await membershipStore.write([joined, ...all]);
      await recordAudit(me, {
        action: "membership.joined",
        objectType: "membership",
        objectId: joined.id,
        changes: [{ field: "status", from: null, to: joined.status }],
      });
      return HttpResponse.json({ membership: await studentView(joined) }, { status: 201 });
    });
  }),

  http.post("/api/v1/memberships/renew", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.pay");
    if (me instanceof Response) return me;
    await delay(400);
    return oneAtATime(async () => {
      const all = await readAll();
      const m = mine(all, me.email);
      if (!m || !view(m).benefitActive) return invalidStatus();
      const plan = await publicPlan();
      if (!plan) return problem(409, "plan_unavailable");
      if (!m.payToken) {
        await openMembershipOrder(m, plan.priceCents);
        await membershipStore.write(all);
        await recordAudit(me, {
          action: "membership.renewal_started",
          objectType: "membership",
          objectId: m.id,
        });
      }
      return HttpResponse.json({ membership: await studentView(m) });
    });
  }),

  http.post("/api/v1/memberships/cancel", async ({ cookies }) => {
    const me = await requirePermission(cookies, "own.pay");
    if (me instanceof Response) return me;
    await delay(400);
    const done = await oneAtATime(() => cancelMembership((all) => mine(all, me.email)));
    if (!done || done === "invalid") return invalidStatus();
    const { m, from } = done;
    await recordAudit(me, {
      action: "membership.cancelled",
      objectType: "membership",
      objectId: m.id,
      changes: [{ field: "status", from, to: "cancelled" }],
    });
    // In grace the paid month is already over, so this is `expired` straight away.
    return HttpResponse.json({ membership: await studentView(current(m)) });
  }),

  // shortcut: membership payments only, with mock ids; P2.3-10 (My payments) adds the other types.
  http.post<{ id: string }>(
    "/api/v1/memberships/:id/extend",
    async ({ request, cookies, params }) => {
      const me = await requirePermission(cookies, "memberships.manage");
      if (me instanceof Response) return me;
      const copy = request.clone();
      const bad = await invalid(extendSchema, request);
      if (bad) return bad;
      const all = await readAll();
      const m = all.find((item) => item.id === params.id);
      if (!m) return notFound();
      if (m.status === "pending_payment") return invalidStatus();
      const { until, reason } = extendSchema.parse(await copy.json());
      const end = m.currentPeriodEnd ? cambodiaDate(Date.parse(m.currentPeriodEnd)) : "";
      if (until <= end || until <= cambodiaDate(Date.now()))
        return fieldErrors({ until: "untilInvalid" });
      const before = { status: m.status, currentPeriodEnd: m.currentPeriodEnd };
      Object.assign(m, {
        status: "active",
        currentPeriodEnd: `${until}T23:59:59+07:00`,
        graceUntil: null,
        cancelledAt: null,
        // A new period can be reminded again.
        reminderSentAt: null,
      });
      await membershipStore.write(all);
      await recordAudit(me, {
        action: "membership.extended",
        objectType: "membership",
        objectId: m.id,
        changes: [
          { field: "status", from: before.status, to: m.status },
          { field: "currentPeriodEnd", from: before.currentPeriodEnd, to: m.currentPeriodEnd },
        ],
        reason,
      });
      return HttpResponse.json({ membership: view(m) });
    },
  ),

  http.post<{ id: string }>(
    "/api/v1/memberships/:id/cancel",
    async ({ request, cookies, params }) => {
      const me = await requirePermission(cookies, "memberships.manage");
      if (me instanceof Response) return me;
      const copy = request.clone();
      const bad = await invalid(cancelSchema, request);
      if (bad) return bad;
      const done = await oneAtATime(() =>
        cancelMembership((all) => all.find((item) => item.id === params.id)),
      );
      if (!done) return notFound();
      if (done === "invalid") return invalidStatus();
      const { m, from } = done;
      await recordAudit(me, {
        action: "membership.cancelled",
        objectType: "membership",
        objectId: m.id,
        changes: [{ field: "status", from, to: m.status }],
        reason: cancelSchema.parse(await copy.json()).reason,
      });
      return HttpResponse.json({ membership: view(m) });
    },
  ),

  http.post<{ id: string }>("/api/v1/memberships/:id/resume", async ({ cookies, params }) => {
    const me = await requirePermission(cookies, "memberships.manage");
    if (me instanceof Response) return me;
    const all = await readAll();
    const m = all.find((item) => item.id === params.id);
    if (!m) return notFound();
    if (m.status !== "cancelled" || !view(m).benefitActive) return invalidStatus();
    Object.assign(m, { status: "active", cancelledAt: null });
    await membershipStore.write(all);
    await recordAudit(me, {
      action: "membership.resumed",
      objectType: "membership",
      objectId: m.id,
      changes: [{ field: "status", from: "cancelled", to: "active" }],
    });
    return HttpResponse.json({ membership: view(m) });
  }),

  http.post<{ id: string }>("/api/v1/memberships/:id/reminder", async ({ cookies, params }) => {
    const me = await requirePermission(cookies, "memberships.manage");
    if (me instanceof Response) return me;
    const all = await readAll();
    const m = all.find((item) => item.id === params.id);
    if (!m) return notFound();
    if (m.status !== "active" && m.status !== "expired") return invalidStatus();
    m.reminderSentAt = new Date().toISOString();
    await membershipStore.write(all);
    await recordAudit(me, {
      action: "membership.reminder_sent",
      objectType: "membership",
      objectId: m.id,
    });
    return HttpResponse.json({ membership: view(m) });
  }),

  http.get("/api/v1/reports/memberships", async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "memberships.manage");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const day = (key: string) => {
      const value = params.get(key) ?? "";
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
    };
    const [from, to] = [day("from"), day("to")];
    const length = params.get("groupBy") === "day" ? 10 : 7;
    const all = await readAll();
    const now = Date.now();

    const zero = () => ({ new: 0, renewed: 0, cancelled: 0, expired: 0 });
    const totals = zero();
    const periods = new Map<string, ReturnType<typeof zero>>();
    const add = (kind: keyof ReturnType<typeof zero>, iso: string | null) => {
      if (!iso) return;
      const date = cambodiaDate(Date.parse(iso));
      if ((from && date < from) || (to && date > to)) return;
      const period = date.slice(0, length);
      const row = periods.get(period) ?? zero();
      periods.set(period, row);
      row[kind]++;
      totals[kind]++;
    };
    for (const m of all) {
      add("new", m.startedAt);
      for (const renewal of m.renewals) add("renewed", renewal);
      add("cancelled", m.cancelledAt);
      // Someone who cancelled has left, not lapsed.
      if (m.status === "expired" && !m.cancelledAt)
        add("expired", m.graceUntil ?? m.currentPeriodEnd);
    }

    const benefiting = all.map(view).filter((m) => m.benefitActive);
    const expiringIn30Days = benefiting.filter((m) => {
      const left = daysLeft(m, now);
      return left !== null && left >= 0 && left < 30;
    }).length;
    await delay(300);
    return HttpResponse.json({
      summary: { active: benefiting.length, ...totals, expiringIn30Days },
      byPeriod: [...periods]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([period, counts]) => ({ period, ...counts })),
    });
  }),
];
