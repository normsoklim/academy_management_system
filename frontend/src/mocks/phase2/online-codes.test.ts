import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Promotion } from "@/features/admin/promotions/api";
import type { PromoCode, PromoCodeList } from "@/features/admin/promotions/codes";
import type { CheckoutOrder } from "@/features/checkout/api";
import type { OnlineCourse } from "@/features/learning/api";
import type { FinanceReport } from "@/lib/api/phase2";

import { setUnpublished } from "./published";
import { callApi, stubStores } from "./test-api";

const DAY = 86_400_000;
const TAX = "TAX2601-101"; // 2200, scope all only
const AI = "AI2601-201";
// Each call waits for the mock delay.
vi.setConfig({ testTimeout: 15_000 });
// nhem.dalin is a member (10%, 220 off TAX); empty and nopasssale are not.
const MEMBER = "nhem.dalin";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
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
type Answer = { payToken: string | null; code?: string; errors?: { promoCode?: string } };
const order = (name: string, body?: unknown, course = TAX) =>
  as<Answer>(name, "POST", `/me/online-courses/${course}/order`, body);
const apply = (name: string, promoCode: string | null, course = TAX) =>
  order(name, { promoCode }, course);
const look = async (payToken: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${payToken}`)).body.order;
const quote = async (payToken: string) => (await look(payToken)).quote;
const pay = (payToken: string, method = "khqr") =>
  callApi<{ order: CheckoutOrder }>(null, "POST", "/payments", { payToken, method });

/** A published code, running unless the dates say otherwise. */
async function code(name: string, extra: object = {}, schedule = true) {
  const made = await callApi("admin", "POST", "/promo-codes", {
    code: name,
    percentOff: 25,
    amountOffCents: null,
    scope: "all",
    startsOn: "2026-12-01",
    endsOn: "2099-01-01",
    maxUses: null,
    ...extra,
  });
  expect(made.status).toBe(201);
  if (schedule)
    expect((await callApi("admin", "POST", `/promo-codes/${name}/schedule`)).status).toBe(200);
}
const list = async () => (await callApi<PromoCodeList>("admin", "GET", "/promo-codes")).body;
const row = async (name: string): Promise<PromoCode> =>
  (await list()).promoCodes.find((c) => c.code === name)!;
async function promote(percentOff: number) {
  const { status } = await callApi<{ promotion: Promotion }>("admin", "POST", "/promotions", {
    type: "early_bird",
    name: `Offer ${percentOff}`,
    percentOff,
    tiers: null,
    startsAt: "2026-12-01T00:00",
    endsAt: "2027-03-01T00:00",
    courseCodes: [TAX],
    categories: [],
    freeCourseCodes: [],
    maxUses: null,
    enabled: true,
  });
  expect(status).toBe(201);
}
const promotionUses = async () =>
  (await callApi<{ promotions: Promotion[] }>("admin", "GET", "/promotions")).body.promotions.find(
    (p) => p.name.startsWith("Offer"),
  )!.usedCount;

it("takes a percent or a fixed amount off, never below zero", async () => {
  await code("QUARTER");
  await code("FIVE", { percentOff: null, amountOffCents: 500 });
  const { status, body } = await apply("empty", " quarter ");
  expect(status).toBe(201);
  expect(await quote(body.payToken!)).toMatchObject({
    subtotalCents: 2200,
    discountCents: 550,
    totalCents: 1650,
    lines: [{ discountCents: 550, totalCents: 1650 }],
    discounts: expect.arrayContaining([
      {
        source: "code",
        promotionId: "QUARTER",
        name: "QUARTER",
        percentOff: 25,
        amountCents: 550,
        applied: true,
        reason: null,
      },
    ]),
  });
  const five = await apply("empty", "FIVE");
  expect(five.body.payToken).not.toBe(body.payToken);
  expect(await quote(five.body.payToken!)).toMatchObject({ totalCents: 1700 });
  // The course page shows the price without a code.
  const page = await as<OnlineCourse>("empty", "GET", `/me/online-courses/${TAX}`);
  expect(page.body).toMatchObject({ priceCents: 2200 });
});

it("is used only when it takes off more than all other discounts together", async () => {
  expect((await callApi("admin", "PATCH", "/settings", { discountStacking: true })).status).toBe(
    200,
  );
  await promote(10); // with the member 10%: 220 + 198 = 418
  await code("SAME", { percentOff: 19 }); // 418
  await code("LESS", { percentOff: 10 });
  await code("MORE", { percentOff: null, amountOffCents: 500 });
  for (const name of ["SAME", "LESS"])
    expect((await apply(MEMBER, name)).body.errors).toEqual({ promoCode: "codeNotBetter" });
  const { body } = await apply(MEMBER, "MORE");
  const priced = await quote(body.payToken!);
  expect(priced).toMatchObject({ discountCents: 500, totalCents: 1700 });
  expect(priced.discounts.filter((d) => d.applied).map((d) => d.source)).toEqual(["code"]);
  expect(priced.discounts.filter((d) => d.source !== "code").map((d) => d.reason)).toEqual([
    "lower_than_applied",
    "lower_than_applied",
  ]);
  // The promotion keeps no use of this order.
  expect(await promotionUses()).toBe(0);
});

it("answers every code that is not live the same way, and names another scope", async () => {
  await code("DRAFT", {}, false);
  await code("LATER", { startsOn: "2027-06-01" });
  await code("PAUSED");
  await callApi("admin", "POST", "/promo-codes/PAUSED/pause");
  await code("SOON", { startsOn: "2026-12-01", endsOn: "2026-12-28" });
  wait(DAY);
  for (const name of ["NOPE", "DRAFT", "LATER", "PAUSED", "SOON", "OPENHOUSE"]) {
    const answer = await apply("empty", name);
    expect([answer.status, answer.body.errors?.promoCode], name).toEqual([400, "codeInvalid"]);
  }
  await code("AIONLY", { scope: "ai" });
  await code("PEOPLE", { scope: "bus_hr" });
  await code("TALKS", { scope: "webinars" });
  for (const name of ["AIONLY", "PEOPLE", "TALKS"])
    expect((await apply("empty", name)).body.errors).toEqual({ promoCode: "codeNotForCourse" });
  expect((await apply("empty", "AIONLY", AI)).status).toBe(201);
  expect((await apply("empty", "PEOPLE", "HR2601-201")).status).toBe(201);
  // Nothing was ordered by a refused call, and a bad body is a plain answer.
  for (const bad of [[], "x", { promoCode: 5 }, { promoCode: "" }, { promoCode: "A".repeat(41) }])
    expect((await order("empty", bad)).body.errors).toEqual({ promoCode: "codeInvalid" });
  expect((await order("empty")).status).toBe(201);
});

it("gives the last use to one of two students and frees it when the order closes", async () => {
  await code("ONCE", { maxUses: 1 });
  const both = await Promise.all([apply("empty", "ONCE"), apply("nopasssale", "ONCE")]);
  expect(both.map((a) => a.status).sort()).toEqual([201, 400]);
  const [winner, loser] =
    both[0].status === 201 ? ["empty", "nopasssale"] : ["nopasssale", "empty"];
  // Their own order does not block them.
  expect((await apply(winner!, "ONCE")).status).toBe(200);
  expect(await row("ONCE")).toMatchObject({ usedCount: 0, status: "live" });
  wait(3 * DAY);
  expect((await apply(loser!, "ONCE")).status).toBe(201);
});

it("counts a paid use once, also after a pause and a resume", async () => {
  await code("ONCE", { maxUses: 2 });
  const before = (await list()).summary;
  const { body } = await apply("empty", "ONCE");
  await pay(body.payToken!);
  wait(11_000);
  expect((await look(body.payToken!)).paymentStatus).toBe("paid");
  for (const action of ["pause", "resume"])
    expect((await callApi("admin", "POST", `/promo-codes/ONCE/${action}`)).status).toBe(200);
  expect(await row("ONCE")).toMatchObject({ usedCount: 1, status: "live" });
  expect((await list()).summary).toMatchObject({
    uses: before.uses + 1,
    discountGivenCents: before.discountGivenCents + 550,
  });
  const report = await callApi<FinanceReport>(
    "finance",
    "GET",
    "/reports/finance?from=2026-12-01&to=2026-12-31",
  );
  expect(report.body.byDiscount).toContainEqual(
    expect.objectContaining({ source: "code", promotionId: "ONCE", discountCents: 550 }),
  );
});

it("keeps, changes and removes the code until a payment is started", async () => {
  await code("QUARTER");
  await code("HALF", { percentOff: 50 });
  const first = (await apply("empty", "QUARTER")).body.payToken!;
  expect((await order("empty")).body.payToken).toBe(first);
  const removed = (await apply("empty", null)).body.payToken!;
  expect(await quote(removed)).toMatchObject({ totalCents: 2200 });
  const half = (await apply("empty", "HALF")).body.payToken!;
  // A kept code that stopped counting is dropped without an error.
  await callApi("admin", "POST", "/promo-codes/HALF/pause");
  const dropped = await order("empty");
  expect(dropped.status).toBe(201);
  expect(dropped.body.payToken).not.toBe(half);
  expect(await quote(dropped.body.payToken!)).toMatchObject({ totalCents: 2200 });

  const paying = (await apply("empty", "QUARTER")).body.payToken!;
  await pay(paying, "bank_transfer");
  for (const promoCode of [null, "HALF"])
    expect(await apply("empty", promoCode)).toMatchObject({
      status: 409,
      body: { code: "payment_started" },
    });
  expect((await apply("empty", "quarter")).body.payToken).toBe(paying);
  expect((await order("empty")).body.payToken).toBe(paying);
});

it("opens the course when the code takes the whole price off", async () => {
  await code("FREE", { percentOff: 100, maxUses: 1 });
  expect(await apply("empty", "FREE")).toMatchObject({ status: 201, body: { payToken: null } });
  expect(await row("FREE")).toMatchObject({ usedCount: 1, status: "ended" });
  expect((await order("empty")).body.code).toBe("already_owned");
});

it("leaves the order of an unpublished course as it is", async () => {
  await code("QUARTER");
  const { payToken } = (await apply("empty", "QUARTER")).body;
  await callApi("admin", "POST", "/promo-codes/QUARTER/pause");
  await setUnpublished(TAX, true);
  expect((await order("empty")).body.payToken).toBe(payToken);
  expect((await apply("empty", "QUARTER")).body.payToken).toBe(payToken);
  expect((await apply("empty", null)).body.code).toBe("course_unavailable");
  expect((await order("nopasssale")).body.code).toBe("course_not_found");
  expect((await pay(payToken!)).status).toBe(201);
});

it("never takes a code off the learning pass", async () => {
  await code("QUARTER");
  const { payToken } = (
    await as<Answer>("empty", "POST", "/me/learning-pass/order", { promoCode: "QUARTER" })
  ).body;
  expect((await quote(payToken!)).discounts.some((d) => d.source === "code")).toBe(false);
});
