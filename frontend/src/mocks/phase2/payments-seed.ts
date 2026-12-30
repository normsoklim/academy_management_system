import { courses } from "@/features/catalog/data";
import type {
  AdminPaymentDetail,
  PaymentDocument,
  PaymentEvent,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  Person,
  Quote,
} from "@/lib/api/phase2";

import { seedAdminRegistrations } from "../admin-registrations";

// Fake payments for the Finance screens. Single references match src/mocks/admin-registrations.ts.
const staff: Person = { id: "usr-finance", name: "Finance team" };

const isRefundDue = (p: AdminPaymentDetail) =>
  (p.status === "paid" || p.status === "partially_refunded") &&
  p.policyRefundCents > 0 &&
  // Nothing was paid for a Buy 1 Get 1 free seat, so losing only that one (the second) owes nothing.
  (p.type === "enrollment" ? p.enrollments.slice(0, 1) : p.enrollments).some(
    (e) => e.status === "cancelled",
  );

/**
 * Works out again whether money is owed. A group owes an equal share for each cancelled seat
 * (proposed, D16), less what was already returned.
 */
export function withRefundDue(p: AdminPaymentDetail): AdminPaymentDetail {
  const gone = p.enrollments.filter((e) => e.status === "cancelled").length;
  const share = Math.round((p.amountCents * gone) / (p.enrollments.length || 1));
  const next =
    p.type === "group" && gone > 0
      ? {
          ...p,
          policyRefundCents: Math.min(p.refundableCents, Math.max(0, share - p.refundedCents)),
        }
      : p;
  return { ...next, refundDue: isRefundDue(next) };
}

const reference = (prefix: string, n: number) => `${prefix}-2026-${String(n).padStart(6, "0")}`;
const course = (code: string) => courses.find((c) => c.code === code)!;
const registration = (n: number) =>
  seedAdminRegistrations.find((r) => r.reference === reference("ENR", n))!;

type Spec = {
  n: number;
  type?: PaymentType;
  /** Enrollment number, or the group or membership id number. */
  order: number;
  status: PaymentStatus;
  method: PaymentMethod;
  at: string;
  /** Group only: [enrollment number, payer-registration number, cancelled]. */
  attendees?: [number, number, boolean?][];
  courseCode?: string;
  discountCents?: number;
  refundedCents?: number;
  policyRefundCents?: number;
  received?: string;
  /** Membership only: a member who is not in the sample registrations. */
  payer?: { name: string; email: string; studentId: string };
  /** Membership only: the plan price of that month, $15 unless set. */
  priceCents?: number;
};

function build(spec: Spec): AdminPaymentDetail {
  const { n, type = "enrollment", status, method, at, refundedCents = 0 } = spec;
  const single = type === "enrollment" ? registration(spec.order) : null;
  const payer = single ?? spec.payer ?? registration(spec.attendees?.[0][1] ?? 11);
  const courseCode = single?.courseCode ?? spec.courseCode ?? null;
  const title = courseCode ? course(courseCode).title : "Monthly membership";
  const quantity = spec.attendees?.length ?? 1;
  const unitPriceCents = courseCode ? course(courseCode).fee * 100 : (spec.priceCents ?? 1500);
  const discountCents = spec.discountCents ?? 0;
  const amountCents = unitPriceCents * quantity - discountCents;
  const id = reference("PAY", n);
  const quote: Quote = {
    kind: type,
    currency: "USD",
    lines: [
      {
        courseCode,
        title,
        quantity,
        unitPriceCents,
        discountCents,
        totalCents: amountCents,
      },
    ],
    subtotalCents: unitPriceCents * quantity,
    discountCents,
    totalCents: amountCents,
    isMember: type === "enrollment" && discountCents > 0,
    discounts: discountCents
      ? [
          {
            source: type === "group" ? "group" : "member",
            promotionId: null,
            name: type === "group" ? "Group discount" : "Member discount",
            percentOff: 10,
            amountCents: discountCents,
            applied: true,
            reason: null,
          },
        ]
      : [],
    freeCourses: [],
  };

  const paid = status === "paid" || status === "refunded" || status === "partially_refunded";
  const submitted = method === "bank_transfer" && status !== "pending" && status !== "expired";
  const later = (minutes: number) => new Date(Date.parse(at) + minutes * 60_000).toISOString();
  const events: PaymentEvent[] = [];
  const event = (
    type: PaymentEvent["type"],
    minutes: number,
    actor: Person | null = null,
    note: string | null = null,
  ) => events.push({ id: `${id}-${events.length + 1}`, at: later(minutes), type, actor, note });
  event("created", 0);
  if (submitted) event("transfer_submitted", 20);
  if (paid && method === "bank_transfer") event("approved", 90, staff);
  if (paid && method === "khqr") event("status_check", 2);
  if (paid) event("paid", method === "khqr" ? 2 : 90);
  if (status === "expired") event("expired", 30);
  if (status === "failed") event("rejected", 90, staff, "The transfer was not found at the bank");
  if (status === "under_review") {
    event("callback", 3);
    event("under_review", 3, null, "The amount received differs from the amount due");
  }
  if (refundedCents) event("refunded", 2000, staff);

  const number = (prefix: string) => reference(prefix, n);
  const document = (
    kind: PaymentDocument["kind"],
    prefix: string,
    cents: number,
    minutes: number,
  ): PaymentDocument => ({
    id: `${id}-${prefix}`,
    kind,
    number: number(prefix),
    issuedAt: later(minutes),
    amountCents: cents,
  });

  const enrollments: AdminPaymentDetail["enrollments"] = single
    ? [{ reference: single.reference, name: single.name, status: single.status }]
    : (spec.attendees ?? []).map(([enr, person, cancelled]) => ({
        reference: reference("ENR", enr),
        name: registration(person).name,
        status: cancelled ? "cancelled" : "confirmed",
      }));
  const refundableCents = paid ? amountCents - refundedCents : 0;

  const detail: AdminPaymentDetail = {
    id,
    type,
    reference:
      single?.reference ??
      // A membership payment carries the membership's own id, from ./memberships.
      (type === "group"
        ? reference("GRP", spec.order)
        : `mem-${String(spec.order).padStart(6, "0")}`),
    title,
    courseCode,
    status,
    method,
    amountCents,
    refundedCents,
    currency: "USD",
    payerName: payer.name,
    payerEmail: payer.email,
    studentId: type === "group" ? null : payer.studentId,
    refundDue: false,
    createdAt: at,
    paidAt: paid ? later(method === "khqr" ? 2 : 90) : null,
    quote,
    enrollments,
    providerReference:
      method === "khqr" && (paid || status === "under_review")
        ? `BKG-DEMO-${String(n).padStart(6, "0")}`
        : null,
    transferReference: submitted ? `TRF-DEMO-${String(n).padStart(4, "0")}` : null,
    proofUrl: submitted ? `https://example.com/payment-proofs/${id}.jpg` : null,
    received: spec.received
      ? { amount: spec.received, currency: "USD" }
      : paid
        ? { amount: (amountCents / 100).toFixed(2), currency: "USD" }
        : null,
    refundableCents,
    policyRefundCents: spec.policyRefundCents ?? refundableCents,
    providerRefundAvailable: method === "khqr",
    documents: paid
      ? [
          document("invoice", "INV", amountCents, 91),
          document("receipt", "RCP", amountCents, 91),
          ...(refundedCents ? [document("credit_note", "CN", refundedCents, 2000)] : []),
        ]
      : [],
    refunds: refundedCents
      ? [
          {
            id: `${id}-refund-1`,
            amountCents: refundedCents,
            reason: "Cancelled before the course started",
            method: "manual",
            manualReference: `RFD-DEMO-${String(n).padStart(4, "0")}`,
            createdAt: later(2000),
            createdBy: staff,
          },
        ]
      : [],
    events,
  };
  return { ...detail, refundDue: isRefundDue(detail) };
}

const day = (date: string, time: string) => `${date}T${time}:00+07:00`;

// The other months of the members in ./memberships, as [member, date, status, method, price].
type Month = [number, string, "paid" | "failed", PaymentMethod?, number?];
const members: Record<number, [string, number]> = {
  8: ["Ouk Rotha", 30],
  7: ["Seng Pisey", 27],
  6: ["Nhem Dalin", 36],
  5: ["Yim Chantha", 18],
  3: ["Mao Vuthy", 21],
  2: ["Pich Rathana", 22],
  1: ["Tep Navy", 16],
};
const months = (
  [
    [8, "2026-11-21", "paid", "bank_transfer"],
    [7, "2026-11-27", "paid"],
    [6, "2026-11-30", "paid"],
    [5, "2026-12-02", "paid", "bank_transfer"],
    [5, "2026-11-02", "paid", "bank_transfer"],
    [3, "2026-11-28", "paid"],
    [3, "2026-10-28", "paid"],
    [2, "2026-12-10", "failed", "bank_transfer"],
    [2, "2026-11-10", "paid", "bank_transfer"],
    [2, "2026-10-10", "paid", "bank_transfer"],
    [1, "2026-10-30", "paid"],
    [1, "2026-09-30", "paid", "khqr", 1200],
  ] satisfies Month[] as Month[]
).map(([order, date, status, method = "khqr", priceCents], i): Spec => {
  const [name, student] = members[order]!;
  return {
    n: 29 + i,
    type: "membership",
    order,
    status,
    method,
    at: day(date, "09:00"),
    priceCents,
    payer: {
      name,
      email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
      studentId: `STU-2026-${String(student).padStart(5, "0")}`,
    },
  };
});

export const seedPayments: AdminPaymentDetail[] = (
  [
    { n: 1, order: 1, status: "expired", method: "khqr", at: day("2026-11-20", "17:06") },
    { n: 2, order: 2, status: "paid", method: "khqr", at: day("2026-11-28", "08:52") },
    {
      n: 3,
      order: 3,
      status: "refunded",
      method: "bank_transfer",
      at: day("2026-12-02", "11:22"),
      refundedCents: 3500,
      policyRefundCents: 0,
    },
    { n: 4, order: 4, status: "paid", method: "khqr", at: day("2026-12-05", "15:32") },
    {
      n: 5,
      order: 6,
      status: "paid",
      method: "bank_transfer",
      at: day("2026-12-10", "09:02"),
      discountCents: 450,
    },
    { n: 6, order: 7, status: "failed", method: "bank_transfer", at: day("2026-12-12", "13:02") },
    { n: 7, order: 8, status: "paid", method: "khqr", at: day("2026-12-14", "19:22") },
    { n: 8, order: 9, status: "paid", method: "khqr", at: day("2026-12-15", "09:47") },
    {
      n: 9,
      type: "membership",
      order: 4,
      status: "paid",
      method: "khqr",
      at: day("2026-12-10", "09:00"),
      payer: { name: "Ly Kimheng", email: "ly.kimheng@example.com", studentId: "STU-2026-00041" },
    },
    {
      n: 10,
      type: "group",
      order: 1,
      status: "partially_refunded",
      method: "bank_transfer",
      at: day("2026-12-16", "10:00"),
      courseCode: "HR2701-101",
      attendees: [
        [101, 14],
        [102, 13],
        [103, 12, true],
      ],
      discountCents: 900,
      refundedCents: 2700,
      policyRefundCents: 0,
    },
    {
      n: 11,
      order: 10,
      status: "pending_verification",
      method: "bank_transfer",
      at: day("2026-12-16", "14:20"),
    },
    {
      n: 12,
      type: "group",
      order: 2,
      status: "paid",
      method: "bank_transfer",
      at: day("2026-12-17", "09:00"),
      courseCode: "TAX2702-201",
      attendees: [
        [104, 9],
        [105, 8, true],
      ],
      policyRefundCents: 5000,
    },
    { n: 13, order: 11, status: "paid", method: "khqr", at: day("2026-12-17", "10:32") },
    { n: 14, order: 13, status: "paid", method: "khqr", at: day("2026-12-17", "21:42") },
    {
      n: 15,
      order: 12,
      status: "pending_verification",
      method: "bank_transfer",
      at: day("2026-12-18", "07:40"),
    },
    {
      n: 16,
      order: 14,
      status: "under_review",
      method: "khqr",
      at: day("2026-12-18", "08:07"),
      received: "20.00",
    },
    { n: 17, order: 5, status: "pending", method: "khqr", at: day("2026-12-22", "09:40") },
    {
      n: 18,
      type: "membership",
      order: 8,
      status: "pending_verification",
      method: "bank_transfer",
      at: day("2026-12-21", "15:10"),
      payer: { name: "Ouk Rotha", email: "ouk.rotha@example.com", studentId: "STU-2026-00030" },
    },
    {
      n: 19,
      type: "membership",
      order: 9,
      status: "pending_verification",
      method: "bank_transfer",
      at: day("2026-12-22", "08:30"),
      payer: {
        name: "Chan Sreymom",
        email: "chan.sreymom@example.com",
        studentId: "STU-2026-00034",
      },
    },
    // The confirmed seats that fill the class lists.
    { n: 20, order: 15, status: "paid", method: "khqr", at: day("2026-12-18", "09:02") },
    { n: 21, order: 16, status: "paid", method: "khqr", at: day("2026-12-18", "09:12") },
    { n: 22, order: 17, status: "paid", method: "bank_transfer", at: day("2026-12-18", "09:22") },
    { n: 23, order: 18, status: "paid", method: "khqr", at: day("2026-12-18", "09:32") },
    { n: 24, order: 19, status: "paid", method: "khqr", at: day("2026-12-18", "09:42") },
    { n: 25, order: 20, status: "paid", method: "bank_transfer", at: day("2026-12-18", "09:52") },
    { n: 26, order: 21, status: "paid", method: "khqr", at: day("2026-12-18", "10:02") },
    { n: 27, order: 22, status: "paid", method: "khqr", at: day("2026-12-18", "10:12") },
    { n: 28, order: 23, status: "paid", method: "khqr", at: day("2026-12-18", "10:22") },
    ...months,
  ] satisfies Spec[]
).map(build);
