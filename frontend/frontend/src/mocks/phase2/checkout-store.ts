import type { AdminPaymentDetail, PaymentType, Quote } from "@/lib/api/phase2";

import { readRegistrations, writeRegistrations } from "../registrations-store";
import { seedPayments, withRefundDue } from "./payments-seed";
import { mockStore } from "./store";

// Here, not in ./payments: Finance's decision in ./payments reaches back into this file.
export const paymentsStore = mockStore("payments", seedPayments);

export const inReview = (p: AdminPaymentDetail) =>
  p.status === "pending_verification" || p.status === "under_review";

function makeQueue() {
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  };
}
/** One write at a time, so a double click cannot make two payments or settle one twice. */
export const oneAtATime = makeQueue();
/**
 * Taking seats: the check and the write belong together. Its tasks may use `oneAtATime`, never the
 * other way round, or both wait forever.
 */
export const oneSeatChangeAtATime = makeQueue();
/**
 * Issuing and revoking certificates. Its tasks may use `oneAtATime`, never the other way round.
 * shortcut: one queue for each tab; the backend needs a transaction, and unique certificate numbers
 * and one completion for each student and course.
 */
export const oneCertificateAtATime = makeQueue();

export async function setEnrollment(
  reference: string,
  status: "confirmed" | "cancelled",
  from: string[] = ["pending"],
) {
  await writeRegistrations(
    (await readRegistrations()).map((r) =>
      r.reference === reference && from.includes(r.status)
        ? { ...r, status, updatedAt: new Date().toISOString() }
        : r,
    ),
  );
}

// One pay link per order. The attempts are in `paymentsStore`, so Finance sees them too.
export type StoredOrder = {
  payToken: string;
  type: PaymentType;
  reference: string;
  title: string;
  courseCode: string | null;
  startsAt: string | null;
  /** Stored when the order is made: later price changes never alter it. */
  quote: Quote;
  payBy: string;
  /** A group organizer is not a student. */
  payer: { name: string; email: string; studentId: string | null };
  membershipId: string | null;
  /**
   * Every seat the order pays for: none for a membership; the paid one then the free one for Buy 1
   * Get 1; every attendee for a group, whose `reference` is the GRP id.
   */
  enrollments: { reference: string; name: string }[];
  /** Attempts, oldest first. Not found by `reference`: a join and its renewals share one. */
  paymentIds: string[];
  closed: boolean;
  /** Set when there was nothing to pay: the course opened then, without a payment. */
  freeAt?: string;
};

export const membershipQuote = (priceCents: number): Quote => ({
  kind: "membership",
  currency: "USD",
  lines: [
    {
      courseCode: null,
      title: "Monthly membership",
      quantity: 1,
      unitPriceCents: priceCents,
      discountCents: 0,
      totalCents: priceCents,
    },
  ],
  subtotalCents: priceCents,
  discountCents: 0,
  totalCents: priceCents,
  isMember: false,
  discounts: [],
  freeCourses: [],
});

/** Members whose bank transfer staff are checking; the payments are in payments-seed.ts. */
const checking = (paymentId: string, membershipId: string, name: string, student: string) => ({
  payToken: `demo-${membershipId}`,
  type: "membership" as const,
  reference: membershipId,
  title: "Monthly membership",
  courseCode: null,
  startsAt: null,
  quote: membershipQuote(1500),
  payBy: "2026-12-24T09:00:00+07:00",
  payer: {
    name,
    email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
    studentId: student,
  },
  membershipId,
  enrollments: [],
  paymentIds: [paymentId],
  closed: false,
});
const seed: StoredOrder[] = [
  checking("PAY-2026-000019", "mem-000009", "Chan Sreymom", "STU-2026-00034"),
  checking("PAY-2026-000018", "mem-000008", "Ouk Rotha", "STU-2026-00030"),
];
export const ordersStore = mockStore<StoredOrder[]>("checkout-orders", seed, seedPayments);

export async function openOrder(
  order: Omit<StoredOrder, "payToken" | "paymentIds" | "closed" | "enrollments" | "freeAt"> & {
    /** A fixed link, for the demo data of the groups mock. */
    payToken?: string;
    enrollments?: StoredOrder["enrollments"];
  },
) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const payToken =
    order.payToken ?? [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const enrollments =
    order.enrollments ??
    (order.type === "enrollment" ? [{ reference: order.reference, name: order.payer.name }] : []);
  const stored = { ...order, payToken, enrollments, paymentIds: [], closed: false };
  await ordersStore.write([stored, ...(await ordersStore.read())]);
  return stored;
}

/** Staff confirmed a cancelled seat that is paid for: its refund is no longer due. */
export async function restorePaidSeat(reference: string) {
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) =>
      p.status === "paid" && p.enrollments.some((e) => e.reference === reference)
        ? withRefundDue({
            ...p,
            policyRefundCents: p.refundableCents,
            enrollments: p.enrollments.map((e) =>
              e.reference === reference ? { ...e, status: "confirmed" as const } : e,
            ),
          })
        : p,
    ),
  );
}

export const isAttemptOf = (order: StoredOrder) => (p: AdminPaymentDetail) =>
  order.paymentIds.includes(p.id);

/**
 * Nothing more can be paid on this link: an attempt still waiting for money expires, and a
 * transfer already sent goes to Finance to be returned. Ask Bakong first (`settleAndClose`).
 */
export async function closeOrder(payToken: string) {
  const orders = await ordersStore.read();
  const order = orders.find((o) => o.payToken === payToken);
  if (!order) return;
  await ordersStore.write(orders.map((o) => (o === order ? { ...o, closed: true } : o)));
  await expirePending(order);
  await moveAttempts(order, "pending_verification", "under_review");
}

export const expirePending = (order: StoredOrder) => moveAttempts(order, "pending", "expired");

async function moveAttempts(
  order: StoredOrder,
  from: AdminPaymentDetail["status"],
  to: "expired" | "under_review",
) {
  const mine = isAttemptOf(order);
  const at = new Date().toISOString();
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) =>
      mine(p) && p.status === from
        ? {
            ...p,
            status: to,
            events: [
              ...p.events,
              { id: crypto.randomUUID(), at, type: to, actor: null, note: null },
            ],
          }
        : p,
    ),
  );
}
