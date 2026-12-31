import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { CheckoutOrder } from "@/features/checkout/api";
import type { Library, MyLearning, OnlineCourse } from "@/features/learning/api";
import { phnomPenhDay } from "@/features/admin/settings/schema";
import type { AdminPaymentDetail } from "@/lib/api/phase2";

import { callApi, stubStores } from "./test-api";

const START = Date.parse("2026-12-28T10:00:00+07:00");
const DAY = 86_400_000;
const TAX = "/me/online-courses/TAX2601-101";
const PASS = "/me/learning-pass/order";

beforeEach(() => {
  // Only the clock is fake: the mocks still wait with real timers.
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);

const as = <T>(name: string, method: string, path: string, body?: unknown) =>
  callApi<T>("student", method, path, body, {
    cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
  });
const order = (name: string, path: string) =>
  as<{ payToken: string; code?: string }>(name, "POST", path);
const pay = (payToken: string, method = "khqr") =>
  callApi<{ order: CheckoutOrder }>(null, "POST", "/payments", { payToken, method });
const look = async (payToken: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${payToken}`)).body.order;
const course = async (name: string) => (await as<OnlineCourse>(name, "GET", TAX)).body;
const pass = async (name: string) =>
  (await as<Library>(name, "GET", "/me/online-courses")).body.pass;

/** Orders, pays by KHQR and lets the money arrive. Returns the pay link and the payment. */
async function buy(name: string, path: string) {
  const { status, body } = await order(name, path);
  expect(status).toBe(201);
  const id = (await pay(body.payToken)).body.order.payment!.id;
  wait(11_000);
  expect((await look(body.payToken)).paymentStatus).toBe("paid");
  return { payToken: body.payToken, id };
}
const refund = async (id: string, amountCents: number) =>
  (
    await callApi<{ payment: AdminPaymentDetail }>(
      "finance",
      "POST",
      `/payments/${id}/refunds`,
      { amountCents, reason: "Asked by the student", method: "manual", manualReference: "R-1" },
      { "Idempotency-Key": crypto.randomUUID() },
    )
  ).status;

it("opens a course only when its payment is confirmed", async () => {
  const { body } = await order("empty", `${TAX}/order`);
  const shown = await look(body.payToken);
  expect(shown).toMatchObject({
    type: "online_course",
    courseCode: "TAX2601-101",
    paymentStatus: "pending",
    payment: null,
    quote: { totalCents: 2200, discountCents: 0 },
  });
  await pay(body.payToken);
  expect((await course("empty")).access).toEqual([]);
  // Nobody watches the payment page: opening the course settles it.
  wait(11_000);
  const open = await course("empty");
  expect(open.access).toEqual([{ source: "purchase", expiresAt: "2027-06-28T03:00:11.000Z" }]);
  expect(open.next).toMatchObject({ kind: "lesson", moduleNumber: 1, stepNumber: 1 });
  const { courses } = (await as<MyLearning>("empty", "GET", "/me/learning")).body;
  expect(courses.map((c) => [c.code, c.locked])).toEqual([["TAX2601-101", null]]);
  expect((await order("empty", `${TAX}/order`)).body.code).toBe("already_owned");
});

it("gives the same order again while it is open, also for two clicks at once", async () => {
  const [a, b] = await Promise.all([
    order("empty", `${TAX}/order`),
    order("empty", `${TAX}/order`),
  ]);
  expect([a.status, b.status].sort()).toEqual([200, 201]);
  expect(a.body.payToken).toBe(b.body.payToken);
  const other = await order("nopasssale", `${TAX}/order`);
  expect(other.body.payToken).not.toBe(a.body.payToken);
  // After the last day to pay there is a new one.
  wait(2 * DAY + 1000);
  const late = await order("empty", `${TAX}/order`);
  expect(late.status).toBe(201);
  expect(late.body.payToken).not.toBe(a.body.payToken);
});

it("does not sell twice while Finance checks a transfer, and opens on its decision", async () => {
  const { payToken } = (await order("empty", PASS)).body;
  const { id } = (await pay(payToken, "bank_transfer")).body.order.payment!;
  await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-1" });
  expect(await order("empty", PASS)).toMatchObject({ status: 200, body: { payToken } });
  expect(await pass("empty")).toBeNull();
  await callApi("finance", "POST", `/payments/${id}/verify`, { decision: "approve" });
  expect(await pass("empty")).toMatchObject({ status: "active", renewalPriceCents: null });
});

it("lets a student order again after a rejected transfer", async () => {
  const { payToken } = (await order("empty", PASS)).body;
  const { id } = (await pay(payToken, "bank_transfer")).body.order.payment!;
  await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-1" });
  await callApi("finance", "POST", `/payments/${id}/verify`, {
    decision: "reject",
    reason: "No such transfer",
  });
  expect((await look(payToken)).paymentStatus).toBe("failed");
  expect(await pass("empty")).toBeNull();
  expect((await order("empty", PASS)).status).toBe(201);
});

it("closes a refunded course, keeps it listed and sells it again", async () => {
  const { id } = await buy("empty", `${TAX}/order`);
  expect(await refund(id, 200)).toBe(201);
  expect((await course("empty")).access).toHaveLength(1);
  expect(await refund(id, 2000)).toBe(201);
  expect(await course("empty")).toMatchObject({ access: [], locked: "refunded" });
  expect((await order("empty", `${TAX}/order`)).status).toBe(201);
});

it("ends a bought course after its period and sells it again", async () => {
  await buy("empty", `${TAX}/order`);
  wait(200 * DAY);
  expect(await course("empty")).toMatchObject({ access: [], locked: "expired" });
  await buy("empty", `${TAX}/order`);
  expect((await course("empty")).access).toHaveLength(1);
});

it("runs the pass for a month, then the grace days, then ends it", async () => {
  await buy("empty", PASS);
  expect(await pass("empty")).toMatchObject({
    status: "active",
    currentPeriodEnd: "2027-01-28T03:00:11.000Z",
  });
  expect((await order("empty", PASS)).body.code).toBe("already_active");
  wait(32 * DAY);
  expect(await pass("empty")).toMatchObject({ status: "grace", renewalPriceCents: 1200 });
  await buy("empty", PASS);
  // The new month starts where the old one ended.
  expect((await pass("empty"))!.currentPeriodEnd).toBe("2027-02-28T03:00:11.000Z");
  wait(60 * DAY);
  expect(await pass("empty")).toBeNull();
});

it("charges a renewal at the price of the day", async () => {
  await callApi("admin", "POST", "/learning-pass-plan/prices", {
    priceCents: 1500,
    effectiveFrom: phnomPenhDay(),
  });
  const { payToken } = (await order("gracepass", PASS)).body;
  expect((await look(payToken)).quote.totalCents).toBe(1500);
});

it("gives a member the member price on a course, never on the pass", async () => {
  const plan = await as<{ membership: { payToken: string } }>(
    "empty",
    "POST",
    "/memberships/purchase",
    {},
  );
  await pay(plan.body.membership.payToken);
  wait(11_000);
  await look(plan.body.membership.payToken);
  const shown = await course("empty");
  const quoted = (await look((await order("empty", `${TAX}/order`)).body.payToken)).quote;
  expect(quoted).toMatchObject({ subtotalCents: 2200, discountCents: 220, totalCents: 1980 });
  expect(shown.yourPriceCents).toBe(1980);
  const forPass = (await look((await order("empty", PASS)).body.payToken)).quote;
  expect(forPass).toMatchObject({ discountCents: 0, totalCents: 1200 });
});

it("does not sell what is not for sale", async () => {
  const code = async (name: string, path: string) => (await order(name, path)).body.code;
  expect(await code("revoked", "/me/online-courses/AI2601-201/order")).toBe("access_revoked");
  expect(await code("student", "/me/online-courses/AI2601-201/order")).toBe("already_owned");
  expect(await code("student", "/me/online-courses/none/order")).toBe("course_not_found");
  expect(await code("student", PASS)).toBe("already_active");
  expect(await code("nopasssale", PASS)).toBe("pass_unavailable");
  expect((await order("refunded", "/me/online-courses/AI2601-201/order")).status).toBe(201);
});

it("keeps the grace days while a transfer is checked, and counts it from the day it was sent", async () => {
  await buy("empty", PASS);
  wait(32 * DAY);
  const { payToken } = (await order("empty", PASS)).body;
  const { id } = (await pay(payToken, "bank_transfer")).body.order.payment!;
  await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-2" });
  wait(5 * DAY);
  expect(await pass("empty")).toMatchObject({ status: "grace" });
  await callApi("finance", "POST", `/payments/${id}/verify`, { decision: "approve" });
  expect((await pass("empty"))!.currentPeriodEnd).toBe("2027-02-28T03:00:11.000Z");
});

it("renews even when an extra payment of the last order is still checked", async () => {
  const { payToken } = (await order("late", "/me/online-courses/TAX2601-101/order")).body;
  await pay(payToken);
  const { id } = (await pay(payToken, "bank_transfer")).body.order.payment!;
  await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-3" });
  wait(11_000);
  await look(payToken);
  await callApi("finance", "POST", `/payments/${id}/verify`, { decision: "approve" });
  wait(200 * DAY);
  const again = await order("late", "/me/online-courses/TAX2601-101/order");
  expect(again.status).toBe(201);
  expect(again.body.payToken).not.toBe(payToken);
});

it("gives a new price to an order nobody started to pay", async () => {
  const before = (await order("empty", `${TAX}/order`)).body.payToken;
  const plan = await as<{ membership: { payToken: string } }>(
    "empty",
    "POST",
    "/memberships/purchase",
    {},
  );
  await pay(plan.body.membership.payToken);
  wait(11_000);
  await look(plan.body.membership.payToken);
  const now = (await order("empty", `${TAX}/order`)).body.payToken;
  expect(now).not.toBe(before);
  expect((await look(now)).quote.totalCents).toBe(1980);
  expect((await look(before)).paymentStatus).toBe("expired");
});

it("opens a course that costs nothing at once, without a payment", async () => {
  expect((await callApi("admin", "PATCH", "/settings", { memberPercent: 100 })).status).toBe(200);
  const free = await order("nhem.dalin", `${TAX}/order`);
  expect(free).toMatchObject({ status: 201, body: { payToken: null } });
  expect(await course("nhem.dalin")).toMatchObject({
    locked: null,
    access: [{ source: "purchase", expiresAt: "2027-06-28T03:00:00.000Z" }],
  });
  expect((await order("nhem.dalin", `${TAX}/order`)).body.code).toBe("already_owned");
  const list = await callApi<{ access: { id: string; paidBy: string | null; status: string }[] }>(
    "admin",
    "GET",
    "/course-access?pageSize=100",
  );
  expect(list.body.access.find((a) => a.id === "nhem.dalin@example.com:TAX2601-101")).toMatchObject(
    {
      status: "active",
      paidBy: null,
    },
  );

  const change = (action: string) =>
    callApi("admin", "POST", `/course-access/nhem.dalin@example.com:TAX2601-101/${action}`, {
      reason: "Asked by email",
    });
  expect((await change("extend")).status).toBe(200);
  const { expiresAt } = (await course("nhem.dalin")).access[0]!;
  expect(expiresAt! > "2027-06-29").toBe(true);
  wait(Date.parse(expiresAt!) - Date.now() + 1000);
  expect((await course("nhem.dalin")).locked).toBe("expired");
  // The membership is over by now, so the course has its price again.
  const { payToken } = (await order("nhem.dalin", `${TAX}/order`)).body;
  expect((await look(payToken)).quote.totalCents).toBe(2200);
}, 20_000);

it("keeps a free course closed after the Administrator removed it", async () => {
  await callApi("admin", "PATCH", "/settings", { memberPercent: 100 });
  expect((await order("nhem.dalin", `${TAX}/order`)).body.payToken).toBeNull();
  const removed = await callApi(
    "admin",
    "POST",
    "/course-access/nhem.dalin@example.com:TAX2601-101/remove",
    { reason: "Asked by email" },
  );
  expect(removed.status).toBe(200);
  expect(await course("nhem.dalin")).toMatchObject({ access: [], locked: "revoked" });
  expect((await order("nhem.dalin", `${TAX}/order`)).body.code).toBe("access_revoked");
}, 20_000);

it("sells the pass at the price the Administrator set, from the day it starts", async () => {
  const set = (as: "admin" | "coordinator", priceCents: number, effectiveFrom: string) =>
    callApi(as, "POST", "/learning-pass-plan/prices", { priceCents, effectiveFrom });
  const day = (days: number) => phnomPenhDay(new Date(Date.now() + days * DAY));
  const total = async (token: string) => (await look(token)).quote.totalCents;
  expect((await set("coordinator", 1500, day(0))).status).toBe(403);
  expect((await set("admin", 0, day(-1))).body.errors).toEqual({
    priceCents: "priceInvalid",
    effectiveFrom: "effectiveFromInvalid",
  });

  const unpaid = (await order("empty", PASS)).body.payToken;
  expect((await set("admin", 1500, day(1))).status).toBe(201);
  // Tomorrow's price does not count today.
  expect((await order("empty", PASS)).body.payToken).toBe(unpaid);
  wait(DAY);
  const now = (await order("empty", PASS)).body.payToken;
  expect(await total(now)).toBe(1500);
  await pay(now);
  wait(11_000);
  expect((await look(now)).paymentStatus).toBe("paid");
  // The next month costs what the pass costs on the day it is paid.
  await set("admin", 1800, day(2));
  expect(await pass("empty")).toMatchObject({ status: "active", renewalPriceCents: null });
  wait(32 * DAY);
  expect(await pass("empty")).toMatchObject({ status: "grace", renewalPriceCents: 1800 });
});
