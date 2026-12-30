import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseCents } from "@/features/admin/payments/schema";
import type { AdminPayment, AdminPaymentDetail } from "@/lib/api/phase2";

import { seedPayments } from "./payments-seed";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

type One = { payment: AdminPaymentDetail; errors?: Record<string, string>; code?: string };
type List = { payments: AdminPayment[]; total: number; statusCounts: Record<string, number> };

const get = (id: string) => callApi<One>("finance", "GET", `/payments/${id}`);
const verify = (id: string, body: object) =>
  callApi<One>("finance", "POST", `/payments/${id}/verify`, body);
const refund = (id: string, body: object, key: string = crypto.randomUUID()) =>
  callApi<One>("finance", "POST", `/payments/${id}/refunds`, body, {
    "Idempotency-Key": key,
  });
const manual = (amountCents: number, extra: object = {}) => ({
  amountCents,
  reason: "Cancelled",
  method: "manual",
  manualReference: "RFD-1",
  ...extra,
});

describe("parseCents", () => {
  it("converts dollars without float drift and refuses the rest", () => {
    expect(["0.29", "19.99", "1.1", "40"].map(parseCents)).toEqual([29, 1999, 110, 4000]);
    expect(["", "0", "-1", "1.234", "1,000", "1e3"].map(parseCents)).toEqual(Array(6).fill(null));
  });
});

describe("seed", () => {
  it("adds up", () => {
    for (const p of seedPayments) {
      expect(p.quote.totalCents).toBe(p.quote.subtotalCents - p.quote.discountCents);
      expect(p.amountCents).toBe(p.quote.totalCents);
      expect(p.refunds.reduce((sum, r) => sum + r.amountCents, 0)).toBe(p.refundedCents);
    }
  });
});

describe("access", () => {
  it.each([
    [null, 401, 401],
    ["student", 403, 403],
    ["trainer", 403, 403],
    ["coordinator", 403, 403],
    ["admin", 200, 403],
    ["finance", 200, 200],
  ] as const)("%s reads %i and writes %i", async (role, read, write) => {
    // A student gets their own payments from the same address.
    expect((await callApi(role, "GET", "/payments")).status).toBe(role === "student" ? 200 : read);
    expect((await callApi(role, "GET", "/payments/PAY-2026-000011")).status).toBe(read);
    const result = await callApi(role, "POST", "/payments/PAY-2026-000011/verify", {
      decision: "approve",
    });
    expect(result.status).toBe(write);
    const refunded = await callApi(role, "POST", "/payments/PAY-2026-000002/refunds", manual(100), {
      "Idempotency-Key": crypto.randomUUID(),
    });
    expect(refunded.status).toBe(write === 200 ? 201 : write);
  });
});

describe("list", () => {
  it("returns the queue oldest first and counts every status", async () => {
    const { body } = await callApi<List>(
      "finance",
      "GET",
      "/payments?status=pending_verification&status=under_review&sort=oldest",
    );
    expect(body.payments.map((p) => p.id.slice(-2))).toEqual(["11", "15", "16", "18", "19"]);
    expect(body.statusCounts.paid).toBeGreaterThan(0);
  });

  it("says who checked each payment and what the queue needs", async () => {
    const { body } = await callApi<List>("finance", "GET", "/payments?pageSize=100");
    const row = (n: string) => body.payments.find((p) => p.id.endsWith(n))!;
    expect(row("02")).toMatchObject({ checkedBy: "bakong", receivedCents: row("02").amountCents });
    expect(row("03").checkedBy).toBe("finance");
    expect(row("11")).toMatchObject({ checkedBy: null, checkedAt: null, hasProof: true });
    expect(row("16")).toMatchObject({ hasProof: false, receivedCents: 2000 });
  });

  it("filters refund due and searches document numbers", async () => {
    const due = await callApi<List>("admin", "GET", "/payments?refundDue=true");
    expect(due.body.payments.map((p) => p.id)).toEqual(["PAY-2026-000012"]);
    const found = await callApi<List>("admin", "GET", "/payments?q=RCP-2026-000002");
    expect(found.body.payments.map((p) => p.id)).toEqual(["PAY-2026-000002"]);
  });
});

describe("verify", () => {
  it("approves once, issues documents and records it", async () => {
    const { body } = await verify("PAY-2026-000011", { decision: "approve" });
    expect(body.payment.status).toBe("paid");
    expect(body.payment.enrollments[0].status).toBe("confirmed");
    expect(body.payment.documents.map((d) => d.kind)).toEqual(["invoice", "receipt"]);
    expect((await auditStore.read())[0]).toMatchObject({ action: "payment.approved" });
    expect((await verify("PAY-2026-000011", { decision: "approve" })).body.code).toBe(
      "invalid_status",
    );
  });

  it("needs a reason, and a return reference when money was received", async () => {
    const id = "PAY-2026-000016";
    expect((await verify(id, { decision: "reject", reason: " " })).body.errors).toEqual({
      reason: "reasonRequired",
    });
    expect((await verify(id, { decision: "reject", reason: "Wrong amount" })).body.errors).toEqual({
      returnReference: "returnReferenceRequired",
    });
    const { body } = await verify(id, {
      decision: "reject",
      reason: "Wrong amount",
      returnReference: "RET-1",
    });
    expect(body.payment.status).toBe("failed");
    expect(body.payment.enrollments[0].status).toBe("cancelled");
  });

  it("records a return reference even when the provider reported no money", async () => {
    const { body } = await verify("PAY-2026-000011", {
      decision: "reject",
      reason: "Batch cancelled",
      returnReference: "RET-2",
    });
    expect(body.payment.events.at(-1)?.note).toContain("RET-2");
  });
});

describe("refund", () => {
  it("requires a key and never refunds twice with the same one", async () => {
    const id = "PAY-2026-000002";
    const none = await callApi<One>("finance", "POST", `/payments/${id}/refunds`, manual(100));
    expect(none.body.code).toBe("idempotency_key_required");
    const key = crypto.randomUUID();
    await refund(id, manual(400), key);
    const again = await refund(id, manual(400), key);
    expect(again.status).toBe(201);
    expect(again.body.payment).toMatchObject({
      status: "partially_refunded",
      refundedCents: 400,
      refundableCents: 600,
    });
  });

  it("checks the amount, reference, provider and status", async () => {
    const id = "PAY-2026-000005";
    expect((await refund(id, manual(999999))).body.errors).toEqual({
      amountCents: "amountTooHigh",
    });
    expect((await refund(id, manual(10.5))).body.errors).toEqual({ amountCents: "amountInvalid" });
    expect((await refund(id, manual(100, { manualReference: "" }))).body.errors).toEqual({
      manualReference: "manualReferenceRequired",
    });
    expect((await refund(id, manual(100, { method: "provider" }))).body.code).toBe(
      "provider_refund_unavailable",
    );
    expect((await refund("PAY-2026-000017", manual(100))).body.code).toBe("invalid_status");
  });

  it("never offers more than was received after approving a short payment", async () => {
    const { body } = await verify("PAY-2026-000016", { decision: "approve" });
    expect(body.payment.refundableCents).toBe(2000);
    expect((await refund("PAY-2026-000016", manual(2500))).body.errors).toEqual({
      amountCents: "amountTooHigh",
    });
  });

  it("cancels only the chosen seats on a partial group refund", async () => {
    const id = "PAY-2026-000012";
    expect((await refund(id, manual(1000))).body.errors).toEqual({
      cancelReferences: "cancelReferencesInvalid",
    });
    const { body } = await refund(id, manual(5000, { cancelReferences: ["ENR-2026-000105"] }));
    // The seat was already cancelled; the other attendee keeps theirs.
    expect(body.payment.enrollments.map((e) => e.status)).toEqual(["confirmed", "cancelled"]);
    const both = ["ENR-2026-000104", "ENR-2026-000105"];
    const next = await refund(id, manual(1000, { cancelReferences: both }));
    expect(next.body.payment.enrollments.map((e) => e.status)).toEqual(["cancelled", "cancelled"]);
    expect((await get(id)).body.payment.status).toBe("partially_refunded");
  });
});

describe("documents", () => {
  it("answers not ready, not found, or refuses", async () => {
    const path = "/payments/PAY-2026-000002/documents/PAY-2026-000002-INV";
    expect((await callApi("finance", "GET", path)).status).toBe(409);
    expect((await callApi("student", "GET", path)).status).toBe(404);
    expect((await callApi("coordinator", "GET", path)).status).toBe(403);
    expect((await callApi(null, "GET", path)).status).toBe(401);
  });
});
