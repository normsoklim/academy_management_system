import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { refundSchema, verifySchema } from "@/features/admin/payments/schema";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  type AdminPayment,
  type AdminPaymentDetail,
  type PaymentEvent,
} from "@/lib/api/phase2";

import { readRegistrations } from "../registrations-store";
import { hasActiveSession, mockUser, sessionEmail, unauthorized, wantsStaffList } from "../session";
import {
  closeOrder,
  inReview,
  oneAtATime,
  ordersStore,
  paymentsStore,
  setEnrollment,
} from "./checkout-store";
import { isBatchCancelled } from "./batches-store";
import { membershipOrderClosed, membershipPaid, membershipRefunded } from "./memberships";
import { withRefundDue } from "./payments-seed";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";

export { paymentsStore };
/** `<paymentId>:<Idempotency-Key>` of refunds already made. */
const refundKeys = mockStore<string[]>("payment-refund-keys", []);

/** The last staff decision, else Bakong for a paid KHQR payment. */
function checked(p: AdminPaymentDetail): Pick<AdminPayment, "checkedBy" | "checkedAt"> {
  const staff = p.events.findLast(
    (e) => e.actor && ["approved", "rejected", "refunded"].includes(e.type),
  );
  if (staff) return { checkedBy: "finance", checkedAt: staff.at };
  return p.method === "khqr" && p.paidAt
    ? { checkedBy: "bakong", checkedAt: p.paidAt }
    : { checkedBy: null, checkedAt: null };
}

const summary = (p: AdminPaymentDetail): AdminPayment => ({
  ...checked(p),
  hasProof: p.proofUrl !== null,
  receivedCents:
    p.received?.currency === "USD" ? Math.round(Number(p.received.amount) * 100) : null,
  id: p.id,
  type: p.type,
  reference: p.reference,
  title: p.title,
  courseCode: p.courseCode,
  status: p.status,
  method: p.method,
  amountCents: p.amountCents,
  refundedCents: p.refundedCents,
  currency: p.currency,
  payerName: p.payerName,
  payerEmail: p.payerEmail,
  studentId: p.studentId,
  refundDue: p.refundDue,
  createdAt: p.createdAt,
  paidAt: p.paidAt,
});

const notFound = () => problem(404, "payment_not_found");

async function findPayment(id: unknown) {
  const payments = await paymentsStore.read();
  return { payments, payment: payments.find((p) => p.id === id) };
}

/** Schema issues in the contract's `{ errors: { field: key } }` shape. */
const schemaErrors = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return fieldErrors(errors);
};

export const paymentsHandlers: RequestHandler[] = [
  http.get("/api/v1/payments", async ({ request, cookies }) => {
    // Anyone else gets their own payments (my-payments.ts).
    if (!(await wantsStaffList(cookies, "finance.view"))) return;
    await delay(300);
    const params = new URL(request.url).searchParams;
    const oneOf = <T extends string>(list: readonly T[], value: string | null) =>
      list.includes(value as T) ? value : null;
    const method = oneOf(PAYMENT_METHODS, params.get("method"));
    const type = oneOf(PAYMENT_TYPES, params.get("type"));
    const course = params.get("course");
    const date = (key: string) => {
      const value = params.get(key) ?? "";
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
    };
    const from = date("from");
    const to = date("to");
    const q = params.get("q")?.trim().toLowerCase();
    const statuses = params
      .getAll("status")
      // The real API's words for the same two states, used by the menu badge.
      .map((s) => ({ pending: "pending_verification", processing: "under_review" })[s] ?? s)
      .filter((s) => (PAYMENT_STATUSES as readonly string[]).includes(s));
    const direction = params.get("sort") === "oldest" ? 1 : -1;

    const matching = (await paymentsStore.read()).filter(
      (p) =>
        (!method || p.method === method) &&
        (!type || p.type === type) &&
        (!course || p.courseCode === course) &&
        (!from || cambodiaDay(p.createdAt) >= from) &&
        (!to || cambodiaDay(p.createdAt) <= to) &&
        (params.get("refundDue") !== "true" || p.refundDue) &&
        (!q ||
          [
            p.id,
            p.reference,
            p.payerName,
            p.payerEmail,
            ...p.enrollments.map((e) => e.reference),
            ...p.documents.map((d) => d.number),
          ].some((value) => value.toLowerCase().includes(q))),
    );
    const statusCounts: Record<string, number> = {};
    for (const p of matching) statusCounts[p.status] = (statusCounts[p.status] ?? 0) + 1;
    const sorted = matching
      .filter((p) => statuses.length === 0 || statuses.includes(p.status))
      .sort((a, b) => direction * (Date.parse(a.createdAt) - Date.parse(b.createdAt)));
    const { items, ...page } = pageOf(sorted, params);
    return HttpResponse.json({
      payments: items.map(summary),
      ...page,
      statusCounts,
      pagination: { total: page.total },
    });
  }),

  http.get("/api/v1/payments/:id", async ({ params, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "finance.view");
    if (me instanceof Response) return me;
    const { payment } = await findPayment(params.id);
    return payment ? HttpResponse.json({ payment }) : notFound();
  }),

  http.post("/api/v1/payments/:id/verify", async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "finance.manage");
    if (me instanceof Response) return me;
    const sent = await request.json().catch(() => null);
    return oneAtATime(async () => {
      const { payments, payment } = await findPayment(params.id);
      if (!payment) return notFound();
      if (payment.status !== "pending_verification" && payment.status !== "under_review")
        return problem(409, "invalid_status");
      const parsed = verifySchema.safeParse(sent);
      if (!parsed.success) return schemaErrors(parsed.error.issues);
      const body = parsed.data;
      const order = (await ordersStore.read()).find((o) => o.paymentIds.includes(payment.id));
      // A join and its renewals share a reference, so a membership is matched by pay link only.
      const sameOrder = (p: AdminPaymentDetail) =>
        order
          ? order.paymentIds.includes(p.id)
          : p.type !== "membership" && p.reference === payment.reference;
      const others = payments.filter((p) => p.id !== payment.id && sameOrder(p));
      const orderPaid = others.some(
        (p) => p.status === "paid" || p.status === "partially_refunded",
      );
      const approve = body.decision === "approve";
      if (approve && orderPaid) return problem(409, "already_paid");
      const registrations = await readRegistrations();
      // Someone moved to another batch before this one was cancelled still has a seat to pay for.
      const seated = payment.enrollments.some((e) =>
        registrations.some((r) => r.reference === e.reference && r.status !== "cancelled"),
      );
      if (approve && !seated && (await isBatchCancelled(payment.courseCode)))
        return problem(409, "batch_cancelled");
      // A cancelled membership stays cancelled: the money is returned with a rejection.
      if (approve && payment.type === "membership" && order?.closed)
        return problem(409, "invalid_status");
      // A rejected extra payment leaves what the other one paid for, or may still pay for.
      const onlyThis = orderPaid || (!approve && others.some(inReview));
      if (
        !approve &&
        payment.status === "under_review" &&
        payment.received &&
        !body.returnReference
      )
        return fieldErrors({ returnReference: "returnReferenceRequired" });

      const at = new Date().toISOString();
      const event = (type: PaymentEvent["type"], note: string | null = null): PaymentEvent => ({
        id: crypto.randomUUID(),
        at,
        type,
        actor: person(me),
        note,
      });
      const document = (kind: "invoice" | "receipt", prefix: string) => ({
        id: `${payment.id}-${prefix}`,
        kind,
        number: `${prefix}-${payment.id.slice(4)}`,
        issuedAt: at,
        amountCents: payment.amountCents,
      });
      if (!onlyThis)
        for (const e of payment.enrollments)
          await (approve
            ? setEnrollment(e.reference, "confirmed")
            : setEnrollment(e.reference, "cancelled", ["pending", "confirmed"]));
      // Staff may have cancelled a seat meanwhile: it stays cancelled, so a refund shows as due.
      const after = await readRegistrations();
      const enrollments = onlyThis
        ? payment.enrollments
        : payment.enrollments.map((e) => ({
            ...e,
            status:
              !approve || after.find((r) => r.reference === e.reference)?.status === "cancelled"
                ? ("cancelled" as const)
                : ("confirmed" as const),
          }));
      // Never more than the bank received: an approved short payment refunds only that.
      const receivedCents =
        payment.received?.currency === "USD"
          ? Math.round(Number(payment.received.amount) * 100)
          : payment.amountCents;
      const refundableCents = Math.min(payment.amountCents, receivedCents);
      const decided: AdminPaymentDetail = approve
        ? {
            ...payment,
            status: "paid",
            paidAt: at,
            enrollments,
            refundableCents,
            policyRefundCents: refundableCents,
            documents: [document("invoice", "INV"), document("receipt", "RCP")],
            events: [...payment.events, event("approved"), event("paid")],
          }
        : {
            ...payment,
            status: "failed",
            enrollments,
            events: [
              ...payment.events,
              event(
                "rejected",
                body.returnReference
                  ? `${body.reason} (money returned: ${body.returnReference})`
                  : body.reason,
              ),
            ],
          };
      const updated = withRefundDue(decided);
      await paymentsStore.write(payments.map((p) => (p.id === updated.id ? updated : p)));
      if (!onlyThis) {
        if (payment.type === "membership")
          await (approve
            ? membershipPaid(payment.reference, updated)
            : membershipOrderClosed(payment.reference, order?.payToken ?? null));
        if (!approve && order) await closeOrder(order.payToken);
      }
      await recordAudit(me, {
        action: approve ? "payment.approved" : "payment.rejected",
        objectType: "payment",
        objectId: payment.id,
        changes: [{ field: "status", from: payment.status, to: updated.status }],
        reason: body.decision === "reject" ? body.reason : undefined,
      });
      return HttpResponse.json({ payment: updated });
    });
  }),

  http.post("/api/v1/payments/:id/refunds", async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "finance.manage");
    if (me instanceof Response) return me;
    const key = request.headers.get("Idempotency-Key") ?? "";
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
      return problem(400, "idempotency_key_required");
    const sent = await request.json().catch(() => null);
    return oneAtATime(async () => {
      const { payments, payment } = await findPayment(params.id);
      if (!payment) return notFound();
      const keys = await refundKeys.read();
      const used = `${payment.id}:${key}`;
      if (keys.includes(used)) return HttpResponse.json({ payment }, { status: 201 });
      if (payment.status !== "paid" && payment.status !== "partially_refunded")
        return problem(409, "invalid_status");
      const parsed = refundSchema.safeParse(sent);
      if (!parsed.success) return schemaErrors(parsed.error.issues);
      const { amountCents, reason, method, manualReference, cancelReferences = [] } = parsed.data;
      if (amountCents > payment.refundableCents)
        return fieldErrors({ amountCents: "amountTooHigh" });
      if (method === "provider" && !payment.providerRefundAvailable)
        return problem(409, "provider_refund_unavailable");

      const full = amountCents === payment.refundableCents;
      const active = payment.enrollments.filter((e) => e.status !== "cancelled");
      const needsChoice = !full && payment.type === "group" && active.length > 0;
      if (
        needsChoice &&
        (cancelReferences.length === 0 ||
          !cancelReferences.every((ref) => payment.enrollments.some((e) => e.reference === ref)))
      )
        return fieldErrors({ cancelReferences: "cancelReferencesInvalid" });
      const cancels = (ref: string) =>
        full || payment.type !== "group" || cancelReferences.includes(ref);

      const at = new Date().toISOString();
      const refundedCents = payment.refundedCents + amountCents;
      const count = payment.refunds.length + 1;
      const refunded: AdminPaymentDetail = {
        ...payment,
        status: full ? "refunded" : "partially_refunded",
        refundedCents,
        refundableCents: payment.refundableCents - amountCents,
        policyRefundCents: Math.max(0, payment.policyRefundCents - amountCents),
        enrollments: payment.enrollments.map((e) =>
          cancels(e.reference) ? { ...e, status: "cancelled" } : e,
        ),
        refunds: [
          ...payment.refunds,
          {
            id: `${payment.id}-refund-${count}`,
            amountCents,
            reason,
            method,
            manualReference: method === "manual" ? (manualReference ?? null) : null,
            createdAt: at,
            createdBy: person(me),
          },
        ],
        documents: [
          ...payment.documents,
          {
            id: `${payment.id}-CN-${count}`,
            kind: "credit_note",
            // The credit note number format is not decided (D23).
            number: `CN-${payment.id.slice(4)}-${count}`,
            issuedAt: at,
            amountCents,
          },
        ],
        events: [
          ...payment.events,
          { id: crypto.randomUUID(), at, type: "refunded", actor: person(me), note: reason },
        ],
      };
      const updated = withRefundDue(refunded);
      await paymentsStore.write(payments.map((p) => (p.id === updated.id ? updated : p)));
      await refundKeys.write([...keys, used]);
      for (const e of updated.enrollments)
        if (e.status === "cancelled")
          await setEnrollment(e.reference, "cancelled", ["pending", "confirmed"]);
      if (payment.type === "membership") await membershipRefunded(payment.reference);
      await recordAudit(me, {
        action: "refund.created",
        objectType: "refund",
        objectId: payment.id,
        changes: [
          { field: "status", from: payment.status, to: updated.status },
          { field: "refundedCents", from: payment.refundedCents, to: refundedCents },
        ],
        reason,
      });
      return HttpResponse.json({ payment: updated }, { status: 201 });
    });
  }),

  http.get("/api/v1/payments/:id/documents/:documentId", async ({ params, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (me.role === "trainer" || me.role === "coordinator") return problem(403, "forbidden");
    const { payment } = await findPayment(params.id);
    const mine = me.role !== "student" || payment?.payerEmail === me.email;
    if (!payment || !mine || !payment.documents.some((d) => d.id === params.documentId))
      return problem(404, "document_not_found");
    // The mock makes no PDFs.
    return problem(409, "document_not_ready");
  }),
];
