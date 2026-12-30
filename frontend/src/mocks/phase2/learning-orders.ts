import { EXTEND_DAYS } from "@/features/admin/course-access/api";
import { catalog } from "@/features/learning/data";
import type { AdminPaymentDetail, Quote } from "@/lib/api/phase2";

import { accessChanges, accessId, type Extension } from "./access-changes";
import { checkOrder, settleDueOrders } from "./checkout";
import {
  closeOrder,
  inReview,
  isAttemptOf,
  oneAtATime,
  openOrder,
  ordersStore,
  paymentsStore,
  type StoredOrder,
} from "./checkout-store";
import { addMonth } from "./memberships";
import { problem } from "./store";

// Buying online courses and the learning pass (P3.0-07e). Access is worked out from the paid orders,
// so an approval or a refund by the Accountant changes it with nothing else to update.
type Kind = "online_course" | "learning_pass";
type Period = NonNullable<StoredOrder["accessPeriod"]>;

const DAY_MS = 86_400_000;
/** D15 and D55, proposed: three days to pay for the next month. */
export const PASS_GRACE_MS = 3 * DAY_MS;

const isMine = (email: string) => (o: StoredOrder) =>
  o.payer.email === email && (o.type === "online_course" || o.type === "learning_pass");
const isPaid = (p: AdminPaymentDetail) => p.status === "paid" || p.status === "partially_refunded";

/** Asks "Bakong" about this student's open orders. Only inside `oneAtATime`. */
async function settle(email: string) {
  for (const order of (await ordersStore.read()).filter(isMine(email)))
    if (!order.closed) await checkOrder(order);
}

export const settleLearning = async (email: string) => {
  // Orders past their hold give their promotion use back. Never inside `oneAtATime`.
  await settleDueOrders();
  await oneAtATime(() => settle(email));
};

const appliedIds = (quote: Quote) =>
  quote.discounts
    .filter((d) => d.applied)
    .map((d) => d.promotionId ?? d.source)
    .sort()
    .join();

const codeOf = (quote: Quote) =>
  quote.discounts.find((d) => d.applied && d.source === "code")?.promotionId ?? null;

export type Bought = {
  code: string;
  /** The end, also when it is over. Null after a refund. */
  expiresAt: string | null;
  lost: "expired" | "refunded" | null;
  /** The payment it rests on. */
  paymentId: string | null;
};

/** A transfer counts from when it was sent, not from its approval. */
const sentAt = (p: AdminPaymentDetail) =>
  p.events.find((e) => e.type === "transfer_submitted")?.at ?? p.paidAt ?? p.createdAt;

/** Adds the days of one extension to the later of the end and the day it was given. */
export const extend = (end: string, { at }: Extension) =>
  new Date(Math.max(Date.parse(end), Date.parse(at)) + EXTEND_DAYS * DAY_MS).toISOString();

export type BoughtPass = {
  months: { id: string; at: string; sentAt: string }[];
  extensions: Extension[];
  /** When each transfer that Finance still checks was sent. */
  checking: string[];
};

/** What this student paid for: one entry for each course, and the pass. */
export async function boughtBy(email: string) {
  const [orders, payments, changes] = await Promise.all([
    ordersStore.read(),
    paymentsStore.read(),
    accessChanges.read(),
  ]);
  const extensionsOf = (code: string | null, paymentIds: string[]) =>
    (changes[accessId(email, code)]?.extensions ?? []).filter(
      (e) => e.paymentId && paymentIds.includes(e.paymentId),
    );
  const all = orders
    .filter(isMine(email))
    .flatMap((order) =>
      payments.filter(isAttemptOf(order)).map((p) => ({ ...p, accessPeriod: order.accessPeriod })),
    );
  const mine = all
    .filter((p) => p.paidAt)
    .sort((a, b) => Date.parse(a.paidAt!) - Date.parse(b.paidAt!));
  // A course that cost nothing has no payment, only its order.
  const free = orders
    .filter((o) => isMine(email)(o) && o.freeAt)
    .map((o) => ({
      id: o.payToken,
      courseCode: o.courseCode,
      accessPeriod: o.accessPeriod,
      paidAt: o.freeAt!,
      paid: true,
    }));
  const paidFor = [
    ...mine.filter((p) => p.type === "online_course").map((p) => ({ ...p, paid: isPaid(p) })),
    ...free,
  ].sort((a, b) => Date.parse(a.paidAt!) - Date.parse(b.paidAt!));
  const courses = [...new Set(paidFor.map((p) => p.courseCode!))].map((code): Bought => {
    const last = paidFor.findLast((p) => p.courseCode === code && p.paid);
    if (!last) return { code, expiresAt: null, lost: "refunded", paymentId: null };
    const end = extensionsOf(code, [last.id]).reduce(
      extend,
      addPeriod(
        last.paidAt!,
        // Saved before orders kept it: the period of the catalog, which was the only one then.
        last.accessPeriod ?? catalog.find((c) => c.code === code)!.accessPeriod,
      ),
    );
    const over = Date.parse(end) <= Date.now();
    return { code, expiresAt: end, lost: over ? "expired" : null, paymentId: last.id };
  });
  const passes = all.filter((p) => p.type === "learning_pass");
  const months = mine
    .filter((p) => p.type === "learning_pass" && isPaid(p))
    .map((p) => ({ id: p.id, at: p.paidAt!, sentAt: sentAt(p) }));
  const pass: BoughtPass = {
    months,
    extensions: extensionsOf(
      null,
      months.map((m) => m.id),
    ),
    checking: passes.filter(inReview).map(sentAt),
  };
  return { courses, pass };
}

function addPeriod(from: string, { count, unit }: Period) {
  if (unit === "day") return new Date(Date.parse(from) + count * DAY_MS).toISOString();
  let end = from;
  for (let i = 0; i < count; i++) end = addMonth(end);
  return end;
}

/**
 * The pass after its paid months and extensions, in the order they came, so a month paid after an
 * extension adds to it. `open` lasts through the grace days, and while Finance checks a transfer that
 * was sent before they ended (D55).
 */
export function passAfter(before: string | null, { months, extensions, checking }: BoughtPass) {
  if (!months.length) return null;
  const inGrace = (end: string, sent: string) =>
    Date.parse(end) + PASS_GRACE_MS >= Date.parse(sent);
  const end = [...months, ...extensions]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .reduce<string | null>(
      (until, step) =>
        "sentAt" in step
          ? addMonth(until && inGrace(until, step.sentAt) ? until : step.at)
          : extend(until ?? step.at, step),
      before,
    )!;
  const open =
    Date.parse(end) + PASS_GRACE_MS > Date.now() || checking.some((sent) => inGrace(end, sent));
  return { end, open };
}

export const oneLine = (
  kind: Kind,
  courseCode: string | null,
  title: string,
  priceCents: number,
  member: { percent: number; amountCents: number } | null,
): Quote => {
  const discountCents = member?.amountCents ?? 0;
  const totalCents = priceCents - discountCents;
  return {
    kind,
    currency: "USD",
    lines: [
      { courseCode, title, quantity: 1, unitPriceCents: priceCents, discountCents, totalCents },
    ],
    subtotalCents: priceCents,
    discountCents,
    totalCents,
    isMember: member !== null,
    discounts: member
      ? [
          {
            source: "member",
            promotionId: null,
            name: "Member benefit",
            percentOff: member.percent,
            amountCents: member.amountCents,
            applied: true,
            reason: null,
          },
        ]
      : [],
    freeCourses: [],
  };
};

export type Purchase = {
  kind: Kind;
  courseCode: string | null;
  title: string;
  quote: Quote;
  /** Not for the pass. */
  accessPeriod?: Period;
  payBy: string;
};

/**
 * The order to pay, made once: a second call gives the open one, and the one Finance still checks.
 * `offer` runs after the open payments were settled, and answers with an error when there is
 * nothing to buy, or "keep" when it is not sold any more and only an order made before stays.
 * `offer` gets the discount code of the open order; `asked` is the code the student sent.
 */
export const learningOrder = async (
  me: { id: string; name: string; email: string },
  kind: Kind,
  courseCode: string | null,
  offer: (openCode: string | null) => Promise<Purchase | Response | "keep">,
  asked?: string | null,
): Promise<{ payToken: string | null; created: boolean } | Response> => {
  await settleDueOrders();
  return oneAtATime(async () => {
    await settle(me.email);
    const [orders, payments] = await Promise.all([ordersStore.read(), paymentsStore.read()]);
    const mine = orders.filter(
      (o) => isMine(me.email)(o) && o.type === kind && o.courseCode === courseCode,
    );
    const attempts = (o: StoredOrder) => payments.filter(isAttemptOf(o));
    const open =
      mine.find((o) => attempts(o).some(inReview) && !attempts(o).some(isPaid)) ??
      mine.find(
        (o) =>
          !o.closed && attempts(o).every((p) => p.status === "pending" || p.status === "expired"),
      );
    const same = open && { payToken: open.payToken, created: false };
    const applied = open ? codeOf(open.quote) : null;
    // The price of this order stays, so another code cannot be taken.
    const unchanged = (why = "payment_started") =>
      asked === undefined || asked === applied ? same! : problem(409, why);
    // A payment that ran out does not hold the old price: every page shows today's.
    if (open && attempts(open).some((p) => p.status !== "expired")) return unchanged();

    const wanted = await offer(applied);
    if (wanted === "keep")
      return open ? unchanged("course_unavailable") : problem(404, "course_not_found");
    if (wanted instanceof Response) return wanted;
    const { title, quote, accessPeriod, payBy } = wanted;
    const samePeriod =
      open?.accessPeriod?.count === accessPeriod?.count &&
      open?.accessPeriod?.unit === accessPeriod?.unit;
    // The same total can come from another discount, which must then get the use.
    const sameOffer =
      open?.quote.totalCents === quote.totalCents &&
      appliedIds(open.quote) === appliedIds(quote) &&
      samePeriod;
    if (sameOffer) return same!;
    // Nobody is paying the old offer, for example from before joining the membership.
    if (open) await closeOrder(open.payToken);
    const prefix = kind === "learning_pass" ? "PASS" : "ONL";
    const count = orders.filter((o) => o.type === kind).length + 1;
    const { payToken } = await openOrder({
      type: kind,
      reference: `${prefix}-2026-${String(count).padStart(6, "0")}`,
      title,
      courseCode,
      startsAt: null,
      quote,
      accessPeriod,
      payBy,
      payer: { name: me.name, email: me.email, studentId: me.id },
      membershipId: null,
    });
    if (quote.totalCents > 0) return { payToken, created: true };
    // Nothing to pay, for example with a member discount of 100%: the course opens now.
    await ordersStore.write(
      (await ordersStore.read()).map((o) =>
        o.payToken === payToken ? { ...o, closed: true, freeAt: new Date().toISOString() } : o,
      ),
    );
    return { payToken: null, created: true };
  });
};
