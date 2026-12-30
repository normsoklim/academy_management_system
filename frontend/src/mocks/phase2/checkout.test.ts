import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkoutStep, type CheckoutOrder } from "@/features/checkout/api";
import type { Membership } from "@/features/membership/api";
import type { AdminRegistration } from "@/lib/api/client";
import type { AdminPayment, AdminPaymentDetail, Quote } from "@/lib/api/phase2";

import { readRegistrations, writeRegistrations } from "../registrations-store";
import { loadBatches, releasePayments } from "./batches-store";
import { openEnrollmentOrder } from "./checkout";
import { openOrder, ordersStore, setEnrollment, type StoredOrder } from "./checkout-store";
import { addMonth, membershipStore } from "./memberships";
import { callApi, stubStores } from "./test-api";

type Answer = { order: CheckoutOrder; code?: string };
const get = async (token: string) =>
  (await callApi<Answer>(null, "GET", `/pay/${token}`)).body.order;
const pay = (payToken: string, extra: object = {}) =>
  callApi<Answer>(null, "POST", "/payments", { payToken, method: "khqr", ...extra });
const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

/** A guest's new enrollment in a paid course. */
async function enrollment(email = "guest@example.com", sessionEmail: string | null = null) {
  const all = await readRegistrations();
  const registration: AdminRegistration = {
    ...all[0]!,
    reference: "ENR-2026-009999",
    courseCode: "BUS2701-101",
    email,
    status: "pending",
    enrolledAt: new Date().toISOString(),
  };
  await writeRegistrations([registration, ...all]);
  return (await openEnrollmentOrder(registration, sessionEmail)) as StoredOrder;
}
const seat = async () =>
  (await readRegistrations()).find((r) => r.reference === "ENR-2026-009999")?.status;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T10:00:00+07:00"));
  stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("KHQR checkout", () => {
  it("confirms the seat only after the payment is verified, and shows it to Finance", async () => {
    const { payToken, quote } = await enrollment();
    expect(checkoutStep(await get(payToken))).toBe("start");
    const started = await pay(payToken);
    expect(started.status).toBe(201);
    expect(checkoutStep(started.body.order)).toBe("scan");
    expect(started.body.order.payment?.amountCents).toBe(quote.totalCents);
    expect(checkoutStep(await get(payToken))).toBe("scan");
    expect(await seat()).toBe("pending");

    wait(11);
    const paid = await get(payToken);
    expect(checkoutStep(paid)).toBe("paid");
    expect(paid).toMatchObject({ payBy: null, methods: [] });
    expect(await seat()).toBe("confirmed");
    expect((await pay(payToken)).body.code).toBe("already_paid");
    const finance = await callApi<{ payments: AdminPayment[] }>(
      "finance",
      "GET",
      "/payments?q=ENR-2026-009999",
    );
    expect(finance.body.payments.map((p) => p.status)).toEqual(["paid"]);
  });

  it("makes one payment on a double click and ignores an amount from the client", async () => {
    const { payToken, quote } = await enrollment();
    const first = await pay(payToken, { amountCents: 1, totalCents: 1 });
    const second = await pay(payToken);
    expect(second.status).toBe(200);
    expect(second.body.order.payment?.id).toBe(first.body.order.payment?.id);
    expect(first.body.order.payment?.amountCents).toBe(quote.totalCents);
  });

  it("lets an expired code be replaced until the hold ends, then releases the seat", async () => {
    const { payToken } = await enrollment("unpaid@example.com");
    const first = await pay(payToken);
    wait(61);
    const expired = await get(payToken);
    expect(checkoutStep(expired)).toBe("start");
    expect(expired.payment?.status).toBe("expired");
    const second = await pay(payToken);
    expect(second.status).toBe(201);
    expect(second.body.order.payment?.id).not.toBe(first.body.order.payment?.id);
    wait(30 * 60);
    expect(checkoutStep(await get(payToken))).toBe("closed");
    expect(await seat()).toBe("cancelled");
    expect((await pay(payToken)).body.code).toBe("hold_expired");
  });

  it("sends a wrong amount to Finance and keeps the seat unconfirmed", async () => {
    const { payToken } = await enrollment("mismatch@example.com");
    await pay(payToken);
    wait(11);
    expect(checkoutStep(await get(payToken))).toBe("checking");
    expect(await seat()).toBe("pending");
    expect((await pay(payToken)).body.code).toBe("payment_in_review");
  });

  it("starts nothing when Bakong is down, and refuses unknown links and methods", async () => {
    const { payToken } = await enrollment("bakongdown@example.com");
    expect((await pay(payToken)).status).toBe(502);
    expect((await get(payToken)).payment).toBeNull();
    expect((await pay("nope")).status).toBe(404);
    expect((await callApi(null, "GET", "/pay/nope")).status).toBe(404);
    expect((await pay(payToken, { method: "card" })).status).toBe(400);
  });

  it("gives the member price to a signed-in member, never to a guest using their email", async () => {
    const email = "nhem.dalin@example.com";
    const other = "student@example.com";
    expect((await enrollment(email, email)).quote.isMember).toBe(true);
    expect((await enrollment(email, null)).quote.isMember).toBe(false);
    // The session decides, not the email typed in the form.
    expect((await enrollment(email, other)).quote.isMember).toBe(false);
    expect((await enrollment(other, email)).quote.isMember).toBe(true);
  });
});

describe("paying for a membership", () => {
  type Mine = { membership: Membership };
  const post = (path = "/purchase") => callApi<Mine>("student", "POST", `/memberships${path}`, {});
  const mine = async () => (await callApi<Mine>("student", "GET", "/memberships")).body.membership;

  it("joins for a month, then adds a month from the old end date", async () => {
    const join = (await post()).body.membership;
    await pay(join.payToken!);
    expect((await mine()).status).toBe("pending_payment");
    wait(11);
    await get(join.payToken!);
    await get(join.payToken!); // a second check changes nothing
    const joined = await mine();
    expect(joined).toMatchObject({ status: "active", benefitActive: true, payToken: null });
    expect(joined.currentPeriodEnd).toBe(addMonth(joined.startedAt!));

    const renewal = (await post("/renew")).body.membership;
    expect(renewal.payToken).not.toBe(join.payToken);
    await pay(renewal.payToken!);
    wait(11);
    await get(renewal.payToken!);
    expect((await mine()).currentPeriodEnd).toBe(addMonth(joined.currentPeriodEnd!));
    const { body } = await callApi<{ total: number }>(
      "student",
      "GET",
      "/payments?type=membership",
    );
    expect(body.total).toBe(2);
  });

  it("closes the renewal link when the member cancels", async () => {
    const join = (await post()).body.membership;
    await pay(join.payToken!);
    wait(11);
    await get(join.payToken!);
    const { payToken } = (await post("/renew")).body.membership;
    await pay(payToken!);
    await post("/cancel");
    wait(11);
    expect(checkoutStep(await get(payToken!))).toBe("closed");
    expect((await mine()).status).toBe("cancelled");
  });

  it("records a renewal that was paid just before the member cancels", async () => {
    const join = (await post()).body.membership;
    await pay(join.payToken!);
    wait(11);
    await get(join.payToken!);
    const { currentPeriodEnd } = await mine();
    const { payToken } = (await post("/renew")).body.membership;
    await pay(payToken!);
    wait(11);
    await post("/cancel");
    expect(checkoutStep(await get(payToken!))).toBe("paid");
    expect(await mine()).toMatchObject({
      status: "cancelled",
      currentPeriodEnd: addMonth(currentPeriodEnd!),
    });
  });

  it("ends an unpaid join after 48 hours, so the student can join again", async () => {
    const { payToken } = (await post()).body.membership;
    wait(48 * 3600);
    expect(checkoutStep(await get(payToken!))).toBe("closed");
    expect((await mine()).status).toBe("expired");
    expect((await post()).status).toBe(201);
  });

  it("opens the links of transfers that staff are checking", async () => {
    const open = (await membershipStore.read()).filter((m) => m.payToken);
    expect(open).toHaveLength(2);
    for (const m of open) expect(checkoutStep(await get(m.payToken!))).toBe("checking");
  });

  it("keeps the day of the month, or uses the last day of a shorter month", () => {
    expect(addMonth("2026-12-22T01:00:00+07:00")).toBe("2027-01-21T18:00:00.000Z");
    expect(addMonth("2027-01-31T09:00:00+07:00")).toBe("2027-02-28T02:00:00.000Z");
  });
});

describe("bank transfer", () => {
  const HOUR = 3_600_000;
  const uploaded = new Set<string>();
  beforeEach(() => {
    uploaded.clear();
    const stores = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) =>
      url.startsWith("/dev/mock-uploads/")
        ? new Response(null, { status: uploaded.has(url) ? 200 : 404 })
        : stores(url, init),
    );
  });

  const choose = (payToken: string) => pay(payToken, { method: "bank_transfer" });
  const submit = (payToken: string, extra: object = {}) =>
    callApi<Answer & { errors?: Record<string, string> }>(null, "POST", "/payments/transfer", {
      payToken,
      transferReference: "TRF-1",
      ...extra,
    });
  const presign = (payToken: string, contentType = "application/pdf", size = 1000) =>
    callApi<{ uploadUrl: string; proofKey: string; code?: string }>(
      null,
      "POST",
      "/uploads/payment-proof",
      { payToken, contentType, size },
    );
  async function proof(payToken: string) {
    const { body } = await presign(payToken);
    uploaded.add(body.uploadUrl);
    return body.proofKey;
  }
  const finance = (id: string, body?: object) =>
    callApi<{ payment: AdminPaymentDetail; code?: string }>(
      "finance",
      body ? "POST" : "GET",
      `/payments/${id}${body ? "/verify" : ""}`,
      body,
    );

  it("offers both methods and keeps the seat for 48 hours from enrollment", async () => {
    const { payToken, payBy } = await enrollment();
    const before = await get(payToken);
    expect(before.methods).toEqual(["khqr", "bank_transfer"]);
    wait(600);
    const chosen = await choose(payToken);
    expect(chosen.status).toBe(201);
    expect(checkoutStep(chosen.body.order)).toBe("transfer");
    expect(chosen.body.order.payment?.bankAccount).not.toBeNull();
    const extended = chosen.body.order.payBy!;
    expect(Date.parse(extended) - Date.parse(payBy)).toBe(48 * HOUR - HOUR / 2);
    // Back to KHQR: the hold is never shortened and the transfer attempt expires.
    const khqr = await pay(payToken);
    expect(khqr.body.order.payBy).toBe(extended);
    const first = await finance(chosen.body.order.payment!.id);
    expect(first.body.payment.status).toBe("expired");
  });

  it("does not change a membership hold", async () => {
    const [demo] = await ordersStore.read();
    const order = await openOrder({
      ...demo!,
      payToken: undefined,
      payBy: "2026-12-23T10:00:00+07:00",
    });
    expect((await choose(order.payToken)).body.order.payBy).toBe(order.payBy);
  });

  it("makes one payment and one submission on double clicks", async () => {
    const { payToken } = await enrollment();
    const [a, b] = await Promise.all([choose(payToken), choose(payToken)]);
    expect(a.body.order.payment?.id).toBe(b.body.order.payment?.id);
    const both = await Promise.all([submit(payToken), submit(payToken)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it.each([
    ["no reference", { transferReference: "  " }, "transferReference", "transferReferenceRequired"],
    [
      "a long reference",
      { transferReference: "x".repeat(61) },
      "transferReference",
      "transferReferenceTooLong",
    ],
    ["an unknown proof", { proofKey: "nope" }, "proofKey", "proofInvalid"],
  ])("refuses %s", async (_, body, field, key) => {
    const { payToken } = await enrollment();
    await choose(payToken);
    const answer = await submit(payToken, body);
    expect(answer.status).toBe(400);
    expect(answer.body.errors).toEqual({ [field]: key });
    expect((await get(payToken)).paymentStatus).toBe("pending");
  });

  it("refuses a proof from another pay link or one never uploaded", async () => {
    const other = await enrollment();
    await choose(other.payToken);
    const foreign = await proof(other.payToken);
    const [demo] = await ordersStore.read();
    const mine = await openOrder({
      ...demo!,
      payToken: undefined,
      reference: "ENR-2026-008888",
    });
    await choose(mine.payToken);
    const never = (await presign(mine.payToken)).body.proofKey;
    for (const proofKey of [foreign, never])
      expect((await submit(mine.payToken, { proofKey })).body.errors).toEqual({
        proofKey: "proofInvalid",
      });
  });

  it.each([
    ["text/html", 100],
    ["image/png", 5 * 1024 * 1024 + 1],
    ["image/png", 0],
  ])("signs no upload for %s of %i bytes", async (type, size) => {
    const { payToken } = await enrollment();
    await choose(payToken);
    expect((await presign(payToken, type, size)).body.code).toBe("proof_invalid");
  });

  it("refuses the wrong state and unknown links", async () => {
    const { payToken } = await enrollment();
    expect((await submit(payToken)).body.code).toBe("invalid_status");
    expect((await presign(payToken)).body.code).toBe("invalid_status");
    await pay(payToken);
    expect((await submit(payToken)).body.code).toBe("invalid_status");
    expect((await submit("nope")).status).toBe(404);
    expect((await presign("nope")).status).toBe(404);
    await choose(payToken);
    wait(48 * 3600);
    expect((await submit(payToken)).body.code).toBe("hold_expired");
    expect(await seat()).toBe("cancelled");
  });

  it("queues the payment without ever marking it paid, and keeps the seat", async () => {
    const { payToken } = await enrollment();
    await choose(payToken);
    const proofKey = await proof(payToken);
    const sent = await submit(payToken, { proofKey });
    expect(sent.status).toBe(200);
    expect(checkoutStep(sent.body.order)).toBe("checking");
    wait(72 * 3600);
    const later = await get(payToken);
    expect(later.paymentStatus).toBe("pending_verification");
    expect(await seat()).toBe("pending");
    expect((await pay(payToken)).body.code).toBe("payment_in_review");
    const { payment } = (await finance(later.payment!.id)).body;
    expect(payment).toMatchObject({
      status: "pending_verification",
      paidAt: null,
      documents: [],
      transferReference: "TRF-1",
      proofUrl: `/dev/mock-uploads/${proofKey}`,
    });
  });

  it.each([
    [{ decision: "approve" }, "paid", "confirmed", "paid", 2],
    [{ decision: "reject", reason: "Not found" }, "failed", "cancelled", "closed", 0],
  ])("applies %o to the enrollment, once", async (decision, status, seatIs, step, documents) => {
    const { payToken } = await enrollment();
    await choose(payToken);
    const { id } = (await submit(payToken)).body.order.payment!;
    const [first, second] = await Promise.all([finance(id, decision), finance(id, decision)]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect((await finance(id)).body.payment.documents).toHaveLength(documents);
    const order = await get(payToken);
    expect(order).toMatchObject({ paymentStatus: status, payBy: null, methods: [] });
    expect(checkoutStep(order)).toBe(step);
    expect(await seat()).toBe(seatIs);
  });

  type Mine = { membership: Membership };
  const mine = async () => (await callApi<Mine>("student", "GET", "/memberships")).body.membership;
  const transfer = async (payToken: string) => {
    await choose(payToken);
    return (await submit(payToken)).body.order.payment!.id;
  };
  const join = async () =>
    (await callApi<Mine>("student", "POST", "/memberships/purchase", {})).body.membership;

  it("activates a membership, and a renewal by transfer can be approved too", async () => {
    const { payToken } = await join();
    const id = await transfer(payToken!);
    expect((await mine()).status).toBe("pending_payment");
    expect((await finance(id, { decision: "approve" })).status).toBe(200);
    const active = await mine();
    expect(active).toMatchObject({ status: "active", benefitActive: true });

    const renewal = (await callApi<Mine>("student", "POST", "/memberships/renew", {})).body
      .membership;
    const next = await transfer(renewal.payToken!);
    expect((await finance(next, { decision: "approve" })).status).toBe(200);
    expect((await mine()).currentPeriodEnd).toBe(addMonth(active.currentPeriodEnd!));
  });

  it("closes a rejected membership order", async () => {
    const { payToken } = await join();
    const id = await transfer(payToken!);
    await finance(id, { decision: "reject", reason: "Not found" });
    expect(await mine()).toMatchObject({ status: "expired", payToken: null });
    expect((await get(payToken!)).paymentStatus).toBe("failed");
  });

  it("settles a seeded transfer and its membership history", async () => {
    await finance("PAY-2026-000019", { decision: "approve" });
    const stored = (await membershipStore.read()).find((m) => m.id === "mem-000009")!;
    expect(stored.status).toBe("active");
    expect(stored.payments.map((p) => p.status)).toEqual(["paid"]);
    // A seeded payment with no pay link.
    expect((await finance("PAY-2026-000011", { decision: "approve" })).status).toBe(200);
  });

  const refund = (id: string, amountCents: number) =>
    callApi<{ payment: AdminPaymentDetail }>(
      "finance",
      "POST",
      `/payments/${id}/refunds`,
      { amountCents, reason: "Asked", method: "manual", manualReference: "BANK-1" },
      { "Idempotency-Key": crypto.randomUUID() },
    );
  const switched = async () => {
    const { payToken } = await enrollment("late@example.com");
    const khqr = (await pay(payToken)).body.order.payment!.id;
    const other = await transfer(payToken);
    wait(11);
    return { payToken, khqr, other };
  };

  it("releases the seat on a refund, and ends a membership", async () => {
    const { payToken } = await enrollment();
    const id = await transfer(payToken);
    await finance(id, { decision: "approve" });
    const { payment } = (await finance(id)).body;
    expect((await refund(id, payment.refundableCents)).status).toBe(201);
    expect(await seat()).toBe("cancelled");

    const joined = await transfer((await join()).payToken!);
    await finance(joined, { decision: "approve" });
    const renewal = (await callApi<Mine>("student", "POST", "/memberships/renew", {})).body
      .membership;
    await refund(joined, 1500);
    expect(await mine()).toMatchObject({ status: "expired", benefitActive: false, payToken: null });
    expect(checkoutStep(await get(renewal.payToken!))).toBe("closed");
  });

  it("shows late KHQR money as in review and offers no second payment", async () => {
    const { payToken } = await enrollment("late@example.com");
    await pay(payToken);
    await choose(payToken);
    wait(11);
    expect(await get(payToken)).toMatchObject({ paymentStatus: "under_review", methods: [] });
    expect((await pay(payToken)).body.code).toBe("payment_in_review");
    expect((await submit(payToken)).status).toBe(409);
    expect(await seat()).toBe("pending");
  });

  it("keeps the seat while another payment for it is in review", async () => {
    const { payToken, khqr, other } = await switched();
    await get(payToken);
    await finance(other, { decision: "reject", reason: "Not found" });
    expect(await seat()).toBe("pending");
    expect((await get(payToken)).paymentStatus).toBe("under_review");
    expect((await finance(khqr, { decision: "approve" })).status).toBe(200);
    expect(await seat()).toBe("confirmed");
    expect((await get(payToken)).paymentStatus).toBe("paid");
  });

  it("keeps a member in grace while a renewal is in review", async () => {
    const paid = await transfer((await join()).payToken!);
    await finance(paid, { decision: "approve" });
    const { payToken } = (await callApi<Mine>("student", "POST", "/memberships/renew", {})).body
      .membership;
    const id = await transfer(payToken!);
    wait(60 * 24 * 3600);
    expect(await mine()).toMatchObject({ status: "grace", benefitActive: true, payToken });
    expect(
      (await callApi<{ code: string }>("student", "POST", "/memberships/purchase", {})).body.code,
    ).toBe("already_member");
    await finance(id, { decision: "reject", reason: "Not found" });
    expect((await mine()).status).toBe("expired");
  });

  it.each(["student", "admin"] as const)("does not undo a cancellation by the %s", async (by) => {
    const paid = await transfer((await join()).payToken!);
    await finance(paid, { decision: "approve" });
    const { id: membershipId } = await mine();
    const renew = async () =>
      (await callApi<Mine>("student", "POST", "/memberships/renew", {})).body.membership;
    const id = await transfer((await renew()).payToken!);
    if (by === "student") await callApi("student", "POST", "/memberships/cancel", {});
    else await callApi("admin", "POST", `/memberships/${membershipId}/cancel`, { reason: "x" });
    expect((await finance(id)).body.payment.status).toBe("under_review");
    expect((await finance(id, { decision: "approve" })).body.code).toBe("invalid_status");
    // Rejecting the old transfer leaves a newer renewal link open.
    const { payToken } = await renew();
    expect((await finance(id, { decision: "reject", reason: "Cancelled" })).status).toBe(200);
    expect(await mine()).toMatchObject({ status: "cancelled", payToken });
  });

  it("refuses to approve a payment for a cancelled batch", async () => {
    const { payToken } = await enrollment();
    const id = await transfer(payToken);
    const course = (await loadBatches()).courses.find((c) => c.code === "BUS2701-101")!;
    const cancelled = await callApi("coordinator", "POST", `/batches/${course.id}/status`, {
      status: "cancelled",
      reason: "Trainer is ill",
    });
    expect(cancelled.status).toBe(200);
    expect((await finance(id, { decision: "approve" })).body.code).toBe("batch_cancelled");
    expect((await finance(id, { decision: "reject", reason: "Cancelled" })).status).toBe(200);
  });

  it("asks Bakong before it releases an unpaid seat", async () => {
    const { payToken } = await enrollment();
    await pay(payToken);
    // Paid, page closed, and the hold is over.
    wait(31 * 60);
    await loadBatches();
    expect(await seat()).toBe("confirmed");
    const unpaid = await enrollment();
    wait(31 * 60);
    await loadBatches();
    expect(await seat()).toBe("cancelled");
    expect(checkoutStep(await get(unpaid.payToken))).toBe("closed");
  });
});

describe("quote endpoint", () => {
  type Priced = { quote: Quote; errors?: object; code?: string };
  const quote = (as: "student" | "admin" | null, body: object) =>
    callApi<Priced>(as, "POST", "/pricing/quote", {
      kind: "enrollment",
      courseCode: "BUS2701-101",
      ...body,
    });

  it("lets the session decide membership and refuses staff and bad input", async () => {
    const all = await membershipStore.read();
    const active = all.find((m) => m.status === "active")!;
    await membershipStore.write([
      { ...active, id: "mem-000099", email: "student@example.com" },
      ...all,
    ]);
    const guest = await quote(null, { email: "student@example.com" });
    expect(guest.body.quote).toMatchObject({ isMember: false, totalCents: 4500 });
    expect((await quote("student", {})).body.quote.totalCents).toBe(4050);
    expect((await quote("admin", {})).status).toBe(403);
    expect((await quote(null, { courseCode: "" })).body.errors).toEqual({
      courseCode: "courseRequired",
    });
    expect((await quote(null, { courseCode: "NOPE" })).status).toBe(404);
    for (const attendeeCount of [1, 2.5, "3"])
      expect((await quote(null, { kind: "group", attendeeCount })).body.errors).toEqual({
        attendeeCount: "attendeeCountInvalid",
      });
    expect((await quote(null, { kind: "group", attendeeCount: 5 })).body.quote.kind).toBe("group");
    expect((await quote(null, { kind: "group", attendeeCount: 20 })).body.code).toBe(
      "quote_required",
    );
  });

  it("lists only running promotions and free courses that are open", async () => {
    const hr = { courseCode: "HR2701-101" };
    const { body } = await quote(null, hr);
    expect(body.quote.discounts.every((d) => d.reason !== "outside_period")).toBe(true);
    expect(body.quote.freeCourses.map((c) => c.code)).toContain("IT2701-101");
    vi.setSystemTime(new Date("2027-01-19T10:00:00+07:00"));
    // The offer has ended.
    expect((await quote(null, hr)).body.quote.freeCourses).toEqual([]);
  });
});

describe("buy 1 get 1", () => {
  const PAID = "ENR-2026-009999";
  async function buy(freeCourseCode = "IT2701-101") {
    const all = await readRegistrations();
    const registration: AdminRegistration = {
      ...all[0]!,
      reference: PAID,
      courseCode: "HR2701-101",
      email: "bogo@example.com",
      status: "pending",
      enrolledAt: new Date().toISOString(),
    };
    const order = await openEnrollmentOrder(registration, null, freeCourseCode);
    if (order && typeof order !== "string")
      await writeRegistrations([registration, ...(await readRegistrations())]);
    return order;
  }
  const statuses = async (order: StoredOrder) => {
    const all = await readRegistrations();
    return order.enrollments.map((e) => all.find((r) => r.reference === e.reference)?.status);
  };

  it("registers a free seat that is confirmed with the paid one", async () => {
    const order = (await buy()) as StoredOrder;
    expect(order.enrollments).toHaveLength(2);
    expect(order.quote.totalCents).toBe(3000);
    await pay(order.payToken);
    wait(11);
    await get(order.payToken);
    expect(await statuses(order)).toEqual(["confirmed", "confirmed"]);
  });

  it("releases both seats when the hold ends", async () => {
    const order = (await buy()) as StoredOrder;
    wait(31 * 60);
    await loadBatches();
    expect(await statuses(order)).toEqual(["cancelled", "cancelled"]);
  });

  it("cancels the free seat with the paid one, but not the other way round", async () => {
    const order = (await buy()) as StoredOrder;
    const [paid, free] = order.enrollments.map((e) => e.reference);
    await releasePayments(new Set([free!]));
    await setEnrollment(free!, "cancelled");
    await loadBatches();
    expect(await statuses(order)).toEqual(["pending", "cancelled"]);
    expect((await get(order.payToken)).paymentStatus).toBe("pending");

    const other = (await buy("LAW2703-101")) as StoredOrder;
    await releasePayments(new Set([paid!]));
    expect((await statuses(other))[1]).toBe("cancelled");
    expect((await get(other.payToken)).paymentStatus).toBe("expired");
  });

  it("follows a paid seat that was cancelled without releasing its payments", async () => {
    const order = (await buy()) as StoredOrder;
    await setEnrollment(PAID, "cancelled");
    await loadBatches();
    expect(await statuses(order)).toEqual(["cancelled", "cancelled"]);
  });

  it("refuses a course that cannot be free, before writing anything", async () => {
    const before = (await readRegistrations()).length;
    expect(await buy("AI2601-101")).toBe("free_course_unavailable");
    expect((await readRegistrations()).length).toBe(before);
  });

  it("stores the price it showed, with stacking on", async () => {
    const settings = (await callApi<{ settings: object }>("admin", "GET", "/settings")).body
      .settings;
    await callApi("admin", "PATCH", "/settings", { ...settings, discountStacking: true });
    const shown = await callApi<{ quote: Quote }>(null, "POST", "/pricing/quote", {
      kind: "enrollment",
      courseCode: "HR2701-101",
      freeCourseCode: "IT2701-101",
    });
    expect(((await buy()) as StoredOrder).quote).toEqual(shown.body.quote);
  });
});
